import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls, PointerLockControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useCity } from '../store/useCity'

function Orbit() {
  const ref = useRef()
  const goal = useRef(null)
  const { camera } = useThree()
  const selected = useCity((s) => s.selected)

  useEffect(() => {
    const { byPath, city } = useCity.getState()
    const f = city.files[byPath.get(selected)]
    if (!f || !ref.current) return
    const target = new THREE.Vector3(f.x, f.h * 0.5, f.z)
    const dir = camera.position.clone().sub(ref.current.target).normalize()
    const dist = Math.max(35, f.h * 2.4)
    const pos = target.clone().addScaledVector(dir, dist)
    pos.y = Math.max(pos.y, target.y + dist * 0.4, 14)
    goal.current = { target, pos, t: 0 }
  }, [selected, camera])

  useFrame((_, dt) => {
    const g = goal.current
    if (!g) return
    g.t += dt
    ref.current.target.lerp(g.target, 0.12)
    camera.position.lerp(g.pos, 0.08)
    ref.current.update()
    if (g.t > 1.6) goal.current = null
  })

  return <OrbitControls ref={ref} makeDefault enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2.05} />
}

function Walk() {
  const { camera } = useThree()
  const keys = useRef({})

  useEffect(() => {
    camera.position.y = 3
    camera.rotation.x = 0
    const down = (e) => { keys.current[e.code] = true }
    const up = (e) => { keys.current[e.code] = false }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [camera])

  useFrame((_, dt) => {
    const k = keys.current
    const speed = (k.ShiftLeft ? 70 : 28) * dt
    const dir = new THREE.Vector3()
    camera.getWorldDirection(dir)
    dir.y = 0
    dir.normalize()
    const right = new THREE.Vector3().crossVectors(dir, camera.up)
    if (k.KeyW) camera.position.addScaledVector(dir, speed)
    if (k.KeyS) camera.position.addScaledVector(dir, -speed)
    if (k.KeyD) camera.position.addScaledVector(right, speed)
    if (k.KeyA) camera.position.addScaledVector(right, -speed)
    if (k.KeyE) camera.position.y += speed
    if (k.KeyQ) camera.position.y = Math.max(2, camera.position.y - speed)
  })

  return <PointerLockControls selector="#walk-lock" />
}

export default function CityControls() {
  const mode = useCity((s) => s.mode)
  return mode === 'walk' ? <Walk /> : <Orbit />
}
