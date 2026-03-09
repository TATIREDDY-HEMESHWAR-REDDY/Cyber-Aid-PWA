
import { useEffect, useState } from 'react'
import { api } from '../api'

type Item = { id:string; type:string; status:string; createdAt:string; amount?:number; moneyStatus?:string }
export default function Track(){
  const [items, setItems] = useState<Item[]>([])
  const load = async ()=>{
    const { data } = await api.get('/reports/my')
    setItems(data.items)
  }
  useEffect(()=>{
    load()
    const t = setInterval(load, 5000) // polling
    return ()=> clearInterval(t)
  }, [])
  return (
    <div className="space-y-3">
      <h1>Tracking Dashboard</h1>
      {items.map(x => (
        <div key={x.id} className="card">
          <div className="flex justify-between"><b>{x.type}</b><span className="text-sm">{new Date(x.createdAt).toLocaleString()}</span></div>
          <div className="mt-1">Status: <b>{x.status}</b></div>
          {x.amount ? <div className="text-sm">Amount: ₹{x.amount}</div> : null}
          {x.moneyStatus ? <div className="text-sm">Funds: {x.moneyStatus}</div> : null}
        </div>
      ))}
      {items.length===0 && <div className="card">No reports yet.</div>}
    </div>
  )
}
