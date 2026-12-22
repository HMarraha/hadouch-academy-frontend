import { AxiosError } from 'axios';
import { api, toApiError, type ApiEnvelope } from '../api/client';
import { store } from '../app/store';
import { signedOut } from '../features/auth/authSlice';

/** Moroccan dirhams, e.g. 60000 → "600 DH" (centimes only shown when there are any). */
export function formatMad(cents: number): string {
  const amount = cents / 100;
  const text = new Intl.NumberFormat('fr-MA', {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${text} DH`;
}

/** Today's date as YYYY-MM-DD in the browser's local time zone. */
export function todayYmd(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatShortDate(isoOrYmd: string): string {
  const date = isoOrYmd.includes('T')
    ? new Date(isoOrYmd)
    : new Date(`${isoOrYmd}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoOrYmd;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return formatShortDate(iso);
}

/**
 * Calls the Hadouch Academy API.
 * `url` keeps the '/api/...' form used across the components; the backend's
 * { success, data, message } envelope is unwrapped so callers get `data` back.
 * A 401 on an authenticated call means the session expired: the user is signed out.
 */
export async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  try {
    const response = await api.request<ApiEnvelope<T>>({
      url: url.replace(/^\/api(?=\/)/, ''),
      method: options.method ?? 'GET',
      headers,
      data: options.body,
    });
    return response.data.data;
  } catch (err) {
    if (options.token && err instanceof AxiosError && err.response?.status === 401) {
      store.dispatch(signedOut());
    }
    throw toApiError(err);
  }
}

/** Downloads a protected file (study material, lab PDF, payment proof) and saves it in the browser. */
export async function downloadProtectedFile(fileId: string, fileName: string, token: string): Promise<void> {
  try {
    const response = await api.get<Blob>(`/files/${encodeURIComponent(fileId)}`, {
      headers: { Authorization: `Bearer ${token}` },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(response.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    // error bodies arrive as Blob because of responseType: 'blob'
    if (err instanceof AxiosError && err.response?.data instanceof Blob) {
      const text = await err.response.data.text().catch(() => '');
      let message: string | undefined;
      try {
        message = (JSON.parse(text) as { message?: string }).message;
      } catch {
        message = undefined;
      }
      if (message) throw new Error(message);
    }
    throw toApiError(err);
  }
}
