import { useState } from 'react'
import { api } from '../../api/client'
import { useCity } from '../../store/useCity'
import { FLAGS } from '../../scene/colors'

// Register the comparison statuses so the legend, filters and building colours know them.
Object.assign(FLAGS, {
  diff_added: { label: 'Added', color: '#22c55e', beacon: false },
  diff_removed: { label: 'Removed', color: '#ef4444', beacon: false },
  diff_changed: { label: 'Changed', color: '#f59e0b', beacon: false },
})

const signed = (n) => (n > 0 ? `+${n}` : `${n}`)
const ROWS = [
  ['Files', 'files', null], ['Lines', 'loc', null], ['Functions', 'functions', null],
  ['Dependencies', 'dependencies', null], ['Avg complexity', 'avg_complexity', 'down'], ['Health', 'health', 'up'],
]

function Setup() {
  const city = useCity((s) => s.city)
  const request = useCity((s) => s.request)
  const [url, setUrl] = useState(request?.url ?? `https://github.com/${city.meta.owner}/${city.meta.repo}`)
  const [branch, setBranch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const merged = await api.post('/compare', { key: city.meta.key, url: url.trim(), branch: branch.trim() || null, token: request?.token || null })
      const s = useCity.getState()
      s.setExt('compareBack', city)
      s.setCity(merged)
      s.setColorMode('health')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="p-3 space-y-3">
      <p className="text-sm text-violet-300">
        Compare <span className="text-cyan-300">{city.meta.owner}/{city.meta.repo}@{city.meta.ref}</span> with another repository or branch.
        Tip: keep the same URL and enter a different branch to compare branches.
      </p>
      <input className="w-full bg-black/40 border border-violet-500/40 rounded px-3 py-1.5 text-sm outline-none focus:border-cyan-400"
        placeholder="Second repository URL" value={url} onChange={(e) => setUrl(e.target.value)} disabled={busy} />
      <input className="w-full bg-black/40 border border-violet-500/40 rounded px-3 py-1.5 text-sm outline-none focus:border-cyan-400"
        placeholder="Branch (default branch if empty)" value={branch} onChange={(e) => setBranch(e.target.value)} disabled={busy} />
      <button className="chip w-full py-2 text-center" data-on="true" disabled={busy || !url.trim()} onClick={run}>
        {busy ? 'Comparing…' : 'Compare'}
      </button>
      {error && <p className="text-sm text-rose-400">{error}</p>}
    </div>
  )
}

function Result({ compare }) {
  const flagFilter = useCity((s) => s.flagFilter)
  const setFlagFilter = useCity((s) => s.setFlagFilter)
  const select = useCity((s) => s.select)
  const back = useCity((s) => s.ext.compareBack)
  const { counts, summary, edges, changes } = compare

  const goBack = () => {
    const s = useCity.getState()
    if (back) s.setCity(back)
    else s.reset()
    s.setExt('compareBack', null)
  }

  return (
    <div className="p-3 space-y-4">
      <div className="flex items-center gap-2">
        <div className="flex-1 text-xs text-violet-300 truncate">
          <div><span className="text-cyan-300">A</span> {compare.a}</div>
          <div><span className="text-cyan-300">B</span> {compare.b}</div>
        </div>
        <button className="chip" onClick={goBack}>Back</button>
      </div>

      <div className="flex flex-wrap gap-1">
        {['added', 'removed', 'changed'].map((k) => (
          <button key={k} className="chip" data-on={flagFilter === `diff_${k}`} onClick={() => setFlagFilter(`diff_${k}`)}
            style={{ color: FLAGS[`diff_${k}`].color }}>
            {FLAGS[`diff_${k}`].label} {counts[k] ?? 0}
          </button>
        ))}
        <span className="text-xs text-violet-400 self-center ml-1">{counts.same ?? 0} unchanged</span>
      </div>

      <table className="w-full text-sm">
        <thead><tr className="text-xs text-violet-400 text-left"><th /><th>A</th><th>B</th><th>Δ</th></tr></thead>
        <tbody>
          {ROWS.map(([label, k, better]) => {
            const a = summary.a[k], b = summary.b[k], d = Math.round((b - a) * 10) / 10
            const good = better === 'up' ? d > 0 : better === 'down' ? d < 0 : null
            return (
              <tr key={k} className="border-t border-violet-500/20">
                <td className="py-1 text-violet-300">{label}</td>
                <td>{a.toLocaleString()}</td><td>{b.toLocaleString()}</td>
                <td className={d === 0 || good === null ? '' : good ? 'text-emerald-400' : 'text-rose-400'}>{signed(d)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="text-xs text-violet-400">Dependencies: +{edges.added} new, −{edges.removed} removed.</p>

      <section>
        <h3 className="text-sm text-violet-300 mb-1">Biggest differences</h3>
        {changes.length === 0 && <p className="text-xs text-emerald-300">The two sides are identical.</p>}
        {changes.slice(0, 60).map((c) => (
          <button key={c.path} onClick={() => select(c.path)} className="block w-full text-left py-1 hover:bg-white/5 rounded px-1" title={c.path}>
            <div className="text-sm truncate" style={{ color: FLAGS[`diff_${c.status}`].color }}>
              {c.status === 'added' ? '+ ' : c.status === 'removed' ? '− ' : '~ '}{c.path}
            </div>
            {c.status === 'changed' && (
              <div className="text-xs text-violet-300">lines {c.loc[0]}→{c.loc[1]} · complexity {c.complexity[0]}→{c.complexity[1]}</div>
            )}
          </button>
        ))}
      </section>
    </div>
  )
}

function Compare() {
  const compare = useCity((s) => s.city.compare)
  return compare ? <Result compare={compare} /> : <Setup />
}

export default { id: 'compare', label: 'Compare', order: 28, placement: 'sidebar', Panel: Compare }
