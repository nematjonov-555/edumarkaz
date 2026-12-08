import { beginRequest, endRequest, noteNetworkError } from './networkStatus.js'

export const TOKEN_KEY = 'edumarkaz_token'

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export const API_BASE = import.meta.env.VITE_API_URL || '/api'

async function parseResponse(res) {
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return { error: text }
  }
}

export async function api(path, options = {}) {
  const { method = 'GET', body, headers = {}, isForm = false, signal } = options
  const token = getToken()
  const finalHeaders = { Accept: 'application/json', ...headers }
  if (token) finalHeaders.Authorization = `Bearer ${token}`
  let finalBody = body
  if (body && !isForm) {
    finalHeaders['Content-Type'] = 'application/json'
    finalBody = JSON.stringify(body)
  }
  beginRequest()
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: finalHeaders,
      body: finalBody,
      signal
    })
    const data = await parseResponse(res)
    if (!res.ok) {
      throw new ApiError(data?.error || 'So‘rov bajarilmadi.', res.status, data)
    }
    return data
  } catch (error) {
    if (!(error instanceof ApiError) && error?.name !== 'AbortError') noteNetworkError()
    throw error
  } finally {
    endRequest()
  }
}

export async function apiBlob(path) {
  const token = getToken()
  beginRequest()
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
    if (!res.ok) {
      let message = 'Faylni yuklab bo‘lmadi.'
      try {
        const data = await res.json()
        message = data.error || message
      } catch {
        /* ignore */
      }
      throw new ApiError(message, res.status)
    }
    return await res.blob()
  } catch (error) {
    if (!(error instanceof ApiError) && error?.name !== 'AbortError') noteNetworkError()
    throw error
  } finally {
    endRequest()
  }
}

export async function previewReceipt(path) {
  const blob = await apiBlob(path)
  const url = URL.createObjectURL(blob)
  window.open(url, '_blank', 'noopener,noreferrer')
  setTimeout(() => URL.revokeObjectURL(url), 120000)
  return url
}
