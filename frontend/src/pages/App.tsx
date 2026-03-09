
import { Outlet, Link, useLocation } from 'react-router-dom'
import { useApp } from '../store'

export default function App(){
  const { user } = useApp()
  const loc = useLocation()
  return (
    <div className="max-w-screen-sm mx-auto p-4 space-y-4">
      <header className="flex items-center justify-between">
        <div className="text-sky-700 font-bold text-xl">CyberAid</div>
        <nav className="flex gap-2 text-sm">
          <Link to="/learn" className={loc.pathname.startsWith('/learn')?'underline':''}>Learn</Link>
          <Link to="/report" className={loc.pathname.startsWith('/report')?'underline':''}>Report</Link>
          <Link to="/track" className={loc.pathname.startsWith('/track')?'underline':''}>Track</Link>
          <Link to="/chat" className={loc.pathname.startsWith('/chat')?'underline':''}>Help</Link>
        </nav>
      </header>
      {!user && loc.pathname !== '/login' ? (
        <div className="card">Please <Link className="text-sky-700 underline" to="/login">login</Link> to continue.</div>
      ) : null}
      <Outlet/>
      <footer className="text-center text-xs text-slate-500 py-4">1930 • cybercrime.gov.in • © CyberAid</footer>
    </div>
  )
}
