import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useCity } from '../../store/useCity'
import { colorFor } from '../colors'

export const meta = { id: 'buildings', label: 'Buildings', order: 10, defaultOn: true, toggleable: false }

const vertexShader = /* glsl */ `
  attribute float aState;
  varying vec3 vPos; varying vec3 vN; varying vec3 vCol; varying float vState;
  void main() {
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vPos = wp.xyz;
    vN = normalize(mat3(instanceMatrix) * normal);
    vCol = instanceColor;
    vState = aState;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`
const fragmentShader = /* glsl */ `
  uniform float uTime;
  varying vec3 vPos; varying vec3 vN; varying vec3 vCol; varying float vState;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    float side = 1.0 - step(0.5, abs(vN.y));
    float top = step(0.5, vN.y);
    vec2 uv = abs(vN.x) > 0.5 ? vPos.zy : vPos.xy;
    vec2 g = uv * vec2(0.9, 0.45);
    vec2 cell = floor(g);
    vec2 f = fract(g);
    float win = step(0.2, f.x) * step(f.x, 0.8) * step(0.25, f.y) * step(f.y, 0.75);
    float lit = step(0.42, hash(cell + floor(vPos.x * 0.05 + vPos.z * 0.05)));
    float flick = 0.85 + 0.15 * sin(uTime * 2.0 + hash(cell) * 20.0);
    vec3 col = vCol * 0.16;
    col += vCol * win * lit * 1.7 * flick * side;
    col += vCol * 0.22 * smoothstep(0.0, 40.0, vPos.y) * side;
    col += vCol * 0.7 * top;
    if (vState > 0.5 && vState < 1.5) col += vec3(0.25);
    else if (vState > 1.5 && vState < 2.5) col = col * 1.7 + vec3(0.35);
    else if (vState > 2.5 && vState < 3.5) col *= 0.2;
    else if (vState > 3.5) col = col * 1.25 + vec3(0.08);
    gl_FragColor = vec4(col, 1.0);
  }
`

export default function Buildings() {
  const city = useCity((s) => s.city)
  const byPath = useCity((s) => s.byPath)
  const out = useCity((s) => s.out)
  const inn = useCity((s) => s.inn)
  const selected = useCity((s) => s.selected)
  const hovered = useCity((s) => s.hovered)
  const search = useCity((s) => s.search)
  const flagFilter = useCity((s) => s.flagFilter)
  const colorMode = useCity((s) => s.colorMode)
  const select = useCity((s) => s.select)
  const hover = useCity((s) => s.hover)
  const files = city.files
  const mesh = useRef()

  const geometry = useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1)
    g.translate(0, 0.5, 0)
    g.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array(files.length), 1))
    return g
  }, [files.length])

  const material = useMemo(
    () => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uTime: { value: 0 } } }),
    [],
  )

  useLayoutEffect(() => {
    const m = mesh.current
    const dummy = new THREE.Object3D()
    files.forEach((f, i) => {
      dummy.position.set(f.x, 0, f.z)
      dummy.scale.set(f.w, f.h, f.d)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      m.setColorAt(i, colorFor(f, colorMode))
    })
    m.instanceMatrix.needsUpdate = true
    m.instanceColor.needsUpdate = true
  }, [files, colorMode])

  useEffect(() => {
    const attr = geometry.getAttribute('aState')
    const q = search.trim().toLowerCase()
    const sel = byPath.get(selected)
    const hov = byPath.get(hovered)
    const conn = new Set(sel != null ? [...out[sel], ...inn[sel]] : [])
    files.forEach((f, i) => {
      let s = 0
      if ((q && !f.path.toLowerCase().includes(q)) || (flagFilter && !f.flags.includes(flagFilter))) s = 3
      else if (conn.has(i)) s = 4
      if (i === sel) s = 2
      else if (i === hov) s = 1
      attr.array[i] = s
    })
    attr.needsUpdate = true
  }, [files, geometry, byPath, out, inn, selected, hovered, search, flagFilter])

  useFrame(({ clock }) => { material.uniforms.uTime.value = clock.elapsedTime })

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, files.length]}
      frustumCulled={false}
      onClick={(e) => { e.stopPropagation(); select(files[e.instanceId].path) }}
      onPointerMove={(e) => { e.stopPropagation(); hover(files[e.instanceId].path); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { hover(null); document.body.style.cursor = 'auto' }}
    />
  )
}
