// A tab-scoped convenience cache, not an authorization check. Always call
// connect() again before loading the workspace, even on a cache hit.
const key = 'teahouse.admin.login'
export const rememberHours = 2
const lifetime = rememberHours * 60 * 60 * 1000
let expiryTimer

export function forgetLogin() {
  clearTimeout(expiryTimer)
  try {
    sessionStorage.removeItem(key)
  } catch {
    // Some browser privacy settings disable storage entirely.
  }
}

function expireAt(expires) {
  clearTimeout(expiryTimer)
  expiryTimer = setTimeout(forgetLogin, expires - Date.now())
}

export function rememberLogin(token) {
  const expires = Date.now() + lifetime
  try {
    sessionStorage.setItem(key, JSON.stringify({ token, expires }))
    expireAt(expires)
    return true
  } catch {
    forgetLogin()
    return false
  }
}

export function readLogin() {
  try {
    const cached = sessionStorage.getItem(key)
    if (!cached) return null
    const { token, expires } = JSON.parse(cached)
    const remaining = expires - Date.now()
    if (
      typeof token === 'string' &&
      token.trim() &&
      Number.isSafeInteger(expires) &&
      remaining > 0 &&
      remaining <= lifetime
    ) {
      expireAt(expires)
      return token
    }
  } catch {
    // Ignore unusable entries; manual sign-in remains available.
  }
  forgetLogin()
  return null
}
