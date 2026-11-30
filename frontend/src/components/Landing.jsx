import { useState } from 'react'
import { useCity } from '../store/useCity'

const EXAMPLES = ['pallets/flask', 'expressjs/express', 'psf/requests', 'tiangolo/fastapi']

export default function Landing() {
  const analyze = useCity((s) => s.analyze)
  const loading = useCity((s) => s.loading)
  const error = useCity((s) => s.error)
  const [url, setUrl] = useState('')
  const [branch, setBranch] = useState('')
  const [token, setToken] = useState('')

  const go = (u = url) => u.trim() && analyze({ url: u.trim(), branch: branch.trim() || null, token: token.trim() || null })

  return (
    <div className="h-full flex items-center justify-center p-6"
      style={{ background: 'radial-gradient(ellipse at 50% 120%, #4c1d95 0%, #1e1b4b 35%, #05010f 70%)' }}>
      <div className="w-full max-w-xl">
        <h1 className="neon-text text-6xl font-bold tracking-tight">Code City</h1>
        <p className="mt-3 text-lg text-violet-200">Every codebase has a city. It's time to explore yours.</p>

        <div className="panel rounded-xl p-5 mt-8 space-y-3">
          <input
            className="w-full bg-black/40 border border-violet-500/40 rounded-lg px-4 py-3 outline-none focus:border-cyan-400"
            placeholder="github.com/owner/repo"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && go()}
            disabled={loading}
          />
          <div className="flex gap-3">
            <input className="flex-1 bg-black/40 border border-violet-500/30 rounded-lg px-3 py-2 text-sm outline-none focus:border-cyan-400"
              placeholder="Branch (default branch if empty)" value={branch} onChange={(e) => setBranch(e.target.value)} disabled={loading} />
            <input type="password" className="flex-1 bg-black/40 border border-violet-500/30 rounded-lg px-3 py-2 text-sm outline-none focus:border-cyan-400"
              placeholder="GitHub token (optional)" value={token} onChange={(e) => setToken(e.target.value)} disabled={loading} />
          </div>
          <button onClick={() => go()} disabled={loading || !url.trim()}
            className="w-full rounded-lg py-3 font-semibold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(90deg, #0891b2, #7c3aed)' }}>
            {loading ? 'Building your city…' : 'Build city'}
          </button>
          {error && <p className="text-sm text-rose-400">{error}</p>}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {EXAMPLES.map((e) => (
            <button key={e} className="chip" disabled={loading} onClick={() => { setUrl(e); go(e) }}>{e}</button>
          ))}
        </div>
      </div>
    </div>
  )
}
