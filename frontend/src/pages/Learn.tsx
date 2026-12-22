import { useEffect, useState } from 'react'
import { api, errorMessage } from '../api'

type Lesson = { id: number; title: string; content: string; tip: string }

export default function Learn() {
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [progress, setProgress] = useState<Record<number, number>>({})
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/lessons')
      .then(({ data }) => {
        setLessons(data.lessons)
        setProgress(data.progress || {})
      })
      .catch((err) => setError(errorMessage(err)))
  }, [])

  const mark = async (id: number, score: number) => {
    try {
      const { data } = await api.post('/lessons/mark', { id, score })
      setProgress((p) => ({ ...p, [id]: data.strength }))
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  // Weakest lessons first, so the ones you still need come up top.
  const ordered = [...lessons].sort((a, b) => (progress[a.id] ?? 0) - (progress[b.id] ?? 0))

  return (
    <div className="space-y-3">
      <h1>Stay safe online</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {ordered.map((l) => {
        const strength = progress[l.id] ?? 0
        return (
          <div key={l.id} className="card space-y-2">
            <h2>{l.title}</h2>
            <p>{l.content}</p>
            <p className="text-sm text-slate-600">Tip: {l.tip}</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => mark(l.id, 5)}>Got it</button>
              <button className="btn-ghost" onClick={() => mark(l.id, 3)}>Somewhat</button>
              <button className="btn-ghost" onClick={() => mark(l.id, 1)}>Show me again</button>
            </div>
            <div className="meter" aria-label={`Confidence ${strength} of 10`}>
              <span style={{ width: `${strength * 10}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
