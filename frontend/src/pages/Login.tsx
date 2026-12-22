import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, errorMessage } from '../api'
import { useApp } from '../store'

export default function Login() {
  const [id, setId] = useState('')
  const [otp, setOtp] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  const setAuth = useApp((s) => s.setAuth)

  const request = async (e?: FormEvent) => {
    e?.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api.post('/auth/request-otp', { phoneOrEmail: id })
      setSent(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const verify = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { data } = await api.post('/auth/verify', { phoneOrEmail: id, otp })
      setAuth(data.user, data.token)
      nav('/report')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card space-y-3">
      <h1>Log in</h1>
      <p className="text-sm text-slate-600">We send a one-time code. No password needed.</p>

      {!sent ? (
        <form className="space-y-3" onSubmit={request}>
          <label htmlFor="id">Email or mobile number</label>
          <input id="id" value={id} onChange={(e) => setId(e.target.value)} placeholder="you@example.com or 9876543210" autoComplete="username" required />
          <button disabled={busy}>{busy ? 'Sending...' : 'Send code'}</button>
        </form>
      ) : (
        <form className="space-y-3" onSubmit={verify}>
          <p className="text-sm">
            Code sent to <b>{id}</b>. It expires in 5 minutes.{' '}
            <button type="button" className="btn-link" onClick={() => { setSent(false); setOtp('') }}>Change</button>
          </p>
          <label htmlFor="otp">6-digit code</label>
          <input id="otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" required />
          <div className="flex flex-wrap gap-2">
            <button disabled={busy || otp.length !== 6}>{busy ? 'Checking...' : 'Verify and continue'}</button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => request()}>Resend code</button>
          </div>
        </form>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      <p className="text-xs text-slate-500">
        Never share this code with anyone. In local development the code is printed in the API console.
      </p>
    </div>
  )
}
