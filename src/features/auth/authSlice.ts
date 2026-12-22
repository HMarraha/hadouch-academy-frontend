import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AuthUser } from '../../types/academy'

const STORAGE_KEY = 'hadouch.session'

export interface AuthState {
  token: string | null
  user: AuthUser | null
  /** true while a stored token is being checked against /auth/me on page load */
  restoring: boolean
}

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

const storedToken = readStoredToken()

const initialState: AuthState = {
  token: storedToken,
  user: null,
  restoring: Boolean(storedToken),
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    signedIn(state, action: PayloadAction<{ token: string; user: AuthUser }>) {
      state.token = action.payload.token
      state.user = action.payload.user
      state.restoring = false
    },
    sessionRestored(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload
      state.restoring = false
    },
    signedOut(state) {
      state.token = null
      state.user = null
      state.restoring = false
    },
  },
})

export const { signedIn, sessionRestored, signedOut } = authSlice.actions
export const authReducer = authSlice.reducer

/** Keeps the token in localStorage so a page refresh keeps the user signed in. */
export function persistToken(token: string | null) {
  try {
    if (token) localStorage.setItem(STORAGE_KEY, token)
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // storage disabled (private mode): the session simply lasts until reload
  }
}
