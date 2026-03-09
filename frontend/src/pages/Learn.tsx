
import { useEffect, useState } from 'react'
import { api } from '../api'

type Lesson = { id:number; title:string; content:string; tip:string; lang:'en'|'hi' }
export default function Learn(){
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [progress, setProgress] = useState<Record<number, number>>({})

  useEffect(()=>{
    (async ()=>{
      const { data } = await api.get('/lessons')
      setLessons(data.lessons)
      setProgress(data.progress || {})
    })()
  }, [])

  const mark = async (id:number, score:number)=>{
    await api.post('/lessons/mark', { id, score })
    const { data } = await api.get('/lessons')
    setProgress(data.progress || {})
  }

  return (
    <div className="space-y-3">
      <h1>Awareness Hub</h1>
      {lessons.map(l => (
        <div key={l.id} className="card">
          <h2>{l.title}</h2>
          <p className="mt-2">{l.content}</p>
          <div className="text-sm text-slate-600 mt-2">Tip: {l.tip}</div>
          <div className="mt-3 flex gap-2">
            <button onClick={()=>mark(l.id, 5)}>Got it</button>
            <button onClick={()=>mark(l.id, 3)}>Somewhat</button>
            <button onClick={()=>mark(l.id, 1)}>Repeat later</button>
          </div>
          <div className="text-xs mt-2">Strength: {progress[l.id] ?? 0}</div>
        </div>
      ))}
    </div>
  )
}
