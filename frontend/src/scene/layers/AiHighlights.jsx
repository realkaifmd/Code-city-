import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useCity } from '../../store/useCity'

export const meta = { id: 'ai', label: 'AI highlights', order: 60, defaultOn: true }

/** Pulsing ring + light beam above every building the AI assistant referred to. */
export default function AiHighlights() {
  const files = useCity((s) => s.city.files)
  const byPath = useCity((s) => s.byPath)
  const paths = useCity((s) => s.ext.aiFiles)
  const group = useRef()

  const items = useMemo(() => (paths ?? []).map((p) => files[byPath.get(p)]).filter(Boolean), [paths, files, byPath])

  useFrame(({ clock }) => {
    group.current?.children.forEach((g, i) => g.children[0].scale.setScalar(1 + 0.25 * Math.sin(clock.elapsedTime * 3 + i)))
  })

  return (
    <group ref={group}>
      {items.map((f) => (
        <group key={f.path} position={[f.x, f.h + 4, f.z]}>
          <mesh rotation-x={Math.PI / 2} raycast={() => null}>
            <torusGeometry args={[Math.max(f.w, f.d) * 0.7 + 1.5, 0.25, 8, 40]} />
            <meshBasicMaterial color="#67e8f9" toneMapped={false} />
          </mesh>
          <mesh position={[0, 30, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.25, 0.25, 60, 6]} />
            <meshBasicMaterial color="#67e8f9" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
