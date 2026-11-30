import { useMemo } from 'react'
import * as THREE from 'three'
import { Html } from '@react-three/drei'
import { useCity } from '../../store/useCity'

export const meta = { id: 'districts', label: 'Districts', order: 5, defaultOn: true }

export default function Districts() {
  const districts = useCity((s) => s.city.districts)

  const { planes, lines, labels } = useMemo(() => {
    const planes = districts.filter((d) => d.depth >= 1)
    const pos = [], col = []
    const a = new THREE.Color('#a855f7'), b = new THREE.Color('#22d3ee')
    planes.forEach((d) => {
      const y = 0.06 + d.depth * 0.02
      const c = a.clone().lerp(b, Math.min(d.depth / 5, 1))
      const x0 = d.x - d.w / 2, x1 = d.x + d.w / 2, z0 = d.z - d.d / 2, z1 = d.z + d.d / 2
      const pts = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]
      pts.forEach(([ax, az, bx, bz]) => {
        pos.push(ax, y, az, bx, y, bz)
        col.push(c.r, c.g, c.b, c.r, c.g, c.b)
      })
    })
    const lines = new THREE.BufferGeometry()
    lines.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    lines.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const labels = [...planes].filter((d) => d.depth <= 2).sort((p, q) => q.w * q.d - p.w * p.d).slice(0, 28)
    return { planes, lines, labels }
  }, [districts])

  return (
    <group>
      {planes.map((d) => (
        <mesh key={d.path} position={[d.x, 0.03 + d.depth * 0.02, d.z]} rotation-x={-Math.PI / 2} raycast={() => null}>
          <planeGeometry args={[d.w, d.d]} />
          <meshBasicMaterial color="#1a0b3d" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      ))}
      <lineSegments geometry={lines} raycast={() => null}>
        <lineBasicMaterial vertexColors transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
      {labels.map((d) => (
        <Html key={d.path} position={[d.x, 0.4, d.z - d.d / 2 + 1.5]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className="city-label" style={{ color: '#c4b5fd', fontWeight: 600 }}>{d.name}/</div>
        </Html>
      ))}
    </group>
  )
}
