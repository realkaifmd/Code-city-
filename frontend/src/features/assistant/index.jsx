import { useEffect, useRef, useState } from 'react'
import { api } from '../../api/client'
import { useCity } from '../../store/useCity'

const SUGGESTIONS = [
  'Give me an overview of this codebase architecture',
  'Which files are the riskiest and why?',
  'Where should a new contributor start reading?',
  'What are the most important dependencies?',
]

function Assistant() {
  const key = useCity((s) => s.city.meta.key)
  const selected = useCity((s) => s.selected)
  const files = useCity((s) => s.city.files)
  const byPath = useCity((s) => s.byPath)
  const select = useCity((s) => s.select)
  const setExt = useCity((s) => s.setExt)
  const chat = useCity((s) => s.ext[`chat:${key}`]) ?? []
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef()

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [chat.length, busy])

  const current = () => useCity.getState().ext[`chat:${key}`] ?? []

  const send = async (text) => {
    text = text.trim()
    if (!text || busy) return
    const history = current().filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }))
    setExt(`chat:${key}`, [...current(), { role: 'user', text }])
    setInput('')
    setBusy(true)
    try {
      const r = await api.post('/assistant/chat', { key, message: text, history, selected })
      setExt(`chat:${key}`, [...current(), { role: 'assistant', text: r.answer, files: r.files }])
      setExt('aiFiles', r.files)
    } catch (e) {
      setExt(`chat:${key}`, [...current(), { role: 'assistant', text: e.message, error: true }])
    } finally {
      setBusy(false)
    }
  }

  const show = (p) => { setExt('aiFiles', [p]); select(p) }

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 min-h-0 scroll p-3 space-y-3">
        {chat.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-violet-300">Ask anything about this repository. Files I mention light up in the city.</p>
            {selected && <button className="chip block text-left" onClick={() => send(`Explain ${selected} and how it fits into the codebase`)}>Explain the selected file</button>}
            {SUGGESTIONS.map((s) => <button key={s} className="chip block text-left" onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        {chat.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'text-right' : ''}>
            <div className={`inline-block max-w-full text-left text-sm rounded-lg px-3 py-2 whitespace-pre-wrap ${
              m.role === 'user' ? 'bg-violet-600/40' : m.error ? 'bg-rose-500/20 text-rose-200' : 'bg-black/40'}`}>
              {m.text}
            </div>
            {m.files?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {m.files.filter((p) => byPath.has(p)).map((p) => (
                  <button key={p} className="chip text-cyan-300" title={p} onClick={() => show(p)}>{files[byPath.get(p)].name}</button>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="text-sm text-violet-300 animate-pulse">Thinking…</div>}
        <div ref={end} />
      </div>
      <div className="p-2 border-t border-violet-500/30 flex gap-2">
        <input className="flex-1 bg-black/40 border border-violet-500/40 rounded px-3 py-1.5 text-sm outline-none focus:border-cyan-400"
          placeholder="Ask about this codebase…" value={input} disabled={busy}
          onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send(input)} />
        <button className="chip" disabled={busy || !input.trim()} onClick={() => send(input)}>Send</button>
      </div>
    </div>
  )
}

export default { id: 'assistant', label: 'Assistant', order: 25, placement: 'sidebar', Panel: Assistant }
