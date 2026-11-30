import * as THREE from 'three'

export const FLAGS = {
  issue: { label: 'Known issue', color: '#ff3b3b', beacon: true },
  high_complexity: { label: 'High complexity', color: '#ff2d7a', beacon: true },
  coupled: { label: 'Tightly coupled', color: '#ff9f1c', beacon: true },
  duplicated: { label: 'Duplicated code', color: '#ffe14d', beacon: true },
  large_file: { label: 'Very large file', color: '#ff6b3d', beacon: true },
  untested: { label: 'No tests', color: '#b36bff', beacon: false },
  unused: { label: 'Unused file', color: '#6b7280', beacon: false },
}
export const flagMeta = (f) => FLAGS[f] ?? { label: f, color: '#ff3b3b', beacon: true }
const PRIORITY = Object.keys(FLAGS)

export const LANG_COLORS = {
  Python: '#3b82f6', JavaScript: '#facc15', TypeScript: '#38bdf8', Vue: '#34d399', Svelte: '#fb923c',
  Java: '#f87171', Kotlin: '#a78bfa', Go: '#22d3ee', Rust: '#fb7185', Ruby: '#ef4444', PHP: '#818cf8',
  C: '#94a3b8', 'C++': '#60a5fa', 'C#': '#4ade80', Swift: '#f97316',
}

const CYAN = new THREE.Color('#22d3ee')
const BLUE = new THREE.Color('#6366f1')
const HEAT = ['#3b82f6', '#8b5cf6', '#ec4899', '#ff3b3b'].map((c) => new THREE.Color(c))

export function topFlag(f) {
  return PRIORITY.find((p) => f.flags.includes(p)) ?? f.flags[0]
}

export function colorFor(f, mode) {
  if (mode === 'language') return new THREE.Color(LANG_COLORS[f.lang] ?? '#94a3b8')
  if (mode === 'complexity') {
    const t = Math.min(f.complexity / 80, 1) * (HEAT.length - 1)
    const i = Math.min(Math.floor(t), HEAT.length - 2)
    return HEAT[i].clone().lerp(HEAT[i + 1], t - i)
  }
  const flag = topFlag(f)
  if (flag) return new THREE.Color(flagMeta(flag).color)
  return CYAN.clone().lerp(BLUE, Math.min(f.complexity / 40, 1))
}
