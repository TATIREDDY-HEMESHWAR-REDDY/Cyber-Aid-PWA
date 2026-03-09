
import { create } from 'zustand'

type User = { id: string; phoneOrEmail: string; role: 'user' | 'ambassador' }
type State = {
  user: User | null
  token: string | null
  setAuth: (user: User, token: string) => void
  clear: () => void
}

export const useApp = create<State>((set)=> ({
  user: null, token: null,
  setAuth: (user, token) => set({ user, token }),
  clear: () => set({ user: null, token: null })
}))
