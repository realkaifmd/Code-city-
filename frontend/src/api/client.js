const BASE = import.meta.env.VITE_API_URL ?? '/api'

async function req(path, opts) {
  const r = await fetch(BASE + path, opts)
  if (!r.ok) {
    let msg = r.statusText
    try { msg = (await r.json()).detail || msg } catch { /* ignore */ }
    throw new Error(msg)
  }
  return r.json()
}

const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v != null && v !== '')).toString()

export const api = {
  get: (path, params = {}) => req(`${path}?${qs(params)}`),
  post: (path, body) => req(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  analyze: (body) => api.post('/repos/analyze', body),
  source: (key, path) => api.get('/repos/source', { key, path }),
  branches: (url, token) => api.get('/repos/branches', { url, token }),
  commits: (url, branch, limit = 100, token) => api.get('/repos/commits', { url, branch, limit, token }),
}
