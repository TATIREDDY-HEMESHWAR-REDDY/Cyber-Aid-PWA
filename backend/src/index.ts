
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import { PrismaClient } from '@prisma/client'
import { nanoid } from 'nanoid'
import { seal, openToken } from './crypto.js'

const app = express()
const prisma = new PrismaClient()
const PORT = process.env.PORT || 4000
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret'

app.use(express.json({ limit:'2mb' }))
app.use(helmet())
app.use(cors({ origin: 'http://localhost:5173', credentials: true }))
app.use(morgan('dev'))
app.use(rateLimit({ windowMs: 60_000, limit: 120 }))

// Auth helpers
function auth(req:any, res:any, next:any){
  const hdr = req.headers.authorization
  if(!hdr) return res.status(401).json({ error:'unauthorized' })
  const token = hdr.split(' ')[1]
  try{
    const payload:any = jwt.verify(token, JWT_SECRET)
    ;(req as any).user = payload
    next()
  }catch{
    res.status(401).json({ error: 'invalid token' })
  }
}

// OTP endpoints
app.post('/auth/request-otp', async (req,res)=>{
  const { phoneOrEmail } = req.body
  if(!phoneOrEmail) return res.status(400).json({ error:'missing id' })
  const code = (Math.floor(100000 + Math.random()*900000)).toString()
  await prisma.oTP.create({ data:{ phoneOrEmail, code } })
  console.log('OTP for', phoneOrEmail, '=>', code)
  res.json({ ok:true })
})

app.post('/auth/verify', async (req,res)=>{
  const { phoneOrEmail, otp } = req.body
  const rec = await prisma.oTP.findFirst({ where:{ phoneOrEmail, code: otp }, orderBy:{ createdAt:'desc' }})
  if(!rec) return res.status(400).json({ error:'invalid otp' })
  let user = await prisma.user.findUnique({ where:{ phoneOrEmail }})
  if(!user) user = await prisma.user.create({ data:{ phoneOrEmail }})
  const token = jwt.sign({ id: user.id, phoneOrEmail: user.phoneOrEmail, role: user.role }, JWT_SECRET, { expiresIn:'12h' })
  res.json({ user, token })
})

// Lessons (simple spaced repetition: strength += score, clamp 0..10)
const LESSONS = [
  { id:1, title:'Recognize Phishing', content:'Never share OTP. Verify URLs. Beware urgency.', tip:'If unsure, call 1930.', lang:'en' },
  { id:2, title:'UPI & QR Safety', content:'Do not scan to receive money. Verify handles.', tip:'Use official apps only.', lang:'en' },
  { id:3, title:'Harassment & Reporting', content:'Save evidence. Block and report.', tip:'Use national portal.', lang:'en' },
]

app.get('/lessons', auth, async (req:any, res)=>{
  const uid = req.user.id
  const prog = await prisma.progress.findMany({ where:{ userId: uid } })
  const progress: any = {}
  prog.forEach(p => progress[p.lessonId] = p.strength)
  res.json({ lessons: LESSONS, progress })
})

app.post('/lessons/mark', auth, async (req:any, res)=>{
  const uid = req.user.id
  const { id, score } = req.body
  const ex = await prisma.progress.findFirst({ where:{ userId: uid, lessonId: id } })
  const newStrength = Math.max(0, Math.min(10, (ex?.strength || 0) + Number(score||0)))
  if(ex){
    await prisma.progress.update({ where:{ id: ex.id }, data:{ strength: newStrength } })
  } else {
    await prisma.progress.create({ data:{ userId: uid, lessonId: id, strength: newStrength } })
  }
  res.json({ ok:true })
})

// Reports
app.post('/reports', auth, async (req:any,res)=>{
  const { type, when, details, amount, phone, url, consent } = req.body
  const detailsEnc = seal(details || '')
  const phoneEnc = phone ? seal(phone) : null
  const r = await prisma.report.create({ data:{
    type, when: new Date(when || Date.now()), detailsEnc, amount: amount??null, phoneEnc, url: url??null, userId: req.user.id,
    status: 'received', moneyStatus: amount ? 'freeze-requested' : null
  }})
  const trackingId = r.id.slice(0,8).toUpperCase()
  res.json({ ok:true, id:r.id, trackingId })
})

app.get('/reports/my', auth, async (req:any,res)=>{
  const list = await prisma.report.findMany({ where:{ userId: req.user.id }, orderBy:{ createdAt:'desc' } })
  const items = list.map(x => ({
    id: x.id, type: x.type, status: x.status, createdAt: x.createdAt, amount: x.amount ?? undefined, moneyStatus: x.moneyStatus ?? undefined
  }))
  res.json({ items })
})

// Simulate status changes periodically (for demo)
setInterval(async () => {
  try {
    const open = await prisma.report.findMany({ where: { status: { notIn: ['closed', 'refunded'] } } })
    for (const r of open) {
      let next = r.status
      if (r.status === 'received') next = 'FIR filed'
      else if (r.status === 'FIR filed') next = r.amount ? 'funds-frozen' : 'under-investigation'
      else if (r.status === 'funds-frozen') next = 'refunded'
      else if (r.status === 'under-investigation') next = 'closed'

      // compute moneyStatus consistently
      let moneyStatus = r.moneyStatus
      if (next === 'funds-frozen') moneyStatus = 'frozen'
      else if (next === 'refunded') moneyStatus = 'refunded'

      await prisma.report.update({
        where: { id: r.id },
        data: { status: next, moneyStatus }
      }).catch(() => {})
    }
  } catch (e) {
    // ignore in demo
  }
}, 15000)


// Chatbot (rule-based intents + i18n)
const intents = [
  { k:/refund|money|freeze/i, en:'If you paid to a fraud, call 1930 immediately and file on cybercrime.gov.in. Our wizard can help.', hi:'Agar paise chale gaye, turant 1930 par call karein aur portal par complaint dalein.' },
  { k:/how long|timeline|time/i, en:'Typical updates: Received → FIR filed → Funds frozen/refund. Track from the dashboard.', hi:'Aam taur par: Received → FIR → Funds Frozen/Refund. Dashboard se track karein.' },
  { k:/harass|bully|stalk/i, en:'Save evidence, block abuser, file complaint. You can also seek help via women helpline 181.', hi:'Saboot bachayein, block karein, complaint dalein. Mahila helpline 181 se madad lein.' },
  { k:/report|complaint/i, en:'Use the Report Wizard; choose type, attach proof, and submit. You will get a tracking ID.', hi:'Report Wizard ka upyog karein; prakar chunein, saboot jodein, submit karein.' },
]
app.post('/chatbot/ask', auth, async (req,res)=>{
  const t = (req.body.text||'').toString()
  let ans = 'Sorry, I did not get that. Try asking about refund, reporting, timeline, harassment.'
  for(const it of intents){
    if(it.k.test(t)){ ans = it.en; break }
  }
  res.json({ answer: ans })
})

app.get('/', (_req,res)=> res.json({ ok:true, service:'CyberAid API' }))

app.listen(PORT, ()=> console.log('API on', PORT))
