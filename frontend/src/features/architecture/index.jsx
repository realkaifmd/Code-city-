import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../../api/client'
import { useCity } from '../../store/useCity'

const REASONS = {
  hub: 'Hub: many modules depend on it',
  cycle: 'Circular dependency',
  complex: 'Unusually complex',
  unhealthy: 'Low code health',
  oversized: 'Holds a large share of the code',
}
const healthColor = (h) => (h >= 85 ? '#34d399' : h >= 70 ? '#facc15' : h >= 55 ? '#fb923c' : '#f43f5e')
const NW = 160, NH = 50, GX = 30, GY = 100, PAD = 30

function useArchitecture(key) {
  const [state, setState] = useState({ data: null, error: null })
  useEffect(() => {
    let alive = true
    setState({ data: null, error: null })
    api.get('/architecture', { key })
      .then((data) => alive && setState({ data, error: null }))
      .catch((e) => alive && setState({ data: null, error: e.message }))
    return () => { alive = false }
  }, [key])
  return state
}

function computeLayout(data) {
  const layers = []
  data.modules.forEach((m) => { (layers[m.layer] ??= []).push(m) })
  const order = new Map()
  layers.forEach((L, li) => {
    if (li === 0) L.sort((a, b) => b.loc - a.loc)
    else {
      const bary = (m) => {
        const ps = m.used_by.map((id) => order.get(id)).filter((x) => x != null)
        return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : 1e9
      }
      L.sort((a, b) => bary(a) - bary(b))
    }
    L.forEach((m, i) => order.set(m.id, i))
  })
  const widest = Math.max(...layers.map((L) => L.length * (NW + GX) - GX))
  const pos = new Map()
  layers.forEach((L, li) => {
    const lw = L.length * (NW + GX) - GX
    L.forEach((m, i) => pos.set(m.id, { x: PAD + (widest - lw) / 2 + i * (NW + GX), y: PAD + li * (NH + GY) }))
  })
  return { pos, W: widest + PAD * 2, H: layers.length * (NH + GY) - GY + PAD * 2 }
}

function edgePath(a, b) {
  const x1 = a.x + NW / 2, x2 = b.x + NW / 2
  if (b.y > a.y) {
    const y1 = a.y + NH, dy = (b.y - y1) / 2
    return `M${x1},${y1} C${x1},${y1 + dy} ${x2},${b.y - dy} ${x2},${b.y}`
  }
  if (b.y === a.y) {
    const y = a.y + NH
    return `M${x1},${y} C${x1},${y + 50} ${x2},${y + 50} ${x2},${y}`
  }
  return `M${x1},${a.y} C${x1},${a.y - 60} ${x2},${b.y + NH + 60} ${x2},${b.y + NH}`
}

const clip = (s, n) => (s.length > n ? '…' + s.slice(-(n - 1)) : s)

function Detail({ m, data, onSelect }) {
  const setSearch = useCity((s) => s.setSearch)
  const List = ({ title, ids }) => ids.length > 0 && (
    <div>
      <div className="text-xs text-violet-400 mb-1">{title} ({ids.length})</div>
      {ids.map((id) => <button key={id} onClick={() => onSelect(id)} className="block text-left text-sm text-cyan-300 hover:underline truncate w-full">{id}</button>)}
    </div>
  )
  return (
    <div className="space-y-3 text-sm">
      <div className="font-semibold break-all text-base">{m.name}</div>
      <div className="grid grid-cols-2 gap-2">
        {[['Files', m.files], ['Lines', m.loc.toLocaleString()], ['Avg complexity', m.avg_complexity], ['Health', m.health],
          ['Instability', m.instability], ['Layer', m.layer + 1]].map(([l, v]) => (
          <div key={l} className="bg-black/30 rounded p-2"><div className="text-xs text-violet-400">{l}</div><div className="font-semibold">{v}</div></div>
        ))}
      </div>
      {m.reasons.length > 0 && (
        <div className="space-y-1">
          {m.reasons.map((r) => <div key={r} className="text-xs text-rose-300">⚠ {REASONS[r]}</div>)}
        </div>
      )}
      <List title="Depends on" ids={m.depends_on} />
      <List title="Used by" ids={m.used_by} />
      {m.externals.length > 0 && (
        <div>
          <div className="text-xs text-violet-400 mb-1">External packages</div>
          <div className="flex flex-wrap gap-1">{m.externals.map((e) => <span key={e.name} className="chip">{e.name} · {e.count}</span>)}</div>
        </div>
      )}
      {m.id !== '(root)' && (
        <button className="chip" onClick={() => setSearch(m.id + '/')}>Highlight in city (clear it in Explorer search)</button>
      )}
    </div>
  )
}

