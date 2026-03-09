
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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App/>}>
          <Route index element={<Navigate to="/login" />} />
          <Route path="login" element={<Login/>} />
          <Route path="learn" element={<Learn/>} />
          <Route path="report" element={<Report/>} />
          <Route path="track" element={<Track/>} />
          <Route path="chat" element={<Chat/>} />
        </Route>
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
)
