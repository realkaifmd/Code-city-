import { useCity } from '../store/useCity'
import { FLAGS } from '../scene/colors'

export default function Hud() {
  const mode = useCity((s) => s.mode)
  const flagFilter = useCity((s) => s.flagFilter)
  const setFlagFilter = useCity((s) => s.setFlagFilter)
  const counts = useCity((s) => s.city.stats.flags)

  return (
    <>
      <div className="panel absolute left-3 top-3 rounded-lg p-2 text-xs space-y-1">
        <div className="text-violet-300 mb-1">Code health (click to filter)</div>
        {Object.entries(FLAGS).filter(([k]) => counts[k]).map(([k, m]) => (
          <button key={k} onClick={() => setFlagFilter(k)}
            className={`flex items-center gap-2 w-full text-left rounded px-1 ${flagFilter === k ? 'bg-white/10' : ''}`}>
            <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: m.color, boxShadow: `0 0 8px ${m.color}` }} />
            <span className="flex-1">{m.label}</span>
            <span className="text-violet-300">{counts[k]}</span>
          </button>
        ))}
      </div>

      <div className="panel absolute right-3 top-3 rounded-lg px-3 py-2 text-xs text-violet-200">
        {mode === 'orbit'
          ? 'Drag: rotate · Right-drag: pan · Scroll: zoom · Click a building'
          : 'WASD move · Shift sprint · Q/E down/up · Esc releases mouse'}
      </div>

      {mode === 'walk' && (
        <button id="walk-lock" className="panel absolute left-1/2 top-16 -translate-x-1/2 rounded-lg px-4 py-2 text-sm">
          Click to take control
        </button>
      )}
    </>
  )
}
