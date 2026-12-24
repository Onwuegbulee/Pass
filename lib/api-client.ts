/**
 * Central frontend API client for PASS.
 *
 * When NEXT_PUBLIC_API_BASE_URL is configured (e.g. https://api.pass.ng on Vercel),
 * all requests route directly to the independent Render Express backend with
 * credentialed cookies included.
 *
 * When unset (local single-app development), requests fall back to relative paths
 * against the existing Next.js API routes so nothing breaks during rollout.
 */
export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim()
  if (!configured) return ''
  return configured.replace(/\/+$/, '')
}

export function resolveApiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  const base = getApiBaseUrl()
  return base ? `${base}${normalized}` : normalized
}

export interface ApiRequestOptions extends Omit<RequestInit, 'credentials'> {
  timeoutMs?: number
}

export class ApiError extends Error {
  status: number
  data: unknown
  constructor(message: string, status: number, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

export async function apiFetch(path: string, init: ApiRequestOptions = {}): Promise<Response> {
  const { timeoutMs = 20_000, headers, ...rest } = init
  const controller = new AbortController()
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await fetch(resolveApiUrl(path), {
      ...rest,
      credentials: 'include',
      headers: {
        ...(rest.body && !(rest.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...headers,
      },
      signal: rest.signal ?? controller.signal,
    })
  } finally {
    globalThis.clearTimeout(timer)
  }
}

export async function apiJson<T = unknown>(path: string, init: ApiRequestOptions = {}): Promise<T> {
  const res = await apiFetch(path, init)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : null) || `Request failed (HTTP ${res.status}).`
    throw new ApiError(message, res.status, data)
  }
  return data as T
}
