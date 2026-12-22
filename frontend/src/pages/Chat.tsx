import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, errorMessage } from '../api'

type Msg = { from: 'bot' | 'me'; text: string }

export default function Chat() {
  const [lang, setLang] = useState<'en' | 'hi'>('en')
  const [history, setHistory] = useState<Msg[]>([{ from: 'bot', text: 'Namaste! Ask me about reporting, refunds, timelines, OTPs or harassment.' }])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [history])

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const text = q.trim()
    if (!text) return
    setQ('')
    setHistory((h) => [...h, { from: 'me', text }])
    setBusy(true)
    try {
      const { data } = await api.post('/chatbot/ask', { text, lang })
      setHistory((h) => [...h, { from: 'bot', text: data.answer }])
    } catch (err) {
      setHistory((h) => [...h, { from: 'bot', text: errorMessage(err) }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between">
        <h1>Helpbot</h1>
        <select className="w-auto" value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'hi')} aria-label="Answer language">
          <option value="en">English</option>
          <option value="hi">Hinglish</option>
        </select>
      </div>
      <div className="space-y-2 max-h-80 overflow-auto" aria-live="polite">
        {history.map((m, i) => (
          <div key={i} className={m.from === 'me' ? 'text-right' : ''}>
            <span className={m.from === 'me' ? 'bubble me' : 'bubble'}>{m.text}</span>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="flex gap-2" onSubmit={send}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type your question" maxLength={500} />
        <button disabled={busy || !q.trim()}>Send</button>
      </form>
    </div>
  )
}
