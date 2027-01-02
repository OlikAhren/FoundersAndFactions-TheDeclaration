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
import { WATER_Y, inlandAt, isLandAnywhere, toSheet, toWorld } from './terrain'
import { shipSpots } from './Props'
import { useUiStore } from './uiStore'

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

/** The small fishing boats that work between the two lanes, and in the Gulf, each in her own colour. */
const FISHING_HULLS = ['#8a5a2b', '#4f5f72', '#9a2f2a', '#5c6b4a', '#6b4a2c', '#b08246', '#7a5f3c', '#3f4a5a', '#a8552f', '#8f6b3d', '#455a64', '#6d8b74', '#a34f3a', '#94743f', '#5a4a6a', '#2f6b5c']

/**
 * A fishing boat: a small open boat with one mast and a lug sail, half the size of the
 * ships in the lanes. She is built once and coloured per boat.
 */
function fishingBoatGeometry() {
  const hull: THREE.BufferGeometry[] = []
  const sails: THREE.BufferGeometry[] = []
  const trim: THREE.BufferGeometry[] = []
  hull.push(new THREE.BoxGeometry(4.6, 0.8, 1.7).translate(0, 0.5, 0))
  hull.push(new THREE.BoxGeometry(3.6, 0.5, 1.4).translate(0, 0.1, 0))
  trim.push(new THREE.BoxGeometry(4.2, 0.26, 1.85).translate(0, 0.95, 0))
  trim.push(new THREE.CylinderGeometry(0.09, 0.12, 5.4, 6).translate(0.3, 3.4, 0))
  trim.push(new THREE.CylinderGeometry(0.06, 0.07, 1.8, 5).rotateZ(Math.PI / 2).translate(2.4, 2.0, 0))
  // A lug sail, and a small spritsail forward.
  sails.push(new THREE.BoxGeometry(2.1, 2.2, 0.1).rotateZ(0.26).translate(-0.9, 3.4, 0))
  sails.push(new THREE.BoxGeometry(1.2, 1.3, 0.1).rotateZ(-0.22).translate(1.9, 2.5, 0))
  return {
    hull: mergeGeometries(hull)!,
    sails: mergeGeometries(sails)!,
    trim: mergeGeometries(trim)!,
  }
}

/**
 * Where the fishing boats lie: a scattered company in the Atlantic, well out to the right
 * and tucked in between the two shipping lanes so they cannot be mistaken for the lane
 * ships, and three in the Gulf, away to the south-west of the hurricane.
 */
