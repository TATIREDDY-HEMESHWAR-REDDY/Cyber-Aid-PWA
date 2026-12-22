import { useEffect, useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useApp } from '../store'

const links = [
  { to: '/report', label: 'Report' },
  { to: '/track', label: 'Track' },
  { to: '/learn', label: 'Learn' },
  { to: '/chat', label: 'Help' },
]

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

export default function App() {
  const { user, clear } = useApp()
  const nav = useNavigate()
  const online = useOnline()

  const logout = () => {
    clear()
    nav('/login')
  }

  return (
    <div className="max-w-screen-sm mx-auto p-4 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sky-700 font-bold text-xl">CyberAid</div>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              {l.label}
            </NavLink>
          ))}
          {user && (
            <button className="btn-ghost text-sm" onClick={logout}>
              Log out
            </button>
          )}
        </nav>
      </header>

      {!online && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm p-3">
          You are offline. The helpline number below still works by phone. Reports and lessons need an internet connection.
        </div>
      )}

      <Outlet />

      <footer className="rounded-2xl bg-red-50 border border-red-100 p-3 text-center text-sm text-red-800">
        Lost money to fraud? Call <a className="font-bold underline" href="tel:1930">1930</a> immediately ·{' '}
        <a className="underline" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">cybercrime.gov.in</a>
      </footer>
    </div>
  )
}
