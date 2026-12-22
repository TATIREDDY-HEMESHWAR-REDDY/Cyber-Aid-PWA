import express, { type NextFunction, type Request, type Response } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import { prisma } from './db.js'
import { seal, open, hashOtp, safeEqual, newOtp, newTrackingId } from './crypto.js'
import { canDeliver, deliverOtp } from './otpDelivery.js'
import { LESSONS, INTENTS, FALLBACK } from './content.js'

const OTP_TTL_MS = 5 * 60 * 1000
const OTP_MAX_ATTEMPTS = 5
const OTP_RESEND_COOLDOWN_MS = 30 * 1000
const REPORT_TYPES = ['phishing', 'financial', 'harassment', 'other'] as const

type AuthedRequest = Request & { user: { id: string; role: string } }

export const app = express()
app.disable('x-powered-by')
app.use(helmet())
app.use(express.json({ limit: '50kb' }))
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'))
app.use(rateLimit({ windowMs: 60_000, limit: Number(process.env.RATE_LIMIT || 120), standardHeaders: 'draft-7', legacyHeaders: false }))

const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: Number(process.env.AUTH_RATE_LIMIT || 20),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes.' },
})

const asyncRoute = (fn: (req: any, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  fn(req, res).catch(next)

// Accepts an email address or a 10-digit Indian mobile number (optionally with +91 / 0).
export function normaliseIdentifier(raw: unknown): string | null {
  const value = String(raw ?? '').trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return value.toLowerCase()
  const digits = value.replace(/[\s-]/g, '').replace(/^(\+91|0)/, '')
  return /^[6-9]\d{9}$/.test(digits) ? digits : null
}

function auth(req: Request, res: Response, next: NextFunction) {
  const [scheme, token] = (req.headers.authorization || '').split(' ')
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Please log in' })
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as { sub: string; role: string }
    ;(req as AuthedRequest).user = { id: payload.sub, role: payload.role }
    next()
  } catch {
    res.status(401).json({ error: 'Session expired. Please log in again.' })
  }
}

// ---------- Auth: one-time code login ----------

app.post('/auth/request-otp', authLimiter, asyncRoute(async (req, res) => {
  const id = normaliseIdentifier(req.body?.phoneOrEmail)
  if (!id) return res.status(400).json({ error: 'Enter a valid email or 10-digit mobile number' })
  if (!canDeliver(id)) return res.status(503).json({ error: 'Login codes can only be sent by email right now' })

  const latest = await prisma.otpCode.findFirst({ where: { phoneOrEmail: id }, orderBy: { createdAt: 'desc' } })
  if (latest && Date.now() - latest.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
    return res.status(429).json({ error: 'Please wait 30 seconds before asking for a new code' })
  }

  // A new code replaces any earlier unused ones.
  await prisma.otpCode.updateMany({ where: { phoneOrEmail: id, usedAt: null }, data: { usedAt: new Date() } })
  const code = newOtp()
  await prisma.otpCode.create({ data: { phoneOrEmail: id, codeHash: hashOtp(id, code), expiresAt: new Date(Date.now() + OTP_TTL_MS) } })
  await deliverOtp(id, code)
  res.json({ ok: true, expiresInSeconds: OTP_TTL_MS / 1000 })
}))

app.post('/auth/verify', authLimiter, asyncRoute(async (req, res) => {
  const id = normaliseIdentifier(req.body?.phoneOrEmail)
  const code = String(req.body?.otp ?? '').trim()
  const generic = { error: 'Invalid or expired code' }
  if (!id || !/^\d{6}$/.test(code)) return res.status(400).json(generic)

  const rec = await prisma.otpCode.findFirst({ where: { phoneOrEmail: id, usedAt: null }, orderBy: { createdAt: 'desc' } })
  if (!rec || rec.expiresAt < new Date() || rec.attempts >= OTP_MAX_ATTEMPTS) return res.status(400).json(generic)

  if (!safeEqual(rec.codeHash, hashOtp(id, code))) {
    const attempts = rec.attempts + 1
    // After the last allowed attempt the code is burned and a new one must be requested.
    await prisma.otpCode.update({ where: { id: rec.id }, data: { attempts, usedAt: attempts >= OTP_MAX_ATTEMPTS ? new Date() : null } })
    return res.status(400).json(generic)
  }

  await prisma.otpCode.update({ where: { id: rec.id }, data: { usedAt: new Date() } })
  const user = await prisma.user.upsert({ where: { phoneOrEmail: id }, update: {}, create: { phoneOrEmail: id } })
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET!, { expiresIn: '12h' })
  res.json({ token, user: { id: user.id, phoneOrEmail: user.phoneOrEmail, role: user.role } })
}))

// ---------- Lessons (simple spaced repetition: strength += score, clamped 0..10) ----------

