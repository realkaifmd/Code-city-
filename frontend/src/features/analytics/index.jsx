import { useCity } from '../../store/useCity'
import { FLAGS, LANG_COLORS } from '../../scene/colors'

const Card = ({ label, value }) => (
  <div className="bg-black/30 rounded p-2">
    <div className="text-xs text-violet-400">{label}</div>
    <div className="text-xl font-semibold">{value}</div>
  </div>
)

function Bar({ label, value, max, color, onClick }) {
  return (
    <button onClick={onClick} className="w-full text-left text-xs block">
      <div className="flex justify-between"><span>{label}</span><span className="text-violet-300">{value}</span></div>
      <div className="h-1.5 bg-white/10 rounded"><div className="h-full rounded" style={{ width: `${(value / max) * 100}%`, background: color }} /></div>
    </button>
  )
}

function Analytics() {
  const city = useCity((s) => s.city)
  const select = useCity((s) => s.select)
  const setFlagFilter = useCity((s) => s.setFlagFilter)
  const s = city.stats
  const maxLoc = Math.max(...s.languages.map((l) => l.loc), 1)

  return (
    <div className="p-3 space-y-4">
      {city.meta.description && <p className="text-sm text-violet-200">{city.meta.description}</p>}
      <div className="grid grid-cols-3 gap-2">
        <Card label="Files" value={s.files} />
        <Card label="Lines" value={s.loc.toLocaleString()} />
        <Card label="Functions" value={s.functions.toLocaleString()} />
        <Card label="Dependencies" value={s.dependencies} />
        <Card label="Avg complexity" value={s.avg_complexity} />
        <Card label="Health" value={`${s.health}/100`} />
      </div>
      {city.meta.capped && (
        <p className="text-xs text-amber-300">
          Showing the {s.files} largest of {city.meta.total_source_files} source files. Raise MAX_FILES in backend/.env to include more.
        </p>
      )}

      <section className="space-y-1.5">
        <h3 className="text-sm text-violet-300">Languages (lines)</h3>
        {s.languages.map((l) => <Bar key={l.name} label={l.name} value={l.loc} max={maxLoc} color={LANG_COLORS[l.name] ?? '#94a3b8'} />)}
      </section>

      <section className="space-y-1.5">
        <h3 className="text-sm text-violet-300">Maintenance concerns</h3>
        {Object.entries(FLAGS).filter(([k]) => s.flags[k]).map(([k, m]) => (
          <Bar key={k} label={m.label} value={s.flags[k]} max={s.files} color={m.color} onClick={() => setFlagFilter(k)} />
        ))}
      </section>

      <section>
        <h3 className="text-sm text-violet-300 mb-1">Most complex files</h3>
        {s.top_complex.map((p) => (
          <button key={p} onClick={() => select(p)} className="block w-full text-left text-xs text-cyan-300 hover:underline truncate">{p}</button>
        ))}
      </section>

      <section>
        <h3 className="text-sm text-violet-300 mb-1">Architectural hubs (most connected)</h3>
        {s.most_connected.map((p) => (
          <button key={p} onClick={() => select(p)} className="block w-full text-left text-xs text-cyan-300 hover:underline truncate">{p}</button>
        ))}
      </section>

      {s.externals.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="text-sm text-violet-300">External dependencies (files using)</h3>
          {s.externals.slice(0, 12).map((e) => <Bar key={e.name} label={e.name} value={e.count} max={s.externals[0].count} color="#a78bfa" />)}
        </section>
      )}
    </div>
  )
}

export default { id: 'analytics', label: 'Analytics', order: 30, placement: 'sidebar', Panel: Analytics }
