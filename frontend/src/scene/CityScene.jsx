import { Canvas } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useCity } from '../store/useCity'
import { isLayerOn, layers } from '../registry'
import CityControls from './CityControls'

export default function CityScene() {
  const city = useCity((s) => s.city)
  const layerState = useCity((s) => s.layers)
  const select = useCity((s) => s.select)
  const size = city.meta.size

  return (
    <Canvas
      key={city.meta.key}
      dpr={[1, 1.75]}
      camera={{ position: [size * 0.55, size * 0.5, size * 0.75], fov: 55, near: 0.5, far: size * 12 }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      onPointerMissed={() => select(null)}
    >
      <color attach="background" args={['#05010f']} />
      {layers.filter((l) => isLayerOn(layerState, l)).map((l) => <l.Component key={l.id} />)}
      <CityControls />
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={0.55} intensity={0.9} radius={0.7} />
      </EffectComposer>
    </Canvas>
  )
}

