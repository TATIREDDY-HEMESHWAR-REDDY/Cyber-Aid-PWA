import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export type User = { id: string; phoneOrEmail: string; role: string }
type State = {
  user: User | null
  token: string | null
  setAuth: (user: User, token: string) => void
  clear: () => void
}

// Session storage: the login survives a refresh but ends when the tab is closed,
// which suits a shared or borrowed phone.
export const useApp = create<State>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      setAuth: (user, token) => set({ user, token }),
      clear: () => set({ user: null, token: null }),
    }),
    { name: 'cyberaid-session', storage: createJSONStorage(() => sessionStorage) }
  )
)
