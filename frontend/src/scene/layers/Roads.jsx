import { useMemo } from 'react'
import * as THREE from 'three'
import { useCity } from '../../store/useCity'

export const meta = { id: 'roads', label: 'Dependency roads', order: 20, defaultOn: true }

const SEG = 10
const ALL_LIMIT = 3000

function arcs(files, pairs, c1, c2) {
  const pos = [], col = []
  const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3()
  pairs.forEach(([i, j, k1 = c1, k2 = c2]) => {
    const f = files[i], g = files[j]
    a.set(f.x, f.h, f.z)
    b.set(g.x, g.h, g.z)
    mid.addVectors(a, b).multiplyScalar(0.5)
    mid.y = Math.max(a.y, b.y) + a.distanceTo(b) * 0.2 + 2
    const curve = new THREE.QuadraticBezierCurve3(a.clone(), mid.clone(), b.clone())
    let prev = curve.getPoint(0)
    for (let s = 1; s <= SEG; s++) {
      const p = curve.getPoint(s / SEG)
      const c = k1.clone().lerp(k2, s / SEG)
      const cp = k1.clone().lerp(k2, (s - 1) / SEG)
      pos.push(prev.x, prev.y, prev.z, p.x, p.y, p.z)
      col.push(cp.r, cp.g, cp.b, c.r, c.g, c.b)
      prev = p
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}

export default function Roads() {
  const city = useCity((s) => s.city)
  const selected = useCity((s) => s.selected)
  const byPath = useCity((s) => s.byPath)
  const out = useCity((s) => s.out)
  const inn = useCity((s) => s.inn)

  const all = useMemo(() => {
    if (city.edges.length > ALL_LIMIT) return null
    return arcs(city.files, city.edges, new THREE.Color('#4c1d95'), new THREE.Color('#0e7490'))
  }, [city])

  const focus = useMemo(() => {
    const sel = byPath.get(selected)
    if (sel == null) return null
    const cyan = new THREE.Color('#67e8f9'), white = new THREE.Color('#ffffff')
    const pink = new THREE.Color('#f472b6')
    const pairs = [
      ...out[sel].map((j) => [sel, j, cyan, white]),
      ...inn[sel].map((j) => [j, sel, pink, white]),
    ]
    return pairs.length ? arcs(city.files, pairs) : null
  }, [city, selected, byPath, out, inn])

  const mat = (opacity) => (
    <lineBasicMaterial vertexColors transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
  )
  return (
    <group>
      {all && <lineSegments geometry={all} raycast={() => null}>{mat(focus ? 0.12 : 0.35)}</lineSegments>}
      {focus && <lineSegments geometry={focus} raycast={() => null}>{mat(1)}</lineSegments>}
    </group>
  )
}