function MapOverlay({ data, initial, onClose }) {
  const [sel, setSel] = useState(initial)
  const { pos, W, H } = useMemo(() => computeLayout(data), [data])
  const byId = useMemo(() => new Map(data.modules.map((m) => [m.id, m])), [data])
  const m = sel && byId.get(sel)
  const usedExt = new Set(m ? m.externals.map((e) => e.name) : [])

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  return createPortal(
    <div className="fixed inset-4 z-50 panel rounded-xl flex flex-col" style={{ background: 'rgba(5,1,15,0.96)' }}>
      <div className="flex items-center px-4 py-2 border-b border-violet-500/30">
        <span className="neon-text font-bold">Architecture map</span>
        <span className="ml-4 text-xs text-violet-300">Top = entry points · arrows point from a module to what it depends on · click a module</span>
        <div className="flex-1" />
        <button className="chip" onClick={onClose}>Close (Esc)</button>
      </div>
      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 scroll p-2">
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: Math.min(W, 900) }} onClick={() => setSel(null)}>
            <defs>
              {[['arrow', '#7c6bd6'], ['arrowHot', '#67e8f9'], ['arrowCycle', '#f43f5e']].map(([id, c]) => (
                <marker key={id} id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0,0 L10,5 L0,10 z" fill={c} />
                </marker>
              ))}
            </defs>
            {data.edges.map((e) => {
              const hot = sel && (e.source === sel || e.target === sel)
              const color = e.cycle ? '#f43f5e' : hot ? '#67e8f9' : '#7c6bd6'
              return (
                <path key={e.source + '>' + e.target} d={edgePath(pos.get(e.source), pos.get(e.target))} fill="none"
                  stroke={color} strokeWidth={1 + Math.log2(e.weight + 1) * 0.8}
                  opacity={sel ? (hot ? 1 : 0.1) : 0.55}
                  markerEnd={`url(#${e.cycle ? 'arrowCycle' : hot ? 'arrowHot' : 'arrow'})`} />
              )
            })}
            {data.modules.map((mod) => {
              const p = pos.get(mod.id)
              const dim = sel && sel !== mod.id && !mod.depends_on.includes(sel) && !mod.used_by.includes(sel)
              return (
                <g key={mod.id} transform={`translate(${p.x},${p.y})`} opacity={dim ? 0.3 : 1} style={{ cursor: 'pointer' }}
                  onClick={(e) => { e.stopPropagation(); setSel(mod.id) }}>
                  <rect width={NW} height={NH} rx="8" fill="#0d0826" stroke={mod.bottleneck ? '#f43f5e' : healthColor(mod.health)}
                    strokeWidth={sel === mod.id ? 3 : mod.bottleneck ? 2.5 : 1.5} strokeDasharray={mod.cycle ? '5 3' : undefined} />
                  <text x="10" y="21" fill="#e0e7ff" fontSize="13" fontWeight="600">{clip(mod.name, 20)}</text>
                  <text x="10" y="39" fill="#a5b4fc" fontSize="11">{mod.files} files · cx {mod.avg_complexity}</text>
                  {mod.reasons.length > 0 && <text x={NW - 20} y="21" fill="#f43f5e" fontSize="14">⚠</text>}
                </g>
              )
            })}
          </svg>
          {data.externals.length > 0 && (
            <div className="mt-3 px-2">
              <div className="text-xs text-violet-400 mb-1">External dependencies{m ? ` (highlighted: used by ${m.name})` : ''}</div>
              <div className="flex flex-wrap gap-1">
                {data.externals.map((e) => (
                  <span key={e.name} className="chip" data-on={usedExt.has(e.name)} title={e.modules.join(', ')}>{e.name} · {e.count}</span>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="w-[320px] border-l border-violet-500/30 scroll p-3">
          {m ? <Detail m={m} data={data} onSelect={setSel} /> : (
            <div className="text-sm text-violet-300 space-y-2">
              <p>Click a module to see its dependencies, metrics and risks.</p>
              <p><span className="inline-block w-3 h-3 rounded-sm border-2 border-rose-500 align-middle mr-1" />Bottleneck module</p>
              <p><span className="inline-block w-3 h-3 rounded-sm border-2 border-dashed border-rose-400 align-middle mr-1" />Part of a circular dependency</p>
              <p className="text-xs text-violet-400">Border color shows health: green is healthy, red is poor.</p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

function Architecture() {
  const key = useCity((s) => s.city.meta.key)
  const { data, error } = useArchitecture(key)
  const [open, setOpen] = useState(null) // null = closed, '' = open with no selection, id = open with selection

  if (error) return <p className="p-4 text-sm text-rose-400">{error}</p>
  if (!data) return <p className="p-4 text-sm text-violet-300 animate-pulse">Analyzing architecture…</p>

  const risky = data.modules.filter((m) => m.reasons.length).sort((a, b) => b.reasons.length - a.reasons.length)
  return (
    <div className="p-3 space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {[['Modules', data.summary.modules], ['Cycles', data.summary.cycles], ['Bottlenecks', data.summary.bottlenecks.length]].map(([l, v]) => (
          <div key={l} className="bg-black/30 rounded p-2"><div className="text-xs text-violet-400">{l}</div><div className="text-xl font-semibold">{v}</div></div>
        ))}
      </div>
      <button className="chip w-full py-2 text-center" data-on="true" onClick={() => setOpen('')}>Open architecture map</button>
      <section>
        <h3 className="text-sm text-violet-300 mb-1">Risks</h3>
        {risky.length === 0 && <p className="text-xs text-emerald-300">No architectural risks detected.</p>}
        {risky.map((m) => (
          <button key={m.id} onClick={() => setOpen(m.id)} className="block w-full text-left py-1">
            <div className="text-sm text-cyan-300 truncate">{m.bottleneck ? '🔥 ' : ''}{m.name}</div>
            <div className="text-xs text-rose-300">{m.reasons.map((r) => REASONS[r]).join(' · ')}</div>
          </button>
        ))}
      </section>
      {open !== null && <MapOverlay data={data} initial={open || null} onClose={() => setOpen(null)} />}
    </div>
  )
}

export default { id: 'architecture', label: 'Architecture', order: 35, placement: 'sidebar', Panel: Architecture }
