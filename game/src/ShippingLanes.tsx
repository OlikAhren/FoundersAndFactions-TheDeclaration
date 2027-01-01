// The shipping lanes: lines of small vessels streaming out into the Atlantic, the way
// ships crowd along a sea lane without ever making a neat line.
//
// One lane leaves the Bahamas and runs south-east; another leaves Rhode Island and runs
// south-east at a steeper angle. Both carry on east until they are out past the right
// edge of the map. The ships are decorative: they ride the swell and catch the light,
// and nothing clicks on them.
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { WATER_Y, inlandAt, toSheet } from './terrain'

/** How big a lane ship reads on the map. */
const SHIP_SCALE = 0.78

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

/** A ship in a lane: where she lies, which way she points, and which kind of ship she is. */
type LaneShip = { x: number; z: number; yaw: number; phase: number; variant: number }

/**
 * One lane of shipping: a run of small vessels along a line that leaves the given port
 * and heads out to the east and to the south. The ships are spaced out along the line and
 * nudged off it a little, so the lane reads as a lane without looking ruled.
 */
function laneShips(x0: number, z0: number, deg: number, seed: number, xEnd: number): LaneShip[] {
  const rnd = mulberry32(seed)
  const a = (deg * Math.PI) / 180
  // East and south on the map: +x runs east, +z runs south.
  const dx = Math.cos(a)
  const dz = Math.sin(a)
  const ships: LaneShip[] = []
  let t = 16
  while (t < 900) {
    const x = x0 + dx * t
    const z = z0 + dz * t
    if (x > xEnd) break
    // A little along the line and a little off it, so the lane is a loose line.
    const along = (rnd() - 0.5) * 12
    const across = (rnd() - 0.5) * 12
    const sx = x + dx * along - dz * across
    const sz = z + dz * along + dx * across
    // No ship stands on the land.
    const [u, v] = toSheet(sx, sz)
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1 && inlandAt(u, v) >= 2) {
      t += 30 + rnd() * 22
      continue
    }
    ships.push({
      x: sx,
      z: sz,
      // The ship points along the lane, with a little wander of her own.
      yaw: Math.atan2(-dz, dx) + (rnd() - 0.5) * 0.22,
      phase: rnd() * Math.PI * 2,
      // A different kind of ship in each berth, so the lane is not one model repeated.
      variant: Math.floor(rnd() * 3),
    })
    // Spaced out, and never at an even distance, so the lane looks scattered.
    t += 34 + rnd() * 30
  }
  return ships
}

/** The two lanes: the Bahamas, and the Rhode Island shore. */
function buildLanes() {
  const bahamas = laneShips(62, 316, 20, 7, 330)
  const rhodeIsland = laneShips(87, -78, 40, 21, 330)
  return [...bahamas, ...rhodeIsland]
}

/**
 * Three kinds of ship for the lane, so the vessels are not all the same shape: a square
 * rigger, a brig with fore-and-aft sails, and a single-masted schooner. Each is built in
 * three pieces, merged so that one kind of ship is three instanced meshes.
 */
