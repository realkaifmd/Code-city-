import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useCity } from '../../store/useCity'

export const meta = { id: 'streams', label: 'Data streams', order: 30, defaultOn: true }

const N = 260

export default function DataStreams() {
  const city = useCity((s) => s.city)
  const selected = useCity((s) => s.selected)
  const byPath = useCity((s) => s.byPath)
  const out = useCity((s) => s.out)
  const inn = useCity((s) => s.inn)
  const ref = useRef()

  const { geometry, curves } = useMemo(() => {
    const sel = byPath.get(selected)
    let edges = []
    if (sel != null) edges = [...out[sel].map((j) => [sel, j, 0]), ...inn[sel].map((j) => [j, sel, 1])]
    else {
      const step = Math.max(1, Math.floor(city.edges.length / 120))
      edges = city.edges.filter((_, i) => i % step === 0).map(([a, b]) => [a, b, 2])
    }
    if (!edges.length) return { geometry: null, curves: [] }
    const palette = [new THREE.Color('#67e8f9'), new THREE.Color('#f472b6'), new THREE.Color('#a78bfa')]
    const curves = Array.from({ length: N }, (_, k) => {
      const [i, j, kind] = edges[k % edges.length]
      const f = city.files[i], g = city.files[j]
      const a = new THREE.Vector3(f.x, f.h, f.z), b = new THREE.Vector3(g.x, g.h, g.z)
      const mid = a.clone().add(b).multiplyScalar(0.5)
      mid.y = Math.max(a.y, b.y) + a.distanceTo(b) * 0.2 + 2
      return { curve: new THREE.QuadraticBezierCurve3(a, mid, b), phase: Math.random(), speed: 0.12 + Math.random() * 0.25, color: palette[kind] }
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(curves.flatMap((c) => [c.color.r, c.color.g, c.color.b]), 3))
    return { geometry, curves }
  }, [city, selected, byPath, out, inn])

  const tmp = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }) => {
    if (!geometry) return
    const arr = geometry.attributes.position.array
    curves.forEach((c, i) => {
      c.curve.getPoint((c.phase + clock.elapsedTime * c.speed) % 1, tmp)
      arr[i * 3] = tmp.x; arr[i * 3 + 1] = tmp.y; arr[i * 3 + 2] = tmp.z
    })
    geometry.attributes.position.needsUpdate = true
  })

  if (!geometry) return null
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false} raycast={() => null}>
      <pointsMaterial size={1.1} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  )
}
