import { create } from 'zustand'
import { api } from '../api/client'

/** Global app state. `ext` + `setExt` let future features keep their own data without touching this file. */
export const useCity = create((set, get) => ({
  city: null,
  byPath: new Map(), // path -> index in city.files
  out: [], // index -> indices it depends on
  inn: [], // index -> indices that depend on it
  loading: false,
  error: null,
  request: null, // last analyze() params (useful for history / compare features)

  selected: null,
  hovered: null,
  search: '',
  flagFilter: null,
  colorMode: 'health', // health | complexity | language
  mode: 'orbit', // orbit | walk
  layers: {}, // layer id -> boolean (missing = layer default)
  ext: {},

  async analyze(params) {
    set({ loading: true, error: null })
    try {
      const city = await api.analyze(params)
      get().setCity(city)
      set({ request: params })
    } catch (e) {
      set({ error: e.message })
    } finally {
      set({ loading: false })
    }
  },
  setCity(city) {
    const byPath = new Map(city.files.map((f, i) => [f.path, i]))
    const out = city.files.map(() => [])
    const inn = city.files.map(() => [])
    city.edges.forEach(([a, b]) => { out[a].push(b); inn[b].push(a) })
    set({ city, byPath, out, inn, selected: null, hovered: null, search: '', flagFilter: null, mode: 'orbit' })
  },
  reset: () => set({ city: null, error: null }),
  select: (selected) => set({ selected }),
  hover: (hovered) => set({ hovered }),
  setSearch: (search) => set({ search }),
  setFlagFilter: (f) => set((s) => ({ flagFilter: s.flagFilter === f ? null : f })),
  setColorMode: (colorMode) => set({ colorMode }),
  setMode: (mode) => set({ mode }),
  toggleLayer: (id, defaultOn = true) => set((s) => ({ layers: { ...s.layers, [id]: !(s.layers[id] ?? defaultOn) } })),
  setExt: (key, value) => set((s) => ({ ext: { ...s.ext, [key]: value } })),
}))
