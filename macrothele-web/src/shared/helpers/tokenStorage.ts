let cachedToken: string | null =
  typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null

export function getToken(): string | null {
  if (cachedToken) {
    return cachedToken
  }
  if (typeof localStorage === 'undefined') {
    return null
  }
  const directToken = localStorage.getItem('token')
  if (directToken) {
    cachedToken = directToken
  }
  return directToken
}

export function setToken(token: string | null): void {
  cachedToken = token
  if (typeof localStorage === 'undefined') return
  if (token) {
    localStorage.setItem('token', token)
  } else {
    localStorage.removeItem('token')
  }
}

export function clearAllTokenStorage(): void {
  cachedToken = null
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('token')
    localStorage.removeItem('auth')
  }
}

export function isTokenExpired(token: string | null): boolean {
  if (!token) return true
  try {
    const parts = token.split('.')
    if (parts.length < 2) return true
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const decoded = JSON.parse(atob(base64)) as { exp?: number }
    if (!decoded.exp) return false
    return Date.now() >= (decoded.exp - 10) * 1000
  } catch {
    return true
  }
}
