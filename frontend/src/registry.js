/**
 * Auto-registration. Drop a file into src/scene/layers/*.jsx (3D layer) or
 * src/features/<name>/index.jsx (UI panel) and it appears in the app: no existing file needs editing.
 *
 * Layer file:   export const meta = { id, label, order, defaultOn }; export default function Layer() {}
 * Feature file: export default { id, label, order, placement: 'sidebar' | 'bottom', activateOnSelect, Panel }
 */
const layerMods = import.meta.glob('./scene/layers/*.jsx', { eager: true })
const featureMods = import.meta.glob('./features/*/index.jsx', { eager: true })

export const layers = Object.entries(layerMods)
  .map(([path, m]) => ({
    id: m.meta?.id ?? path,
    label: m.meta?.label ?? m.meta?.id ?? path,
    order: m.meta?.order ?? 0,
    defaultOn: m.meta?.defaultOn ?? true,
    toggleable: m.meta?.toggleable ?? true,
    Component: m.default,
  }))
  .sort((a, b) => a.order - b.order)

export const features = Object.values(featureMods)
  .map((m) => m.default)
  .filter(Boolean)
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

export const isLayerOn = (layers_, l) => layers_[l.id] ?? l.defaultOn
