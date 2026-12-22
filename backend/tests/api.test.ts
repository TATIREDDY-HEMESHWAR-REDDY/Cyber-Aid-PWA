import { beforeEach, describe, expect, test } from 'vitest'
import request from 'supertest'
import { app, normaliseIdentifier } from '../src/app.js'
import { prisma } from '../src/db.js'
import { testOutbox } from '../src/otpDelivery.js'
import { advanceReports } from '../src/statusSimulator.js'

beforeEach(async () => {
  await prisma.statusEvent.deleteMany()
  await prisma.report.deleteMany()
  await prisma.lessonProgress.deleteMany()
  await prisma.otpCode.deleteMany()
  await prisma.user.deleteMany()
  testOutbox.clear()
})

async function login(id = 'asha@example.com') {
  await request(app).post('/auth/request-otp').send({ phoneOrEmail: id }).expect(200)
  const res = await request(app).post('/auth/verify').send({ phoneOrEmail: id, otp: testOutbox.get(normaliseIdentifier(id)!) })
  expect(res.status).toBe(200)
  return res.body.token as string
}

const validReport = {
  type: 'financial',
  details: 'Caller posing as bank staff asked me to share the OTP and took money.',
  amount: 4999,
  phone: '9876543210',
  url: 'https://fake-bank.example',
  consent: true,
}

describe('identifier normalisation', () => {
  test('accepts email and Indian mobile formats, rejects junk', () => {
    expect(normaliseIdentifier(' Asha@Example.COM ')).toBe('asha@example.com')
    expect(normaliseIdentifier('+91 98765 43210')).toBe('9876543210')
    expect(normaliseIdentifier('09876543210')).toBe('9876543210')
    expect(normaliseIdentifier('12345')).toBeNull()
    expect(normaliseIdentifier('not-an-email')).toBeNull()
  })
})

describe('OTP login', () => {
  test('valid code logs in and returns a token', async () => {
    const token = await login()
    expect(token).toBeTruthy()
  })

  test('codes are stored hashed, never in plain text', async () => {
    await request(app).post('/auth/request-otp').send({ phoneOrEmail: 'asha@example.com' })
    const rec = await prisma.otpCode.findFirstOrThrow()
    expect(rec.codeHash).not.toContain(testOutbox.get('asha@example.com'))
    expect(rec.codeHash).toHaveLength(64)
  })

  test('a code works only once', async () => {
    await request(app).post('/auth/request-otp').send({ phoneOrEmail: 'asha@example.com' })
    const otp = testOutbox.get('asha@example.com')
    await request(app).post('/auth/verify').send({ phoneOrEmail: 'asha@example.com', otp }).expect(200)
    await request(app).post('/auth/verify').send({ phoneOrEmail: 'asha@example.com', otp }).expect(400)
  })

  test('expired codes are rejected', async () => {
    await request(app).post('/auth/request-otp').send({ phoneOrEmail: 'asha@example.com' })
    await prisma.otpCode.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })
    const res = await request(app).post('/auth/verify').send({ phoneOrEmail: 'asha@example.com', otp: testOutbox.get('asha@example.com') })
    expect(res.status).toBe(400)
  })

  test('after 5 wrong guesses even the right code stops working (no brute force)', async () => {
    await request(app).post('/auth/request-otp').send({ phoneOrEmail: 'asha@example.com' })
    const real = testOutbox.get('asha@example.com')!
    const wrong = real === '000000' ? '111111' : '000000'
    for (let i = 0; i < 5; i++) {
      await request(app).post('/auth/verify').send({ phoneOrEmail: 'asha@example.com', otp: wrong }).expect(400)
    }
    await request(app).post('/auth/verify').send({ phoneOrEmail: 'asha@example.com', otp: real }).expect(400)
  })

  test('asking again within 30 seconds is refused', async () => {
    await request(app).post('/auth/request-otp').send({ phoneOrEmail: 'asha@example.com' }).expect(200)
    await request(app).post('/auth/request-otp').send({ phoneOrEmail: 'asha@example.com' }).expect(429)
  })

  test('a new code invalidates the previous one', async () => {
    await request(app).post('/auth/request-otp').send({ phoneOrEmail: 'asha@example.com' })
    const first = testOutbox.get('asha@example.com')
    await prisma.otpCode.updateMany({ data: { createdAt: new Date(Date.now() - 60_000) } })
    await request(app).post('/auth/request-otp').send({ phoneOrEmail: 'asha@example.com' })
    const second = testOutbox.get('asha@example.com')
    if (first !== second) {
      await request(app).post('/auth/verify').send({ phoneOrEmail: 'asha@example.com', otp: first }).expect(400)
    }
    await request(app).post('/auth/verify').send({ phoneOrEmail: 'asha@example.com', otp: second }).expect(200)
  })

  test('a code issued for one account does not work for another', async () => {
    await request(app).post('/auth/request-otp').send({ phoneOrEmail: 'asha@example.com' })
    await request(app).post('/auth/request-otp').send({ phoneOrEmail: 'ravi@example.com' })
    const res = await request(app).post('/auth/verify').send({ phoneOrEmail: 'ravi@example.com', otp: testOutbox.get('asha@example.com') })
    if (testOutbox.get('asha@example.com') !== testOutbox.get('ravi@example.com')) expect(res.status).toBe(400)
  })
})

