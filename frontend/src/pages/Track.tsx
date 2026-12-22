import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, errorMessage } from '../api'

type Event = { status: string; at: string }
type Item = {
  trackingId: string
  type: string
  status: string
  createdAt: string
  amount?: number
  moneyStatus?: string
  events: Event[]
}
type Detail = Item & { details: string; phone?: string; url?: string }

const LABEL: Record<string, string> = {
  received: 'Received',
  'FIR filed': 'FIR filed',
  'funds-frozen': 'Funds frozen',
  refunded: 'Refunded',
  'under-investigation': 'Under investigation',
  closed: 'Closed',
}
const TYPE: Record<string, string> = { phishing: 'Phishing / OTP scam', financial: 'Financial fraud', harassment: 'Harassment', other: 'Other' }
const pathFor = (amount?: number) => (amount ? ['received', 'FIR filed', 'funds-frozen', 'refunded'] : ['received', 'FIR filed', 'under-investigation', 'closed'])

function Steps({ item }: { item: Item }) {
  const path = pathFor(item.amount)
  const reached = path.indexOf(item.status)
  return (
    <ol className="steps">
      {path.map((s, i) => (
        <li key={s} className={i < reached ? 'done' : i === reached ? 'current' : ''}>
          <span className="dot">{i < reached ? '✓' : i + 1}</span>
          {LABEL[s]}
        </li>
      ))}
    </ol>
  )
}

export default function Track() {
  const [items, setItems] = useState<Item[] | null>(null)
  const [open, setOpen] = useState<Detail | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/reports/my')
      setItems(data.items)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 10_000)
    return () => clearInterval(t)
  }, [load])

  const toggle = async (id: string) => {
    if (open?.trackingId === id) return setOpen(null)
    try {
      const { data } = await api.get(`/reports/${id}`)
      setOpen(data)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div className="space-y-3">
      <h1>My reports</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {items === null && !error && <div className="card">Loading...</div>}
      {items?.length === 0 && (
        <div className="card">
          No reports yet. <Link className="btn-link" to="/report">Report an incident</Link>
        </div>
      )}
      {items?.map((x) => (
        <div key={x.trackingId} className="card space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <b>{TYPE[x.type] ?? x.type}</b>
            <span className="font-mono text-sm text-slate-500">#{x.trackingId}</span>
          </div>
          <div className="text-sm text-slate-600">
            Filed {new Date(x.createdAt).toLocaleString()}
            {x.amount ? ` · ₹${x.amount.toLocaleString('en-IN')}` : ''}
          </div>
          <Steps item={x} />
          <button className="btn-link" onClick={() => toggle(x.trackingId)}>
            {open?.trackingId === x.trackingId ? 'Hide details' : 'View details and timeline'}
          </button>
          {open?.trackingId === x.trackingId && (
            <div className="rounded-xl bg-slate-50 p-3 text-sm space-y-2">
              <p className="whitespace-pre-wrap">{open.details}</p>
              {open.phone && <p>Phone: {open.phone}</p>}
              {open.url && <p className="break-all">Link: {open.url}</p>}
              <ul className="space-y-1">
                {open.events.map((e, i) => (
                  <li key={i}>
                    <b>{LABEL[e.status] ?? e.status}</b> · {new Date(e.at).toLocaleString()}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