function fishingSpots(lanes: LaneShip[]) {
  const rnd = mulberry32(404)
  // Every ship already on the water: the two lanes, the fleet of warships and merchants,
  // and the little ships working the Gulf.
  const taken: { x: number; z: number }[] = [
    ...lanes.map((s) => ({ x: s.x, z: s.z })),
    ...shipSpots().map((s) => ({ x: s.x, z: s.z })),
    ...([[0.112, 0.928], [0.130, 0.960], [0.205, 0.982], [0.148, 0.858]] as [number, number][]).map(
      ([u, v]) => { const [x, z] = toWorld(u, v); return { x, z } },
    ),
  ]
  /** True when the spot is dry land. East of the sheet it is all open sea. */
  const onLand = (x: number, z: number) => {
    const [u, v] = toSheet(x, z)
    if (u < 0 || u > 1 || v < 0 || v > 1) return false
    return inlandAt(u, v) >= 2
  }
  const freeOf = (x: number, z: number, list: { x: number; z: number }[], gap: number) =>
    !taken.some((s) => Math.hypot(s.x - x, s.z - z) < gap) &&
    !list.some((s) => Math.hypot(s.x - x, s.z - z) < gap)
  /** A clear berth near a given point, or nothing if there is none. */
  const freeNear = (tx: number, tz: number, list: { x: number; z: number }[], gap: number) => {
    for (let ring = 0; ring < 7; ring++) {
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2
        const r = ring * 11
        const x = tx + Math.cos(ang) * r
        const z = tz + Math.sin(ang) * r
        if (onLand(x, z)) continue
        if (!freeOf(x, z, list, gap)) continue
        return { x, z }
      }
    }
    return null
  }
  // --- The Atlantic company ---
  const atlantic: { x: number; z: number }[] = []
  for (let i = 0; i < 8; i++) {
    const x = 148 + i * 20 + (rnd() - 0.5) * 16
    // The two lanes' lines at this distance east.
    const zTop = -78 + (x - 87) * Math.tan((40 * Math.PI) / 180)
    const zBot = 316 + (x - 62) * Math.tan((20 * Math.PI) / 180)
    if (zBot - zTop < 70) continue
    let placed: { x: number; z: number } | null = null
    for (let tries = 0; tries < 300 && !placed; tries++) {
      // Well in from both lanes, so she cannot be taken for one of their ships.
      const z = (zTop + zBot) / 2 + (rnd() - 0.5) * 0.62 * (zBot - zTop)
      if (onLand(x, z)) continue
      if (!freeOf(x, z, atlantic, 30)) continue
      placed = { x, z }
    }
    if (placed) atlantic.push(placed)
  }
  // Two more in the Atlantic, below and to the right of the rest, out in the open water.
  for (const [ex, ez] of [[300, 332], [322, 358]] as [number, number][]) {
    if (onLand(ex, ez)) continue
    if (!freeOf(ex, ez, atlantic, 30)) continue
    atlantic.push({ x: ex, z: ez })
  }
  // The company gathers: the westernmost boat comes in to the middle of the group, and
  // the boat at the top of the middle of the group drops a little further down.
  if (atlantic.length > 3) {
    const mx = atlantic.reduce((sum, p) => sum + p.x, 0) / atlantic.length
    const mz = atlantic.reduce((sum, p) => sum + p.z, 0) / atlantic.length
    let wi = 0
    atlantic.forEach((p, i) => { if (p.x < atlantic[wi].x) wi = i })
    const west = atlantic.splice(wi, 1)[0]
    const berth = freeNear(mx - 4, mz + 8, atlantic, 30)
    atlantic.push(berth ?? west)
    // The highest boat of the middle of the group moves down a little.
    let ti = -1
    atlantic.forEach((p, i) => {
      if (Math.abs(p.x - mx) > 45) return
      if (ti < 0 || p.z < atlantic[ti].z) ti = i
    })
    if (ti >= 0) {
      const top = atlantic[ti]
      const down = freeNear(top.x, top.z + 34, atlantic.filter((_, j) => j !== ti), 28)
      if (down) atlantic[ti] = down
    }
  }
  // A bunch more about the company, so the water is thick with little boats.
  if (atlantic.length > 3) {
    const mx = atlantic.reduce((sum, p) => sum + p.x, 0) / atlantic.length
    const mz = atlantic.reduce((sum, p) => sum + p.z, 0) / atlantic.length
    for (let i = 0; i < 7; i++) {
      let placed: { x: number; z: number } | null = null
      for (let tries = 0; tries < 80 && !placed; tries++) {
        const x = mx - 70 + rnd() * 180
        const z = mz - 95 + rnd() * 200
        if (onLand(x, z)) continue
        if (!freeOf(x, z, atlantic, 26)) continue
        placed = { x, z }
      }
      if (placed) atlantic.push(placed)
    }
  }
  // The outlying group on the east side of the company comes in a little to the left, so
  // the whole fleet reads as one body of little boats.
  if (atlantic.length > 3) {
    const mx = atlantic.reduce((sum, p) => sum + p.x, 0) / atlantic.length
    atlantic.forEach((p, i) => {
      if (p.x < mx + 40) return
      const others = atlantic.filter((_, j) => j !== i)
      const spot = freeNear(p.x - 34, p.z, others, 26)
      if (spot) atlantic[i] = spot
    })
  }
  // The whole company moves further to the left, out of the far east of the Atlantic and
  // in among the open water nearer the coast. The boats keep their places relative to one
  // another, so the group stays a group.
  if (atlantic.length > 3) {
    const MOVE_WEST = 90
    atlantic.forEach((p) => {
      const nx = p.x - MOVE_WEST
      if (!onLand(nx, p.z)) { p.x = nx; return }
      // A boat that would run aground slips north or south instead of standing still.
      for (let d = 10; d <= 40; d += 10) {
        if (!onLand(nx, p.z - d)) { p.x = nx; p.z = p.z - d; return }
        if (!onLand(nx, p.z + d)) { p.x = nx; p.z = p.z + d; return }
      }
    })
  }
  // The company moves further north, up into the open water off the New England coast.
  if (atlantic.length > 3) {
    const MOVE_NORTH = 45
    atlantic.forEach((p) => {
      const nz = p.z - MOVE_NORTH
      if (!onLand(p.x, nz)) { p.z = nz; return }
      // A boat that would run aground slides east or west instead of standing still.
      for (let d = 10; d <= 40; d += 10) {
        if (!onLand(p.x + d, nz)) { p.z = nz; p.x = p.x + d; return }
        if (!onLand(p.x - d, nz)) { p.z = nz; p.x = p.x - d; return }
      }
    })
  }
  // Three of the company are taken out of the water, picked at random.
  for (let i = 0; i < 3 && atlantic.length > 6; i++) {
    const k = Math.floor(rnd() * atlantic.length)
    atlantic.splice(k, 1)
  }
  // --- The three in the Gulf, away to the south-west of the hurricane ---
  const gulf: { x: number; z: number }[] = []
  for (const [gu, gv] of [[-0.24, 0.918], [-0.39, 0.945], [-0.54, 0.968]] as [number, number][]) {
    let best: { x: number; z: number } | null = null
    for (let tries = 0; tries < 250 && !best; tries++) {
      const u = gu + (rnd() - 0.5) * 0.05
      const v = gv + (rnd() - 0.5) * 0.03
      const [x, z] = toWorld(u, v)
      // West of the sheet the land runs on past the sheet's edge, so the far-west test is used.
      if (isLandAnywhere(u, v)) continue
      if (!freeOf(x, z, gulf, 30)) continue
      best = { x, z }
    }
    if (best) gulf.push(best)
  }
  return [...atlantic, ...gulf].map((p) => ({ x: p.x, z: p.z, yaw: rnd() * Math.PI * 2, phase: rnd() * Math.PI * 2 }))
}