function shipGeometry(variant: number) {
  const hull: THREE.BufferGeometry[] = []
  const sails: THREE.BufferGeometry[] = []
  const trim: THREE.BufferGeometry[] = []
  if (variant === 0) {
    // The square rigger: two masts and a spread of square canvas.
    hull.push(new THREE.BoxGeometry(7.2, 1.2, 2.3).translate(0, 0.75, 0))
    hull.push(new THREE.BoxGeometry(5.6, 0.7, 2.0).translate(0, 0.15, 0))
    trim.push(new THREE.BoxGeometry(6.4, 0.35, 2.45).translate(0, 1.42, 0))
    trim.push(new THREE.CylinderGeometry(0.13, 0.18, 7.4, 6).translate(-1.3, 5.0, 0))
    trim.push(new THREE.CylinderGeometry(0.11, 0.15, 6.4, 6).translate(1.9, 4.5, 0))
    trim.push(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 5).rotateZ(Math.PI / 2).translate(4.0, 2.5, 0))
    sails.push(new THREE.BoxGeometry(3.4, 3.1, 0.14).translate(-1.3, 5.1, 0))
    sails.push(new THREE.BoxGeometry(2.5, 2.6, 0.14).translate(1.9, 4.7, 0))
    sails.push(new THREE.BoxGeometry(1.9, 2.0, 0.12).rotateZ(-0.22).translate(3.0, 3.4, 0))
  } else if (variant === 1) {
    // The brig: a longer hull, two masts, and fore-and-aft canvas.
    hull.push(new THREE.BoxGeometry(8.4, 1.3, 2.6).translate(0, 0.8, 0))
    hull.push(new THREE.BoxGeometry(6.8, 0.7, 2.2).translate(0, 0.15, 0))
    trim.push(new THREE.BoxGeometry(7.6, 0.35, 2.75).translate(0, 1.5, 0))
    trim.push(new THREE.CylinderGeometry(0.12, 0.17, 8.2, 6).translate(-1.8, 5.4, 0))
    trim.push(new THREE.CylinderGeometry(0.11, 0.15, 7.0, 6).translate(2.3, 5.0, 0))
    trim.push(new THREE.CylinderGeometry(0.07, 0.09, 3.0, 5).rotateZ(Math.PI / 2).translate(4.8, 2.8, 0))
    // The sails hang fore and aft, so they read as triangles on the mast.
    sails.push(new THREE.BoxGeometry(3.0, 3.4, 0.12).rotateZ(0.30).translate(-2.9, 5.3, 0))
    sails.push(new THREE.BoxGeometry(2.4, 2.8, 0.12).rotateZ(0.30).translate(1.2, 4.8, 0))
    sails.push(new THREE.BoxGeometry(1.7, 2.2, 0.12).rotateZ(-0.26).translate(3.9, 3.6, 0))
  } else {
    // The schooner: one tall mast, a gaff sail and a small spritsail.
    hull.push(new THREE.BoxGeometry(6.4, 1.1, 2.1).translate(0, 0.7, 0))
    hull.push(new THREE.BoxGeometry(5.0, 0.6, 1.8).translate(0, 0.15, 0))
    trim.push(new THREE.BoxGeometry(5.8, 0.32, 2.25).translate(0, 1.32, 0))
    trim.push(new THREE.CylinderGeometry(0.12, 0.17, 9.0, 6).translate(0.4, 5.6, 0))
    trim.push(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 5).rotateZ(Math.PI / 2).translate(3.4, 3.0, 0))
    // A small cabin at the stern, and the gaff along the mast.
    trim.push(new THREE.BoxGeometry(1.4, 0.9, 1.6).translate(-2.4, 1.9, 0))
    trim.push(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 5).rotateZ(0.9).translate(-0.6, 6.4, 0))
    sails.push(new THREE.BoxGeometry(2.6, 3.6, 0.12).rotateZ(0.34).translate(-1.6, 5.4, 0))
    sails.push(new THREE.BoxGeometry(1.6, 2.0, 0.12).rotateZ(-0.24).translate(2.6, 3.6, 0))
  }
  return {
    hull: mergeGeometries(hull)!,
    sails: mergeGeometries(sails)!,
    trim: mergeGeometries(trim)!,
  }
}

const VARIANTS = 3

export default function ShippingLanes() {
  const ships = useMemo(() => buildLanes(), [])
  // The ships are sorted into their kinds, so each kind gets its own instanced meshes.
  const byVariant = useMemo(() => {
    const out: LaneShip[][] = Array.from({ length: VARIANTS }, () => [])
    for (const s of ships) out[s.variant].push(s)
    return out
  }, [ships])
  const geos = useMemo(() => Array.from({ length: VARIANTS }, (_, i) => shipGeometry(i)), [])
  const mats = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: '#5c3f26', roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: '#efe4c8', roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.9 }),
    ],
    [],
  )
  const refs = useRef<(THREE.InstancedMesh | null)[][]>(Array.from({ length: VARIANTS }, () => []))
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    byVariant.forEach((list, v) => {
      const meshes = refs.current[v]
      list.forEach((s, i) => {
        // Each ship rides the swell and rolls a little as she goes.
        const bob = Math.sin(t * 0.75 + s.phase) * 0.16
        const roll = Math.sin(t * 0.55 + s.phase) * 0.035
        dummy.position.set(s.x, WATER_Y + 0.35 + bob, s.z)
        dummy.rotation.set(roll, s.yaw, roll * 0.6)
        dummy.scale.setScalar(SHIP_SCALE)
        dummy.updateMatrix()
        for (const m of meshes) if (m) m.setMatrixAt(i, dummy.matrix)
      })
      if (list.length === 0) {
        // No ship of this kind in the lane: the empty instance is parked out of sight.
        dummy.position.set(0, -80, 0)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar(0)
        dummy.updateMatrix()
        for (const m of meshes) if (m) m.setMatrixAt(0, dummy.matrix)
      }
      for (const m of meshes) if (m) m.instanceMatrix.needsUpdate = true
    })
  })

  return (
    <group>
      {geos.map((g, v) =>
        [g.hull, g.sails, g.trim].map((geo, m) => (
          <instancedMesh
            key={v + '-' + m}
            args={[geo, mats[m], Math.max(1, byVariant[v].length)]}
            castShadow
            frustumCulled={false}
            ref={(mesh) => { refs.current[v][m] = mesh }}
          />
        )),
      )}
    </group>
  )
}
