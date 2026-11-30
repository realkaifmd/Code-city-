import { Grid } from '@react-three/drei'
import { useCity } from '../../store/useCity'

export const meta = { id: 'ground', label: 'Grid', order: 0, defaultOn: true }

export default function Ground() {
  const size = useCity((s) => s.city.meta.size)
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.08, 0]} raycast={() => null}>
        <planeGeometry args={[size * 12, size * 12]} />
        <meshBasicMaterial color="#06021a" />
      </mesh>
      <Grid
        position={[0, -0.04, 0]}
        args={[10, 10]}
        infiniteGrid
        cellSize={4}
        cellThickness={0.5}
        cellColor="#3b1d8f"
        sectionSize={size / 6}
        sectionThickness={1}
        sectionColor="#0e7490"
        fadeDistance={size * 2.2}
        fadeStrength={1.4}
        raycast={() => null}
      />
    </group>
  )
}