/** The fishing boats, each in her own colour, riding the swell between the lanes. */
function FishingBoats({ spots }: { spots: { x: number; z: number; yaw: number; phase: number }[] }) {
  const geo = useMemo(() => fishingBoatGeometry(), [])
  const mats = useMemo(
    () => FISHING_HULLS.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.88 })),
    [],
  )
  const sailMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#efe4c8', roughness: 0.95 }), [])
  const trimMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.9 }), [])
  const refs = useRef<(THREE.Group | null)[]>([])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    spots.forEach((s, i) => {
      const g = refs.current[i]
      if (!g) return
      g.position.set(s.x, WATER_Y + 0.2 + Math.sin(t * 0.8 + s.phase) * 0.14, s.z)
      g.rotation.set(Math.sin(t * 0.6 + s.phase) * 0.03, s.yaw, Math.sin(t * 0.7 + s.phase) * 0.03)
    })
  })

  return (
    <group>
      {spots.map((_s, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g }} scale={0.85}>
          <mesh geometry={geo.hull} material={mats[i % mats.length]} castShadow />
          <mesh geometry={geo.sails} material={sailMat} castShadow />
          <mesh geometry={geo.trim} material={trimMat} castShadow />
        </group>
      ))}
    </group>
  )
}

export default function ShippingLanes() {
  // Clicking any ship in either lane opens the story of the triangular trade.
  const openTriangularTrade = useUiStore((s) => s.openTriangularTrade)
  const ships = useMemo(() => buildLanes(), [])
  const fishing = useMemo(() => fishingSpots(ships), [ships])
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
      <FishingBoats spots={fishing} />
      {geos.map((g, v) =>
        [g.hull, g.sails, g.trim].map((geo, m) => (
          <instancedMesh
            key={v + '-' + m}
            args={[geo, mats[m], Math.max(1, byVariant[v].length)]}
            castShadow
            frustumCulled={false}
            ref={(mesh) => { refs.current[v][m] = mesh }}
            onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openTriangularTrade() }}
            onPointerOver={() => { document.body.style.cursor = 'pointer' }}
            onPointerOut={() => { document.body.style.cursor = '' }}
          />
        )),
      )}
    </group>
  )
}
