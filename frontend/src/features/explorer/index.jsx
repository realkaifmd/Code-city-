import { useMemo, useState } from 'react'
import { useCity } from '../../store/useCity'
import { flagMeta, topFlag } from '../../scene/colors'

function buildTree(files) {
  const root = { children: new Map() }
  files.forEach((f) => {
    let node = root
    f.path.split('/').forEach((part, i, arr) => {
      if (!node.children.has(part)) node.children.set(part, { name: part, children: new Map(), file: i === arr.length - 1 ? f : null })
      node = node.children.get(part)
    })
  })
  return root
}

const Dot = ({ f }) => {
  const flag = topFlag(f)
  return <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ background: flag ? flagMeta(flag).color : '#22d3ee' }} />
}

function FileRow({ f, label }) {
  const selected = useCity((s) => s.selected === f.path)
  const select = useCity((s) => s.select)
  return (
    <button onClick={() => select(f.path)} title={f.path}
      className={`flex items-center gap-2 w-full text-left px-2 py-0.5 text-sm rounded truncate ${selected ? 'bg-cyan-500/20 text-cyan-200' : 'hover:bg-white/5'}`}>
      <Dot f={f} /> <span className="truncate">{label ?? f.name}</span>
    </button>
  )
}

function Folder({ node, depth }) {
  const [open, setOpen] = useState(depth < 1)
  const kids = [...node.children.values()].sort((a, b) => (!!a.file - !!b.file) || a.name.localeCompare(b.name))
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="w-full text-left px-2 py-0.5 text-sm text-violet-300 hover:bg-white/5 rounded">
        {open ? '▾' : '▸'} {node.name}
      </button>
      {open && (
        <div className="ml-3 border-l border-violet-500/20 pl-1">
          {kids.map((k) => (k.file ? <FileRow key={k.name} f={k.file} /> : <Folder key={k.name} node={k} depth={depth + 1} />))}
        </div>
      )}
    </div>
  )
}

function Explorer() {
  const files = useCity((s) => s.city.files)
  const search = useCity((s) => s.search)
  const setSearch = useCity((s) => s.setSearch)
  const tree = useMemo(() => buildTree(files), [files])
  const q = search.trim().toLowerCase()
  const matches = useMemo(() => (q ? files.filter((f) => f.path.toLowerCase().includes(q)).slice(0, 200) : []), [files, q])
  const top = [...tree.children.values()].sort((a, b) => (!!a.file - !!b.file) || a.name.localeCompare(b.name))

  return (
    <div className="p-2">
      <input className="w-full bg-black/40 border border-violet-500/40 rounded px-3 py-1.5 text-sm outline-none focus:border-cyan-400 mb-2"
        placeholder="Search files…" value={search} onChange={(e) => setSearch(e.target.value)} />
      {q
        ? <>{matches.map((f) => <FileRow key={f.path} f={f} label={f.path} />)}
            {!matches.length && <p className="text-sm text-violet-400 px-2">No matching files.</p>}</>
        : top.map((k) => (k.file ? <FileRow key={k.name} f={k.file} /> : <Folder key={k.name} node={k} depth={0} />))}
    </div>
  )
}

export default { id: 'explorer', label: 'Explorer', order: 10, placement: 'sidebar', Panel: Explorer }
