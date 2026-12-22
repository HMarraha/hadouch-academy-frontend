import axios, { AxiosError } from 'axios'

/** Base URL of the Hadouch Academy API, e.g. http://localhost:3002/api */
export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3002/api').replace(/\/$/, '')

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
})

/** Every API response is wrapped as { success, data, message }. */
export interface ApiEnvelope<T> {
  success: boolean
  data: T
  message: string
}

/** Turns an axios failure into an Error carrying the server's user-facing message. */
export function toApiError(err: unknown): Error {
  if (err instanceof AxiosError) {
    const payload = err.response?.data as Partial<ApiEnvelope<unknown>> | undefined
    if (payload?.message) return new Error(payload.message)
    if (!err.response) return new Error('Unable to reach the Hadouch Academy server. Check your connection.')
    return new Error(`Request failed (${err.response.status})`)
  }
  return err instanceof Error ? err : new Error('Unexpected error')
}
