
import { useEffect, useState } from 'react'
import { api } from '../api'
import Tesseract from 'tesseract.js'

type Report = {
  type:string, when:string, details:string, amount?:number, phone?:string, url?:string,
  consent:boolean, action:'auto'|'call'|'portal'
}

const extract = (text:string)=>{
  const amountMatch = text.match(/(?:Rs\.?|INR|₹)\s*([0-9,]+\.?[0-9]*)/i)
  const phoneMatch = text.match(/(?:\+91|0)?\s?([6-9][0-9]{9})/)
  const urlMatch = text.match(/https?:\/\/[\w\.-]+\.[a-z]{2,}(?:\S+)?/i)
  return {
    amount: amountMatch ? parseFloat(amountMatch[1].replace(/,/g,'')) : undefined,
    phone: phoneMatch ? phoneMatch[1] : undefined,
    url: urlMatch ? urlMatch[0] : undefined
  }
}

export default function Report(){
  const [form, setForm] = useState<Report>({ type:'phishing', when:'', details:'', consent:false, action:'auto' })
  const [file, setFile] = useState<File|null>(null)

  const onOCR = async ()=>{
    if(!file) return
    const { data } = await Tesseract.recognize(await file.arrayBuffer(), 'eng')
    const parsed = extract(data.text)
    setForm(prev => ({ ...prev, ...parsed }))
    alert('OCR complete. Parsed fields have been auto-filled if detected.')
  }

  const submit = async ()=>{
    const { data } = await api.post('/reports', form)
    alert('Report created. Tracking ID: ' + data.trackingId)
    if(form.action === 'call'){ window.location.href = 'tel:1930' }
    if(form.action === 'portal'){ window.open('https://www.cybercrime.gov.in', '_blank') }
  }

  return (
    <div className="card space-y-3">
      <h1>Report Wizard</h1>
      <label>Incident Type</label>
      <select value={form.type} onChange={e=>setForm({...form, type:e.target.value})}>
        <option value="phishing">Phishing / OTP scam</option>
        <option value="financial">Financial fraud / UPI / QR</option>
        <option value="harassment">Harassment / stalking / bullying</option>
        <option value="other">Other</option>
      </select>
      <label>When</label>
      <input type="datetime-local" value={form.when} onChange={e=>setForm({...form, when:e.target.value})}/>
      <label>Details</label>
      <textarea rows={4} value={form.details} onChange={e=>setForm({...form, details:e.target.value})}></textarea>

      <label>Attach screenshot (optional for OCR autofill)</label>
      <input type="file" accept="image/*" onChange={e=>setFile(e.target.files?.[0] || null)} />
      <button onClick={onOCR}>Run OCR & Autofill</button>

      <div className="grid grid-cols-3 gap-2">
        <div><label>Amount</label><input value={form.amount ?? ''} onChange={e=>setForm({...form, amount: Number(e.target.value)})}/></div>
        <div><label>Phone</label><input value={form.phone ?? ''} onChange={e=>setForm({...form, phone: e.target.value})}/></div>
        <div><label>URL</label><input value={form.url ?? ''} onChange={e=>setForm({...form, url: e.target.value})}/></div>
      </div>

      <label>Next Action</label>
      <select value={form.action} onChange={e=>setForm({...form, action: e.target.value as any})}>
        <option value="auto">Auto-file (save & guide)</option>
        <option value="call">Call 1930 helpline</option>
        <option value="portal">Open national portal</option>
      </select>

      <label className="flex items-center gap-2">
        <input type="checkbox" checked={form.consent} onChange={e=>setForm({...form, consent: e.target.checked})}/>
        I consent to share details for assistance (Ambassador mode)
      </label>

      <button onClick={submit}>Submit & Get Tracking ID</button>
    </div>
  )
}
