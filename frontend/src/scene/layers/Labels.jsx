import { Html } from '@react-three/drei'
import { useCity } from '../../store/useCity'

export const meta = { id: 'labels', label: 'Labels', order: 50, defaultOn: true }

export default function Labels() {
  const files = useCity((s) => s.city.files)
  const byPath = useCity((s) => s.byPath)
  const selected = useCity((s) => s.selected)
  const hovered = useCity((s) => s.hovered)
  const shown = [...new Set([selected, hovered].filter(Boolean))]

  return shown.map((p) => {
    const f = files[byPath.get(p)]
    if (!f) return null
    return (
      <Html key={p} position={[f.x, f.h + 7, f.z]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className="city-label panel rounded px-2 py-0.5">{f.name}</div>
      </Html>
    )
  })
}