app.get('/lessons', auth, asyncRoute(async (req: AuthedRequest, res) => {
  const rows = await prisma.lessonProgress.findMany({ where: { userId: req.user.id } })
  res.json({ lessons: LESSONS, progress: Object.fromEntries(rows.map((r) => [r.lessonId, r.strength])) })
}))

app.post('/lessons/mark', auth, asyncRoute(async (req: AuthedRequest, res) => {
  const lessonId = Number(req.body?.id)
  const score = Number(req.body?.score)
  if (!LESSONS.some((l) => l.id === lessonId) || ![1, 3, 5].includes(score)) return res.status(400).json({ error: 'Invalid lesson or score' })
  const key = { userId_lessonId: { userId: req.user.id, lessonId } }
  const current = await prisma.lessonProgress.findUnique({ where: key })
  const strength = Math.max(0, Math.min(10, (current?.strength ?? 0) + score))
  await prisma.lessonProgress.upsert({ where: key, update: { strength }, create: { userId: req.user.id, lessonId, strength } })
  res.json({ lessonId, strength })
}))

// ---------- Reports ----------

function toPublic(r: any, withDetails: boolean) {
  return {
    trackingId: r.trackingId,
    type: r.type,
    occurredAt: r.occurredAt,
    status: r.status,
    moneyStatus: r.moneyStatus ?? undefined,
    amount: r.amount ?? undefined,
    url: r.url ?? undefined,
    createdAt: r.createdAt,
    events: r.events?.map((e: any) => ({ status: e.status, at: e.at })),
    ...(withDetails ? { details: open(r.detailsEnc), phone: r.phoneEnc ? open(r.phoneEnc) : undefined } : {}),
  }
}

app.post('/reports', auth, asyncRoute(async (req: AuthedRequest, res) => {
  const b = req.body ?? {}
  const type = String(b.type ?? '')
  const details = String(b.details ?? '').trim()
  const occurredAt = b.when ? new Date(b.when) : new Date()
  const amount = b.amount === undefined || b.amount === null || b.amount === '' ? null : Number(b.amount)
  const phone = b.phone ? String(b.phone).trim() : null
  const url = b.url ? String(b.url).trim() : null

  if (!REPORT_TYPES.includes(type as any)) return res.status(400).json({ error: 'Choose an incident type' })
  if (details.length < 10 || details.length > 5000) return res.status(400).json({ error: 'Describe what happened (10 to 5000 characters)' })
  if (Number.isNaN(occurredAt.getTime()) || occurredAt > new Date(Date.now() + 60_000)) return res.status(400).json({ error: 'Enter a valid date and time' })
  if (amount !== null && (!Number.isFinite(amount) || amount < 0 || amount > 1e9)) return res.status(400).json({ error: 'Enter a valid amount' })
  if (phone && !/^[+\d][\d\s-]{6,15}$/.test(phone)) return res.status(400).json({ error: 'Enter a valid phone number' })
  if (url && (!/^https?:\/\/\S+$/i.test(url) || url.length > 500)) return res.status(400).json({ error: 'Enter a valid link starting with http(s)://' })
  if (b.consent !== true) return res.status(400).json({ error: 'Please confirm consent to submit the report' })

  const report = await prisma.report.create({
    data: {
      trackingId: newTrackingId(),
      userId: req.user.id,
      type,
      occurredAt,
      detailsEnc: seal(details),
      phoneEnc: phone ? seal(phone) : null,
      url,
      amount,
      consent: true,
      moneyStatus: amount ? 'freeze-requested' : null,
      events: { create: { status: 'received' } },
    },
    include: { events: true },
  })
  res.status(201).json(toPublic(report, false))
}))

app.get('/reports/my', auth, asyncRoute(async (req: AuthedRequest, res) => {
  const list = await prisma.report.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
    include: { events: { orderBy: { at: 'asc' } } },
  })
  res.json({ items: list.map((r) => toPublic(r, false)) })
}))

// Only the owner can open a report. Anyone else gets 404, so tracking ids can't be probed.
app.get('/reports/:trackingId', auth, asyncRoute(async (req: AuthedRequest, res) => {
  const report = await prisma.report.findUnique({
    where: { trackingId: String(req.params.trackingId).toUpperCase() },
    include: { events: { orderBy: { at: 'asc' } } },
  })
  if (!report || report.userId !== req.user.id) return res.status(404).json({ error: 'Report not found' })
  res.json(toPublic(report, true))
}))

// ---------- Helpbot (public) ----------

app.post('/chatbot/ask', asyncRoute(async (req, res) => {
  const text = String(req.body?.text ?? '').slice(0, 500)
  const lang = req.body?.lang === 'hi' ? 'hi' : 'en'
  const hit = INTENTS.find((i) => i.k.test(text))
  res.json({ answer: hit ? hit[lang] : FALLBACK[lang] })
}))

app.get('/', (_req, res) => res.json({ ok: true, service: 'CyberAid API' }))
app.use((_req, res) => res.status(404).json({ error: 'Not found' }))
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err)
  res.status(500).json({ error: 'Something went wrong' })
})
