import { useCity } from '../store/useCity'
import { isLayerOn, layers } from '../registry'

export default function TopBar() {
  const meta = useCity((s) => s.city.meta)
  const layerState = useCity((s) => s.layers)
  const toggleLayer = useCity((s) => s.toggleLayer)
  const colorMode = useCity((s) => s.colorMode)
  const setColorMode = useCity((s) => s.setColorMode)
  const mode = useCity((s) => s.mode)
  const setMode = useCity((s) => s.setMode)
  const reset = useCity((s) => s.reset)

  return (
    <div className="panel flex items-center gap-4 px-4 py-2 border-x-0 border-t-0 z-10">
      <span className="neon-text font-bold text-lg">Code City</span>
      <span className="text-sm text-violet-200 truncate">
        {meta.owner}/{meta.repo} <span className="text-violet-400">@ {meta.ref}</span>
        {meta.capped && <span className="ml-2 text-amber-300">largest files only</span>}
      </span>
      <div className="flex-1" />
      <div className="flex gap-1 items-center">
        {layers.filter((l) => l.toggleable).map((l) => (
          <button key={l.id} className="chip" data-on={isLayerOn(layerState, l)} onClick={() => toggleLayer(l.id, l.defaultOn)}>
            {l.label}
          </button>
        ))}
      </div>
      <select className="bg-black/40 border border-violet-500/40 rounded px-2 py-1 text-sm" value={colorMode}
        onChange={(e) => setColorMode(e.target.value)}>
        <option value="health">Color: health</option>
        <option value="complexity">Color: complexity</option>
        <option value="language">Color: language</option>
      </select>
      <div className="flex gap-1">
        <button className="chip" data-on={mode === 'orbit'} onClick={() => setMode('orbit')}>Orbit</button>
        <button className="chip" data-on={mode === 'walk'} onClick={() => setMode('walk')}>Walk</button>
      </div>
      <button className="chip" onClick={reset}>New repo</button>
    </div>
  )
}