describe('reports', () => {
  test('require login', async () => {
    await request(app).post('/reports').send(validReport).expect(401)
    await request(app).get('/reports/my').expect(401)
    await request(app).get('/reports/my').set('Authorization', 'Bearer forged.token.value').expect(401)
  })

  test('details and phone number are encrypted in the database', async () => {
    const token = await login()
    const res = await request(app).post('/reports').set('Authorization', `Bearer ${token}`).send(validReport)
    expect(res.status).toBe(201)
    expect(res.body.trackingId).toMatch(/^[A-Z2-9]{10}$/)
    const row = await prisma.report.findUniqueOrThrow({ where: { trackingId: res.body.trackingId } })
    expect(row.detailsEnc).not.toContain('OTP')
    expect(row.phoneEnc).not.toContain('9876543210')
  })

  test('the owner can read the decrypted report, nobody else can (no IDOR)', async () => {
    const asha = await login('asha@example.com')
    const ravi = await login('ravi@example.com')
    const { body } = await request(app).post('/reports').set('Authorization', `Bearer ${asha}`).send(validReport)

    const mine = await request(app).get(`/reports/${body.trackingId}`).set('Authorization', `Bearer ${asha}`)
    expect(mine.status).toBe(200)
    expect(mine.body.details).toBe(validReport.details)
    expect(mine.body.phone).toBe(validReport.phone)

    await request(app).get(`/reports/${body.trackingId}`).set('Authorization', `Bearer ${ravi}`).expect(404)
    const raviList = await request(app).get('/reports/my').set('Authorization', `Bearer ${ravi}`)
    expect(raviList.body.items).toHaveLength(0)
  })

  test('list view does not expose details', async () => {
    const token = await login()
    await request(app).post('/reports').set('Authorization', `Bearer ${token}`).send(validReport)
    const { body } = await request(app).get('/reports/my').set('Authorization', `Bearer ${token}`)
    expect(body.items).toHaveLength(1)
    expect(body.items[0].details).toBeUndefined()
  })

  test.each([
    [{ type: 'party' }, 'type'],
    [{ details: 'short' }, 'details'],
    [{ amount: -5 }, 'amount'],
    [{ url: 'javascript:alert(1)' }, 'url'],
    [{ consent: false }, 'consent'],
  ])('rejects invalid input: %o', async (patch) => {
    const token = await login()
    const res = await request(app).post('/reports').set('Authorization', `Bearer ${token}`).send({ ...validReport, ...patch })
    expect(res.status).toBe(400)
  })

  test('demo status flow: financial report moves to funds frozen then refunded', async () => {
    const token = await login()
    const { body } = await request(app).post('/reports').set('Authorization', `Bearer ${token}`).send(validReport)
    await advanceReports()
    await advanceReports()
    let r = await request(app).get(`/reports/${body.trackingId}`).set('Authorization', `Bearer ${token}`)
    expect(r.body.status).toBe('funds-frozen')
    await advanceReports()
    r = await request(app).get(`/reports/${body.trackingId}`).set('Authorization', `Bearer ${token}`)
    expect(r.body.status).toBe('refunded')
    expect(r.body.events.map((e: any) => e.status)).toEqual(['received', 'FIR filed', 'funds-frozen', 'refunded'])
  })
})

describe('lessons and helpbot', () => {
  test('lesson strength accumulates and is capped at 10', async () => {
    const token = await login()
    for (let i = 0; i < 3; i++) await request(app).post('/lessons/mark').set('Authorization', `Bearer ${token}`).send({ id: 1, score: 5 })
    const { body } = await request(app).get('/lessons').set('Authorization', `Bearer ${token}`)
    expect(body.progress['1']).toBe(10)
    await request(app).post('/lessons/mark').set('Authorization', `Bearer ${token}`).send({ id: 99, score: 5 }).expect(400)
  })

  test('helpbot answers in English and Hinglish without login', async () => {
    const en = await request(app).post('/chatbot/ask').send({ text: 'I lost money, can I get a refund?' })
    expect(en.body.answer).toMatch(/1930/)
    const hi = await request(app).post('/chatbot/ask').send({ text: 'refund', lang: 'hi' })
    expect(hi.body.answer).toMatch(/turant/)
  })
})
