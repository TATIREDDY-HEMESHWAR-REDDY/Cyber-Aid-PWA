import axios from 'axios'
import { useApp } from './store'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000'
export const api = axios.create({ baseURL: API_BASE })

api.interceptors.request.use((config) => {
  const token = useApp.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    // Expired or invalid session: sign out and send the user to login.
    if (err.response?.status === 401 && useApp.getState().token) {
      useApp.getState().clear()
      if (location.pathname !== '/login') location.assign('/login')
    }
    return Promise.reject(err)
  }
)

export const errorMessage = (err: unknown) =>
  (axios.isAxiosError(err) && (err.response?.data as { error?: string })?.error) ||
  (axios.isAxiosError(err) && !err.response ? 'Cannot reach the server. Check your connection.' : 'Something went wrong')
