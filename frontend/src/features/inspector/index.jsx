import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { useCity } from '../../store/useCity'
import { flagMeta } from '../../scene/colors'

const Stat = ({ label, value }) => (
  <div className="bg-black/30 rounded p-2">
    <div className="text-xs text-violet-400">{label}</div>
    <div className="text-lg font-semibold">{value}</div>
  </div>
)

function Links({ title, indices }) {
  const files = useCity((s) => s.city.files)
  const select = useCity((s) => s.select)
  if (!indices.length) return null
  return (
    <div>
      <div className="text-xs text-violet-400 mb-1">{title} ({indices.length})</div>
      {indices.map((i) => (
        <button key={i} onClick={() => select(files[i].path)} className="block w-full text-left text-sm text-cyan-300 hover:underline truncate">
          {files[i].path}
        </button>
      ))}
    </div>
  )
}

function Inspector() {
  const city = useCity((s) => s.city)
  const byPath = useCity((s) => s.byPath)
  const out = useCity((s) => s.out)
  const inn = useCity((s) => s.inn)
  const selected = useCity((s) => s.selected)
  const [code, setCode] = useState(null)
  const idx = byPath.get(selected)
  const f = idx != null ? city.files[idx] : null

  useEffect(() => {
    setCode(null)
    if (!f) return
    let alive = true
    api.source(city.meta.key, f.path).then((r) => alive && setCode(r.content)).catch((e) => alive && setCode(`// ${e.message}`))
    return () => { alive = false }
  }, [f, city.meta.key])

  if (!f) return <p className="p-4 text-sm text-violet-400">Click a building to inspect it.</p>

  const lines = (code ?? '').split('\n').slice(0, 400)
  return (
    <div className="p-3 space-y-3">
      <div>
        <div className="font-semibold break-all">{f.path}</div>
        <div className="text-xs text-violet-400">{f.lang}{f.is_test ? ' · test file' : ''}</div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Lines" value={f.loc} />
        <Stat label="Complexity" value={f.complexity} />
        <Stat label="Functions" value={f.functions} />
        <Stat label="Imports" value={f.fan_out} />
        <Stat label="Imported by" value={f.fan_in} />
        <Stat label="Health" value={f.health} />
      </div>
      <div className="flex flex-wrap gap-1">
        {f.flags.length === 0 && <span className="text-xs text-emerald-300">No issues detected</span>}
        {f.flags.map((x) => (
          <span key={x} className="text-xs rounded px-2 py-0.5 border" style={{ borderColor: flagMeta(x).color, color: flagMeta(x).color }}>
            {flagMeta(x).label}
          </span>
        ))}
        {f.dup_ratio > 0 && <span className="text-xs text-violet-300">{Math.round(f.dup_ratio * 100)}% duplicated</span>}
      </div>
      <Links title="Depends on" indices={out[idx]} />
      <Links title="Used by" indices={inn[idx]} />
      <pre className="text-xs bg-black/50 rounded p-2 overflow-auto max-h-[420px] leading-5">
        {code == null ? 'Loading source…' : lines.map((l, i) => (
          <div key={i}><span className="text-violet-500 select-none inline-block w-8 text-right mr-2">{i + 1}</span>{l}</div>
        ))}
      </pre>
    </div>
  )
}

export default { id: 'inspector', label: 'Inspector', order: 20, placement: 'sidebar', activateOnSelect: true, Panel: Inspector }
