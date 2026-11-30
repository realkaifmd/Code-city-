import { useEffect, useMemo, useState } from 'react'
import { api } from '../../api/client'
import { useCity } from '../../store/useCity'

const SAMPLES = 12

const sample = (list, n) =>
  list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))])

/** Swap the displayed snapshot while keeping selection, search, filter and camera mode. */
function applyFrame(frame) {
  const s = useCity.getState()
  const keep = { search: s.search, flagFilter: s.flagFilter, mode: s.mode }
  const selected = frame.files.some((f) => f.path === s.selected && f.present) ? s.selected : null
  s.setCity(frame)
  useCity.setState({ ...keep, selected })
}

function History() {
  const meta = useCity((s) => s.city.meta)
  const [frames, setFrames] = useState([])
  const [commits, setCommits] = useState({})
  const [idx, setIdx] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const req = useCity.getState().request
      const url = req?.url ?? `https://github.com/${meta.owner}/${meta.repo}`
      const all = (await api.commits(url, meta.ref, 100, req?.token)).reverse() // oldest first
      const picked = sample(all, SAMPLES)
      const res = await api.post('/history/frames', { url, branch: meta.ref, token: req?.token, shas: picked.map((c) => c.sha) })
      setCommits(Object.fromEntries(picked.map((c) => [c.sha, c])))
      setFrames(res)
      setIdx(res.length - 1)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (frames[idx]) applyFrame(frames[idx]) }, [idx, frames])

  useEffect(() => {
    if (!playing || !frames.length) return
    const t = setInterval(() => setIdx((i) => (i + 1) % frames.length), 1300)
    return () => clearInterval(t)
  }, [playing, frames.length])

  const frame = frames[idx]
  const commit = frame && commits[frame.sha]
  const delta = useMemo(() => {
    if (!frame || idx === 0) return null
    const prev = frames[idx - 1]
    let added = 0, removed = 0, changed = 0
    frame.files.forEach((f, i) => {
      const p = prev.files[i]
      if (f.present && !p.present) added++
      else if (!f.present && p.present) removed++
      else if (f.present && (f.loc !== p.loc || f.complexity !== p.complexity)) changed++
    })
    return { added, removed, changed }
  }, [frame, frames, idx])

  if (!frames.length) {
    return (
      <div className="flex items-center gap-3 px-4 py-2 text-sm">
        <span className="text-cyan-300 font-semibold">Git time machine</span>
        <span className="text-violet-300 flex-1">Replay how this codebase grew across its last commits.</span>
        {error && <span className="text-rose-400">{error}</span>}
        <button className="chip" disabled={loading} onClick={load}>{loading ? 'Loading history…' : 'Load history'}</button>
      </div>
    )
  }

  return (
    <div className="px-4 py-2 space-y-1.5 text-sm">
      <div className="flex items-center gap-3">
        <button className="chip" data-on={playing} onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
        <input type="range" min={0} max={frames.length - 1} value={idx} className="flex-1 accent-cyan-400"
          onChange={(e) => { setPlaying(false); setIdx(+e.target.value) }} />
        <span className="text-violet-300 tabular-nums">{idx + 1}/{frames.length}</span>
      </div>
      <div className="flex items-center gap-4 text-xs text-violet-200">
        <span className="text-cyan-300 font-mono">{frame.sha.slice(0, 7)}</span>
        <span className="truncate flex-1">{commit?.message}</span>
        <span>{commit?.author}</span>
        <span>{commit?.date && new Date(commit.date).toLocaleDateString()}</span>
        <span>{frame.stats.files} files · {frame.stats.loc.toLocaleString()} lines · health {frame.stats.health}</span>
        {delta && (
          <span>
            <span className="text-emerald-300">+{delta.added}</span>{' '}
            <span className="text-rose-400">−{delta.removed}</span>{' '}
            <span className="text-amber-300">~{delta.changed}</span>
          </span>
        )}
      </div>
    </div>
  )
}

export default { id: 'history', label: 'History', order: 40, placement: 'bottom', Panel: History }
