import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Tesseract from 'tesseract.js'
import { api, errorMessage } from '../api'

type Form = {
  type: string
  when: string
  details: string
  amount: string
  phone: string
  url: string
  consent: boolean
}

const empty: Form = { type: 'phishing', when: '', details: '', amount: '', phone: '', url: '', consent: false }

// Pull the useful bits out of a scam screenshot (amount, phone number, link).
export function extract(text: string) {
  const amount = text.match(/(?:Rs\.?|INR|₹)\s*([0-9][0-9,]*(?:\.[0-9]+)?)/i)
  const phone = text.match(/(?:\+91[\s-]?|0)?([6-9]\d{9})\b/)
  const url = text.match(/https?:\/\/[\w.-]+\.[a-z]{2,}\S*/i)
  return {
    amount: amount ? amount[1].replace(/,/g, '') : '',
    phone: phone ? phone[1] : '',
    url: url ? url[0].replace(/[).,]+$/, '') : '',
  }
}

export default function Report() {
  const [form, setForm] = useState<Form>(empty)
  const [file, setFile] = useState<File | null>(null)
  const [ocr, setOcr] = useState<{ busy: boolean; progress: number; stage: string; note: string }>({ busy: false, progress: 0, stage: '', note: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ trackingId: string; financial: boolean } | null>(null)
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value })

  const runOcr = async () => {
    if (!file) return
    setOcr({ busy: true, progress: 0, stage: 'Starting', note: '' })
    try {
      // Runs entirely in the browser; the screenshot is never uploaded.
      // First use downloads the OCR engine and English data (~15 MB), later uses are cached.
      const recognise = Tesseract.recognize(file, 'eng', {
        logger: (m) => setOcr((o) => ({ ...o, stage: m.status, progress: Math.round((m.progress || 0) * 100) })),
      })
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('OCR timed out')), 60_000))
      const { data } = await Promise.race([recognise, timeout])
      const found = extract(data.text)
      setForm((f) => ({
        ...f,
        amount: found.amount || f.amount,
        phone: found.phone || f.phone,
        url: found.url || f.url,
        details: f.details || data.text.trim().slice(0, 1000),
      }))
      const hits = Object.entries(found).filter(([, v]) => v).map(([k]) => k)
      setOcr({ busy: false, progress: 100, stage: '', note: hits.length ? `Filled in: ${hits.join(', ')}` : 'No amount, phone or link found. Please fill them in yourself.' })
    } catch {
      setOcr({ busy: false, progress: 0, stage: '', note: 'Could not read the image. Please fill the form manually.' })
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { data } = await api.post('/reports', {
        type: form.type,
        when: form.when ? new Date(form.when).toISOString() : undefined,
        details: form.details,
        amount: form.amount === '' ? undefined : Number(form.amount),
        phone: form.phone || undefined,
        url: form.url || undefined,
        consent: form.consent,
      })
      setDone({ trackingId: data.trackingId, financial: Boolean(form.amount) })
      setForm(empty)
      setFile(null)
      setOcr({ busy: false, progress: 0, stage: '', note: '' })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="card space-y-3">
        <h1>Report submitted</h1>
        <p>Your tracking ID:</p>
        <p className="text-3xl font-mono font-bold tracking-widest text-sky-700">{done.trackingId}</p>
        {done.financial && (
          <div className="rounded-xl bg-red-50 border border-red-100 p-3 text-sm text-red-800">
            Money was involved. Call <a className="font-bold underline" href="tel:1930">1930</a> now as well: fast reporting gives the best chance of freezing the funds.
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Link className="btn" to="/track">Track this report</Link>
          <a className="btn-ghost" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">File on national portal</a>
          <button className="btn-ghost" onClick={() => setDone(null)}>Report another</button>
        </div>
      </div>
    )
  }

  return (
    <form className="card space-y-3" onSubmit={submit}>
      <h1>Report an incident</h1>

      <label htmlFor="type">What happened?</label>
      <select id="type" value={form.type} onChange={set('type')}>
        <option value="phishing">Phishing / OTP scam</option>
        <option value="financial">Financial fraud / UPI / QR</option>
        <option value="harassment">Harassment / stalking / bullying</option>
        <option value="other">Other</option>
      </select>

      <label htmlFor="when">When did it happen?</label>
      <input id="when" type="datetime-local" value={form.when} max={new Date().toISOString().slice(0, 16)} onChange={set('when')} />

      <div className="rounded-xl border border-dashed border-slate-300 p-3 space-y-2">
        <label htmlFor="shot">Screenshot of the message or payment (optional)</label>
        <input id="shot" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <button type="button" className="btn-ghost" disabled={!file || ocr.busy} onClick={runOcr}>
          {ocr.busy ? `${ocr.stage[0]?.toUpperCase()}${ocr.stage.slice(1)}... ${ocr.progress}%` : 'Read screenshot and auto-fill'}
        </button>
        {ocr.note && <p className="text-sm text-slate-600">{ocr.note}</p>}
        <p className="text-xs text-slate-500">The image is read on your device and is not uploaded.</p>
      </div>

      <label htmlFor="details">Details</label>
      <textarea id="details" rows={5} value={form.details} onChange={set('details')} placeholder="What did they say or ask for? Include names, numbers and links." required minLength={10} maxLength={5000} />

      <div className="grid gap-2 sm:grid-cols-3">
        <div>
          <label htmlFor="amount">Amount lost (₹)</label>
          <input id="amount" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^\d.]/g, '') })} />
        </div>
        <div>
          <label htmlFor="phone">Scammer's phone</label>
          <input id="phone" inputMode="tel" value={form.phone} onChange={set('phone')} />
        </div>
        <div>
          <label htmlFor="url">Link / website</label>
          <input id="url" value={form.url} onChange={set('url')} placeholder="https://" />
        </div>
      </div>

      <label className="flex items-start gap-2 font-normal">
        <input type="checkbox" className="mt-1 w-auto" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
        <span>I agree to these details being stored (encrypted) to help with my complaint.</span>
      </label>

      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy || !form.consent}>{busy ? 'Submitting...' : 'Submit and get tracking ID'}</button>
    </form>
  )
}
