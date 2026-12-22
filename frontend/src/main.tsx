import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import App from './pages/App'
import Learn from './pages/Learn'
import Report from './pages/Report'
import Track from './pages/Track'
import Login from './pages/Login'
import Chat from './pages/Chat'
import { useApp } from './store'

function RequireAuth({ children }: { children: JSX.Element }) {
  const token = useApp((s) => s.token)
  return token ? children : <Navigate to="/login" replace />
}

function Home() {
  const token = useApp((s) => s.token)
  return <Navigate to={token ? '/report' : '/login'} replace />
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Home />} />
          <Route path="login" element={<Login />} />
          <Route path="learn" element={<RequireAuth><Learn /></RequireAuth>} />
          <Route path="report" element={<RequireAuth><Report /></RequireAuth>} />
          <Route path="track" element={<RequireAuth><Track /></RequireAuth>} />
          <Route path="chat" element={<Chat />} />
          <Route path="*" element={<Home />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
)
