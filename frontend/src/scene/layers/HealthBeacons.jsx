import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useCity } from '../../store/useCity'
import { flagMeta, topFlag } from '../colors'

export const meta = { id: 'beacons', label: 'Health beacons', order: 40, defaultOn: true }

export default function HealthBeacons() {
  const files = useCity((s) => s.city.files)
  const flagFilter = useCity((s) => s.flagFilter)
  const mesh = useRef()

  const items = useMemo(
    () => files.filter((f) => f.flags.some((x) => flagMeta(x).beacon) && (!flagFilter || f.flags.includes(flagFilter))),
    [files, flagFilter],
  )

  useLayoutEffect(() => {
    if (!mesh.current) return
    items.forEach((f, i) => {
      const flag = f.flags.find((x) => flagMeta(x).beacon) ?? topFlag(f)
      mesh.current.setColorAt(i, new THREE.Color(flagMeta(flag).color).multiplyScalar(2))
    })
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
  }, [items])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    const m = mesh.current
    if (!m) return
    const t = clock.elapsedTime
    items.forEach((f, i) => {
      dummy.position.set(f.x, f.h + 3 + Math.sin(t * 2 + i) * 0.7, f.z)
      dummy.rotation.y = t + i
      dummy.scale.setScalar(1.4)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })

  if (!items.length) return null
  return (
    <instancedMesh key={items.length} ref={mesh} args={[undefined, undefined, items.length]} frustumCulled={false} raycast={() => null}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}
