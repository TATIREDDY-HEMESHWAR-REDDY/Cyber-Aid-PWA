
import { useState } from 'react'
import { api } from '../api'
import { useApp } from '../store'
import { useNavigate } from 'react-router-dom'

export default function Login(){
  const [id, setId] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otp, setOtp] = useState('')
  const nav = useNavigate()
  const setAuth = useApp(s=>s.setAuth)

  const request = async ()=>{
    await api.post('/auth/request-otp', { phoneOrEmail: id })
    setOtpSent(true)
    alert('OTP sent (check backend console in this demo)')
  }
  const verify = async ()=>{
    const { data } = await api.post('/auth/verify', { phoneOrEmail: id, otp })
    setAuth(data.user, data.token)
    nav('/learn')
  }

  return (
    <div className="card space-y-3">
      <h1>Login (OTP)</h1>
      <label>Phone or Email</label>
      <input value={id} onChange={e=>setId(e.target.value)} placeholder="e.g. 9876543210 or you@example.com"/>
      {!otpSent ? (
        <button onClick={request}>Request OTP</button>
      ): (
        <div className="space-y-2">
          <label>Enter OTP</label>
          <input value={otp} onChange={e=>setOtp(e.target.value)} placeholder="123456"/>
          <button onClick={verify}>Verify & Continue</button>
        </div>
      )}
      <p className="text-xs text-slate-500">Demo: OTP is printed in backend console.</p>
    </div>
  )
}
