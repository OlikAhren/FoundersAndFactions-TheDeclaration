// The shipping lanes: lines of small vessels streaming out into the Atlantic, the way
// ships crowd along a sea lane without ever making a neat line.
//
// One lane leaves the Bahamas and runs south-east; another leaves Rhode Island and runs
// south-east at a shallower angle. Both carry on east until they are out past the right
// edge of the map. The ships are decorative: they ride the swell and catch the light,
// and nothing clicks on them.
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { WATER_Y, inlandAt, toSheet } from './terrain'

/** How big a lane ship reads on the map. */
const SHIP_SCALE = 0.55

/** A tiny seeded random, so the lanes are the same every time the game loads. */
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * One lane of shipping: a run of small vessels along a line that leaves the given port
 * and heads out to the east and to the south. The ships are spaced out along the line and
 * nudged off it a little, so the lane reads as a lane without looking ruled.
 */
function laneShips(x0: number, z0: number, deg: number, seed: number, xEnd: number) {
  const rnd = mulberry32(seed)
  const a = (deg * Math.PI) / 180
  // East and south on the map: +x runs east, +z runs south.
  const dx = Math.cos(a)
  const dz = Math.sin(a)
  const ships: { x: number; z: number; yaw: number; phase: number }[] = []
  let t = 16
  while (t < 900) {
    const x = x0 + dx * t
    const z = z0 + dz * t
    if (x > xEnd) break
    // A little along the line and a little off it, so the lane is a loose line.
    const along = (rnd() - 0.5) * 8
    const across = (rnd() - 0.5) * 12
    const sx = x + dx * along - dz * across
    const sz = z + dz * along + dx * across
    // No ship stands on the land.
    const [u, v] = toSheet(sx, sz)
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1 && inlandAt(u, v) >= 2) {
      t += 22 + rnd() * 14
      continue
    }
    ships.push({
      x: sx,
      z: sz,
      // The ship points along the lane, with a little wander of her own.
      yaw: Math.atan2(-dz, dx) + (rnd() - 0.5) * 0.22,
      phase: rnd() * Math.PI * 2,
    })
    // Spaced out, so the lane is a loose line of ships rather than a crowd.
    t += 24 + rnd() * 16
  }
  return ships
}

/** The two lanes: the Bahamas, and the Rhode Island shore. */
function buildLanes() {
  const bahamas = laneShips(62, 316, 45, 7, 330)
  const rhodeIsland = laneShips(87, -78, 30, 21, 330)
  return [...bahamas, ...rhodeIsland]
}

/** The three pieces of a lane ship, merged so the whole lane is three instanced meshes. */
function shipGeometry() {
  const hull: THREE.BufferGeometry[] = []
  const sails: THREE.BufferGeometry[] = []
  const trim: THREE.BufferGeometry[] = []
  // The hull, bow to stern, facing +x.
  hull.push(new THREE.BoxGeometry(7.2, 1.2, 2.3).translate(0, 0.75, 0))
  hull.push(new THREE.BoxGeometry(5.6, 0.7, 2.0).translate(0, 0.15, 0))
  // The deck and the rails.
  trim.push(new THREE.BoxGeometry(6.4, 0.35, 2.45).translate(0, 1.42, 0))
  // Two masts and a bowsprit.
  trim.push(new THREE.CylinderGeometry(0.13, 0.18, 7.4, 6).translate(-1.3, 5.0, 0))
  trim.push(new THREE.CylinderGeometry(0.11, 0.15, 6.4, 6).translate(1.9, 4.5, 0))
  trim.push(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 5).rotateZ(Math.PI / 2).translate(4.0, 2.5, 0))
  // The sails: a square main and fore, and a jib on the bowsprit.
  sails.push(new THREE.BoxGeometry(3.4, 3.1, 0.14).translate(-1.3, 5.1, 0))
  sails.push(new THREE.BoxGeometry(2.5, 2.6, 0.14).translate(1.9, 4.7, 0))
  sails.push(new THREE.BoxGeometry(1.9, 2.0, 0.12).rotateZ(-0.22).translate(3.0, 3.4, 0))
  return {
    hull: mergeGeometries(hull)!,
    sails: mergeGeometries(sails)!,
    trim: mergeGeometries(trim)!,
  }
}

export default function ShippingLanes() {
  const ships = useMemo(() => buildLanes(), [])
  const geo = useMemo(() => shipGeometry(), [])
  const mats = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: '#5c3f26', roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: '#efe4c8', roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.9 }),
    ],
    [],
  )
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    ships.forEach((s, i) => {
      // Each ship rides the swell and rolls a little as she goes.
      const bob = Math.sin(t * 0.75 + s.phase) * 0.16
      const roll = Math.sin(t * 0.55 + s.phase) * 0.035
      dummy.position.set(s.x, WATER_Y + 0.35 + bob, s.z)
      dummy.rotation.set(roll, s.yaw, roll * 0.6)
      dummy.scale.setScalar(SHIP_SCALE)
      dummy.updateMatrix()
      for (const m of refs.current) if (m) m.setMatrixAt(i, dummy.matrix)
    })
    for (const m of refs.current) if (m) m.instanceMatrix.needsUpdate = true
  })

  const geometries = [geo.hull, geo.sails, geo.trim]
  return (
    <group>
      {geometries.map((g, i) => (
        <instancedMesh
          key={i}
          args={[g, mats[i], ships.length]}
          castShadow
          frustumCulled={false}
          ref={(m) => { refs.current[i] = m }}
        />
      ))}
    </group>
  )
}
