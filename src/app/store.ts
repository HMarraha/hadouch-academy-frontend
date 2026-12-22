import { configureStore } from '@reduxjs/toolkit'
import { authReducer, persistToken } from '../features/auth/authSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
  },
})

// mirror the session token into localStorage whenever it changes
let lastToken = store.getState().auth.token
store.subscribe(() => {
  const { token } = store.getState().auth
  if (token !== lastToken) {
    lastToken = token
    persistToken(token)
  }
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
