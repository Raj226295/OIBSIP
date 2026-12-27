const apiBase = String(import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export function adminToken() {
  return window.localStorage.getItem('tastyAdminToken') || window.sessionStorage.getItem('tastyAdminToken') || ''
}

export function customerToken() {
  return window.localStorage.getItem('tastyCustomerToken') || window.sessionStorage.getItem('tastyCustomerToken') || ''
}

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {})
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (!headers.has('Accept')) headers.set('Accept', 'application/json')
  const token = path.startsWith('/admin') || path === '/auth/me' ? adminToken() : customerToken() || adminToken()
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`${apiBase}${path}`, { ...options, headers })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body.message || `API request failed (${response.status}).`)
  return body
}

export const loginAdmin = (email, password) => apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
export const fetchProducts = (includeInactive = false) => apiRequest(`/products${includeInactive ? '?includeInactive=true' : ''}`)
export const createOrder = (payload, idempotencyKey) => apiRequest('/orders', { method: 'POST', headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}, body: JSON.stringify(payload) })
