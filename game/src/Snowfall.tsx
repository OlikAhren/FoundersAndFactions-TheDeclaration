// Snow drifting down over the northern range: a few hundred points in one THREE.Points, confined to the
// band along NORTH_RIDGE, animated by a single useFrame. Placement is deterministic (mulberry32).
import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { toWorld, mulberry32, heightAt, MAP_W, MAP_D } from './terrain'
import { NORTH_RIDGE } from './Mountains'

const FLAKES = 520
const SPREAD = 40 // world units either side of the crest where the snow falls
const TOP = 34 // world units above the ground where a flake starts
const FALL = 3.2 // world units per second

export default function Snowfall() {
  const ref = useRef<THREE.Points>(null)
  const data = useMemo(() => {
    const r = mulberry32(2112)
    // The crest in world units; flakes scatter up to 60 world units either side of it.
    const crest = NORTH_RIDGE.map(([u, v]) => toWorld(u, v))
    const base = new Float32Array(FLAKES * 3) // x, ground y, z
    const phase = new Float32Array(FLAKES * 2) // fall offset, sway phase
    for (let i = 0; i < FLAKES; i++) {
      const s = r() * (crest.length - 1)
      const k = Math.min(crest.length - 2, Math.floor(s))
      const t = s - k
      const x = crest[k][0] + (crest[k + 1][0] - crest[k][0]) * t
      const z = crest[k][1] + (crest[k + 1][1] - crest[k][1]) * t + (r() - 0.5) * 2 * SPREAD
      base[i * 3] = x + (r() - 0.5) * 6
      base[i * 3 + 1] = 0
      base[i * 3 + 2] = z
      phase[i * 2] = r()
      phase[i * 2 + 1] = r() * Math.PI * 2
    }
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(FLAKES * 3)
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    // Ground under each flake, so the snow falls onto the hills rather than through them.
    const ground = new Float32Array(FLAKES)
    for (let i = 0; i < FLAKES; i++) {
      const [x, z] = [base[i * 3], base[i * 3 + 2]]
      ground[i] = heightAt(x / MAP_W + 0.5, z / MAP_D + 0.5)
    }
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 10, 0), 1e5)
    return { geo, pos, base, phase, ground }
  }, [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const { pos, base, phase, ground, geo } = data
    for (let i = 0; i < FLAKES; i++) {
      const f = (phase[i * 2] + (t * FALL) / TOP) % 1 // 0 at the top, 1 on the ground
      const sway = phase[i * 2 + 1]
      pos[i * 3] = base[i * 3] + f * TOP * 0.25 + Math.sin(t * 0.7 + sway) * 1.4
      pos[i * 3 + 1] = ground[i] + (1 - f) * TOP + 0.5
      pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.5 + sway) * 1.0
    }
    geo.attributes.position.needsUpdate = true
  })

  return (
    <points ref={ref} geometry={data.geo} frustumCulled={false} renderOrder={5}>
      <pointsMaterial color="#ffffff" size={2.2} sizeAttenuation transparent opacity={0.225} depthWrite={false} />
    </points>
  )
}
