import { useEffect, useState } from 'react'
import { useCity } from '../store/useCity'
import { features } from '../registry'

const side = features.filter((f) => (f.placement ?? 'sidebar') === 'sidebar')

export default function Sidebar() {
  const [active, setActive] = useState(side[0]?.id)
  const selected = useCity((s) => s.selected)

  useEffect(() => {
    if (!selected) return
    const f = side.find((x) => x.activateOnSelect)
    if (f) setActive(f.id)
  }, [selected])

  const Panel = side.find((f) => f.id === active)?.Panel
  return (
    <aside className="panel w-[380px] flex flex-col border-y-0 border-r-0 min-h-0">
      <div className="flex border-b border-violet-500/30">
        {side.map((f) => (
          <button key={f.id} onClick={() => setActive(f.id)}
            className={`flex-1 py-2 text-sm ${active === f.id ? 'text-cyan-300 border-b-2 border-cyan-400' : 'text-violet-300'}`}>
            {f.label}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0 scroll">{Panel && <Panel />}</div>
    </aside>
  )
}
