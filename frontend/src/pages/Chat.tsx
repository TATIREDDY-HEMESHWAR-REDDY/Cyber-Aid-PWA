
import { useState } from 'react'
import { api } from '../api'

type Msg = { from:'bot'|'me'; text:string }
export default function Chat(){
  const [history, setHistory] = useState<Msg[]>([{from:'bot', text:'Namaste! How can I help? Ask about reporting, refunds, timelines.'}])
  const [q, setQ] = useState('')

  const send = async ()=>{
    const { data } = await api.post('/chatbot/ask', { text:q })
    setHistory(h => [...h, {from:'me', text:q}, {from:'bot', text:data.answer}])
    setQ('')
  }

  return (
    <div className="card space-y-3">
      <h1>Helpbot</h1>
      <div className="space-y-2 max-h-80 overflow-auto">
        {history.map((m,i)=> (
          <div key={i} className={m.from==='me'?'text-right':''}>
            <span className={m.from==='me'?'inline-block bg-sky-600 text-white px-3 py-2 rounded-2xl':'inline-block bg-slate-200 px-3 py-2 rounded-2xl'}>{m.text}</span>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Type your question" />
        <button onClick={send}>Send</button>
      </div>
    </div>
  )
}
