// Postal riders: stationary horsemen scattered inside colony borders. They do not
// move on their own. A future "send rider to colony X" order can be passed in via
// the optional `orders` prop (see RiderOrder); for now it is intentionally unused.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { COLONIES } from './mapGeometry'
import { heightAt, inlandAt, toSheet } from './terrain'
import { getLayout, housePosition } from './labelLayout'
import { useTravelStore } from './travelStore'
import { useGameStore } from './gameStore'
import { useUiStore } from './uiStore'
import { labelDrawRect } from './MapLabels'

/** Future hook: ride rider `riderIndex` to the capital of `toColony`. Not acted on yet. */
export interface RiderOrder { riderIndex: number; toColony: string }

/** Exact rider count per colony (owner-specified; 36 in all). */
export const RIDER_COUNTS: Record<string, number> = {
  'New Hampshire': 2, Massachusetts: 4, 'New York': 3, 'Rhode Island': 0, Connecticut: 3, Pennsylvania: 4,
  'New Jersey': 2, Maryland: 4, Delaware: 0, Virginia: 6, 'North Carolina': 4, 'South Carolina': 2, Georgia: 2,
}
export const RIDER_SCALE = 1.5 // doubled
/** The postal riders read a little smaller than the Committee's carriage. */
export const POSTAL_RIDER_SCALE = RIDER_SCALE * 0.9
/** The carriage body sits behind the horses, in the carriage's own local units. */
const BUGGY_OFFSET_X = -4.4

/**
 * A low-poly horse and rider built from primitives, then merged per material so the whole herd of
 * riders is a handful of InstancedMeshes (one per material) instead of ~15 meshes per rider.
 */
type Part = { geo: THREE.BufferGeometry; mat: number }
/** The postal riders' materials, exported so the travel scene can build a rider on the move. */
export const RIDER_MATS = [
  new THREE.MeshStandardMaterial({ color: '#6b4a2c', roughness: 0.85 }), // 0 horse
  new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.9 }), // 1 dark (legs, hat)
  new THREE.MeshStandardMaterial({ color: '#2f4858', roughness: 0.9 }), // 2 cloth
  new THREE.MeshStandardMaterial({ color: '#c8a27a', roughness: 0.9 }), // 3 skin
  new THREE.MeshStandardMaterial({ color: '#8a5a2b', roughness: 0.85 }), // 4 mailbag
]
/** The carriage has its own cream/tan set (both horses and the buggy); the postal riders keep the brown MATS above. */
/** The Committee's carriage and buggy materials, exported for the travel scene. */
export const CARRIAGE_MATS = [
  new THREE.MeshStandardMaterial({ color: '#e6d8b8', roughness: 0.85 }), // 0 cream horses
  new THREE.MeshStandardMaterial({ color: '#7a5f3c', roughness: 0.9 }), // 1 legs, wheels, canopy, harness
  new THREE.MeshStandardMaterial({ color: '#2f4858', roughness: 0.9 }), // 2 driver cloth
  new THREE.MeshStandardMaterial({ color: '#c8a27a', roughness: 0.9 }), // 3 skin
  new THREE.MeshStandardMaterial({ color: '#d9c49a', roughness: 0.85 }), // 4 tan buggy body
]
/** The horse-and-rider parts, merged per material. Exported so the travel scene can reuse them. */
export function makeHorseParts(carriage = false): THREE.BufferGeometry[] {
  const parts: Part[] = []
  const add = (geo: THREE.BufferGeometry, mat: number, pos: [number, number, number], rotZ = 0) => {
    if (rotZ) geo.rotateZ(rotZ)
    geo.translate(pos[0], pos[1], pos[2])
    parts.push({ geo, mat })
  }
  // The riders' mount; the carriage hitches two of these side by side (no rider on them).
  const horse = (zo: number) => {
    const at = (p: [number, number, number]): [number, number, number] => [p[0], p[1], p[2] + zo]
    add(new THREE.CapsuleGeometry(0.55, 1.7, 4, 10), 0, at([0, 1.5, 0]), Math.PI / 2)
    add(new THREE.CylinderGeometry(0.24, 0.38, 1.1, 8), 0, at([1.15, 2.0, 0]), -0.5)
    add(new THREE.BoxGeometry(0.85, 0.42, 0.36), 0, at([1.65, 2.35, 0]))
    for (const [x, z] of [[0.62, 0.34], [0.62, -0.34], [-0.62, 0.34], [-0.62, -0.34]] as [number, number][])
      add(new THREE.CylinderGeometry(0.13, 0.1, 1.35, 6), 1, at([x, 0.72, z]))
    if (carriage) return
    add(new THREE.CapsuleGeometry(0.28, 0.62, 3, 8), 2, [-0.05, 2.55, 0])
    add(new THREE.SphereGeometry(0.26, 10, 8), 3, [0.02, 3.15, 0])
    add(new THREE.CylinderGeometry(0.34, 0.36, 0.1, 10), 1, [0.02, 3.38, 0])
    add(new THREE.BoxGeometry(0.55, 0.45, 0.3), 4, [-0.5, 2.25, 0.42])
  }
  if (carriage) { horse(-0.95); horse(0.95) } else horse(0)
  if (carriage) {
    // The Committee of Five's carriage, hitched behind the horse (which faces +x): a box body, bench, canopy and four wheels.
    add(new THREE.BoxGeometry(3.0, 0.9, 1.7), 4, [-4.4, 1.5, 0])
    add(new THREE.BoxGeometry(0.9, 0.6, 1.5), 2, [-5.0, 2.2, 0])
    add(new THREE.SphereGeometry(0.3, 10, 8), 3, [-4.9, 3.0, 0]) // the driver's head, under the canopy
    add(new THREE.BoxGeometry(2.2, 0.12, 1.9), 1, [-4.6, 3.6, 0])
    for (const [x, z] of [[-3.4, 0.8], [-3.4, -0.8], [-5.4, 0.8], [-5.4, -0.8]] as [number, number][]) { const w = new THREE.CylinderGeometry(0.75, 0.75, 0.16, 12); w.rotateX(Math.PI / 2); add(w, 1, [x, 0.75, z * 1.15]) }
    // one trace per horse, joined by a cross-bar at the buggy's front
    add(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5), 1, [-1.2, 1.5, -0.95], Math.PI / 2)
    add(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5), 1, [-1.2, 1.5, 0.95], Math.PI / 2)
    { const bar = new THREE.CylinderGeometry(0.06, 0.06, 1.9, 5); bar.rotateX(Math.PI / 2); add(bar, 1, [-2.4, 1.5, 0]) }
    for (const [x, z] of [[-3.7, 0.8], [-3.7, -0.8], [-5.5, 0.8], [-5.5, -0.8]] as [number, number][]) add(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 4), 1, [x, 2.9, z * 1.0])
  }
  return RIDER_MATS.map((_, m) => {
    const g = mergeGeometries(parts.filter((p) => p.mat === m).map((p) => p.geo))!
    return g
  })
}

/** The largest number of riders on the map at once, so the instanced mesh keeps one length. */
const TOTAL_RIDERS = Object.values(RIDER_COUNTS).reduce((a, b) => a + b, 0)

/**
 * Where each colony's postal riders stand. Most stand in a row in front of the state house,
 * just above the colony's name; a few are moved by the owner. `dz` is how far south of the
 * house they stand, `gap` how close together, and `side` puts them beside the house instead
 * of in front of it.
 */
const RIDER_PLACE: Record<string, { gap?: number; dx?: number; dz?: number; side?: 'west'; at?: 'label' }> = {
  'New Hampshire': { dz: 0.4 }, // just in front of the state house
  Massachusetts: { gap: 3.2, dz: 1.6 }, // up a lot, closer together
  Connecticut: { at: 'label', dz: -2.2 }, // just over the top of the colony's name; the row centres on the house
  'New York': { at: 'label' }, // above the word NEW YORK, under the state house
  Maryland: { at: 'label', dz: -1.0 }, // above the word MARYLAND, under the state house
  'North Carolina': { at: 'label', dz: -1.0 }, // above the text, under the state house
  'South Carolina': { at: 'label', dz: -1.0 }, // above the text, under the state house
  'New Jersey': { dz: 0.2 }, // right at the bottom of the state house
  Pennsylvania: { dz: 0.2 }, // up a little bit closer
  Virginia: { dz: 0.4 }, // a tiny bit closer
  Georgia: { dz: 1.0 }, // up a tiny bit closer
  Delaware: { dz: 0.2 }, // right up against the state house
  'Rhode Island': { side: 'west' }, // on the left of the state house
}

/**
 * The postal riders of a colony, lined up side by side in front of the state house and facing
 * the player. The row slides south if the ground in front of the house is water.
 */
export function riderLine(colony: string, count: number): { x: number; z: number; yaw: number }[] {
  if (count <= 0) return []
  const layout = getLayout(() => 6)
  const house = layout.houses.find((h) => h.name === colony)
  const label = layout.labels.find((l) => l.name === colony)
  const place = RIDER_PLACE[colony] ?? {}
  const gap = place.gap ?? 4.4
  const spots: { x: number; z: number; yaw: number }[] = []
  // The horse faces +x, so turning it to the south is a quarter turn.
  const yaw = -Math.PI / 2

  if (place.side === 'west') {
    // A column of riders down the left-hand side of the house.
    const x = (house?.x ?? 0) - (house?.radius ?? 6) - 1.6
    let z = (house?.z ?? 0) - ((count - 1) * gap) / 2
    for (let i = 0; i < count; i++) {
      let zz = z + i * gap
      let guard = 0
      while (guard++ < 14 && inlandAt(...(toSheet(x, zz) as [number, number])) < 2) zz += 2.2
      spots.push({ x, z: zz, yaw })
    }
    return spots
  }

  const startX = (house?.x ?? 0) - ((count - 1) * gap) / 2 + (place.dx ?? 0)
  // In front of the house means south of it: that is the side the player looks at.
  let z = (house?.z ?? 0) + (house?.radius ?? 6) + (place.dz ?? 2.8)
  if (place.at === 'label' && label) {
    // The colony's name lies south of the house: the row stands just over the top of it,
    // but never inside the house itself.
    const rect = labelDrawRect(label)
    const houseFront = (house?.z ?? 0) + (house?.radius ?? 6) + 0.6
    z = Math.max(rect.z - rect.h / 2 - 2.4 + (place.dz ?? 0), houseFront)
  }
  // If the row would stand in the water, slide the whole row south until it is on land.
  for (let guard = 0; guard < 16; guard++) {
    let onLand = true
    for (let i = 0; i < count; i++) {
      const x = startX + i * gap
      if (inlandAt(...(toSheet(x, z) as [number, number])) < 2) { onLand = false; break }
    }
    if (onLand) break
    z += 2.2
  }
  for (let i = 0; i < count; i++) spots.push({ x: startX + i * gap, z, yaw })
  return spots
}

/** Whether a world point is dry land. */
export function isLandAtXZ(x: number, z: number): boolean {
  return inlandAt(...(toSheet(x, z) as [number, number])) >= 2
}

/** The state houses, as obstacles on the road. */
function houseObstacles(): { x: number; z: number; r: number }[] {
  return getLayout(() => 6).houses.map((h) => ({ x: h.x, z: h.z, r: h.radius }))
}

/**
 * The straight line from one point to another, broken by a detour wherever it would run
 * through a state house: the road goes round the building instead of over it.
 */
function withHouseDetour(from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number }[] {
  const dx = to.x - from.x, dz = to.z - from.z
  const len = Math.hypot(dx, dz)
  if (len < 1) return [from, to]
  const ux = dx / len, uz = dz / len
  const px = -uz, pz = ux // the perpendicular to the road
  const detours: { t: number; pts: { x: number; z: number }[] }[] = []
  for (const h of houseObstacles()) {
    const R = h.r + 3 // a little clear of the walls
    const rx = h.x - from.x, rz = h.z - from.z
    const t = rx * ux + rz * uz
    if (t <= 0 || t >= len) continue
    const cx = from.x + ux * t, cz = from.z + uz * t
    const ox = h.x - cx, oz = h.z - cz
    const d = Math.hypot(ox, oz)
    if (d >= R) continue
    // Round the far side of the building from the one the straight line passes.
    const side = ox * px + oz * pz >= 0 ? -1 : 1
    const half = Math.sqrt(Math.max(0, R * R - d * d))
    const out = R - d + 1
    detours.push({
      t,
      pts: [
        { x: cx - ux * half + px * out * side, z: cz - uz * half + pz * out * side },
        { x: cx + ux * half + px * out * side, z: cz + uz * half + pz * out * side },
      ],
    })
  }
  detours.sort((a, b) => a.t - b.t)
  const raw: { x: number; z: number }[] = [from]
  for (const d of detours) raw.push(...d.pts)
  raw.push(to)
  return raw
}

/**
 * A path across the map that keeps to dry land and steers around the state houses: the road
 * is broken to go round any building it would otherwise drive through, and every step of it
 * that would fall in the water is moved to the nearest shore.
 */
export function landPath(from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number }[] {
  const raw = withHouseDetour(from, to)
  const out: { x: number; z: number }[] = []
  for (let i = 0; i < raw.length - 1; i++) {
    const a = raw[i], b = raw[i + 1]
    const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 5))
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      out.push(nearestLand(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 30))
    }
  }
  out.push({ x: to.x, z: to.z })
  return out
}

/** The nearest dry ground to a point, searched in rings. */
function nearestLand(x: number, z: number, radius: number): { x: number; z: number } {
  if (isLandAtXZ(x, z)) return { x, z }
  for (let r = 3; r <= radius; r += 3) {
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2 + r
      const nx = x + Math.cos(ang) * r
      const nz = z + Math.sin(ang) * r
      if (isLandAtXZ(nx, nz)) return { x: nx, z: nz }
    }
  }
  return { x, z }
}

/** Place the single Committee-of-Five carriage next to Pennsylvania's state house (clear of its name). */
export function carriageSpot(): { x: number; z: number; yaw: number } {
  const layout = getLayout(() => 6)
  const h = layout.houses.find((q) => q.name === 'Pennsylvania')!
  return { x: h.x + h.radius + 9, z: h.z + 3, yaw: 0 }
}

/**
 * Where the Committee's buggy (the carriage body) actually stands: it is hitched behind the
 * pair, so it sits this far west of the carriage spot, which is where the camera looks.
 */
export function buggySpot(): { x: number; z: number } {
  const cs = carriageSpot()
  return { x: cs.x + BUGGY_OFFSET_X * RIDER_SCALE, z: cs.z }
}

/**
 * Where the carriage and pair stand when the Committee is in a given colony. Most stand just
 * east of the state house; a few are parked where the owner asked for them.
 */
export function carriageHome(colony: string): { x: number; z: number } {
  const h = housePosition(colony)
  const place = CARRIAGE_PLACE[colony]
  if (place === 'label') {
    // The buggy stands over the colony's name, so the horses stand just east of it.
    const layout = getLayout(() => 6)
    const label = layout.labels.find((l) => l.name === colony)
    if (label) {
      const rect = labelDrawRect(label)
      return { x: rect.x + 6.6, z: rect.z }
    }
  }
  if (place === 'north') {
    // Above the state house: the buggy is centred on the house's own line.
    return { x: h.x + 6.6, z: h.z - h.radius - 5 }
  }
  if (place === 'between') {
    // In the gap between the colony's name and its state house.
    const layout = getLayout(() => 6)
    const label = layout.labels.find((l) => l.name === colony)
    if (label) {
      const rect = labelDrawRect(label)
      return { x: rect.x + 6.6, z: (rect.z + h.z) / 2 }
    }
  }
  if (place === 'west') {
    // On the left-hand side of the state house: the buggy stands just west of it.
    return { x: h.x - h.radius + 3.6, z: h.z + 3 }
  }
  return { x: h.x + h.radius + 9, z: h.z + 3 }
}

/** Where the Committee's carriage parks in the colonies with a special spot. */
const CARRIAGE_PLACE: Record<string, 'label' | 'north' | 'west' | 'between'> = {
  'Rhode Island': 'label', // over the text "RHODE ISLAND"
  'New Jersey': 'between', // in the gap between the words NEW JERSEY and the state house
  Connecticut: 'label', // in front of the riders, on top of the text
  Massachusetts: 'west', // on the left-hand side of the state house
}




/** The matrix that puts the carriage and pair in a given colony. */
function carriageMatrixFor(colony: string): THREE.Matrix4 {
  const home = carriageHome(colony)
  const dummy = new THREE.Object3D()
  dummy.position.set(home.x, heightAt(...(toSheet(home.x, home.z) as [number, number])), home.z)
  dummy.rotation.set(0, 0, 0)
  dummy.scale.setScalar(RIDER_SCALE)
  dummy.updateMatrix()
  return dummy.matrix.clone()
}

export default function Riders({ orders: _orders }: { orders?: RiderOrder[] }) {
  // Clicking the Committee's carriage and buggy opens the Committee of Five's story, in
  // whichever colony the Committee is standing in.
  const openCommitteeOfFive = useUiStore((s) => s.openCommitteeOfFive)
  // The Committee's carriage stands in whichever colony the Committee is in, and hides while
  // it is on the road (the travel scene draws the moving copy).
  const carriageColony = useTravelStore((s) => s.carriageColony)
  const committeeColony = useGameStore((s) => s.currentColony)
  // The buggy follows the Committee itself, so a rider leaving for another colony never
  // leaves the carriage behind in Pennsylvania.
  const homeColony = committeeColony || carriageColony
  const carriageTravelling = useTravelStore((s) => s.moves.some((m) => m.kind === 'carriage'))
  const carriageMeshes = useRef<THREE.InstancedMesh[]>([])
  const riderRefs = useRef<Record<number, THREE.InstancedMesh | null>>({})
  const riderHitRefs = useRef<THREE.InstancedMesh | null>(null)
  useEffect(() => {
    // The carriage is drawn in five pieces, one per material: every piece has to move.
    const matrix = carriageMatrixFor(homeColony)
    for (const mesh of carriageMeshes.current) {
      if (!mesh) continue
      mesh.setMatrixAt(0, matrix)
      mesh.instanceMatrix.needsUpdate = true
    }
  }, [homeColony])
  // The postal riders on the map: the store's count for each colony, less any rider that is
  // still riding to that colony (the one on the road is the one that left).
  const colonyStats = useGameStore((s) => s.colonyStats)
  // The moves array is the stable reference; filtering it here keeps the selector from
  // returning a new array on every render (which would loop the store).
  const allMoves = useTravelStore((s) => s.moves)
  const riderMoves = useMemo(() => allMoves.filter((m) => m.kind === 'rider'), [allMoves])
  const visible = useMemo(() => {
    const out: Record<string, number> = {}
    for (const c of COLONIES) out[c.name] = colonyStats[c.name]?.riders ?? 0
    for (const m of riderMoves) out[m.toColony] = Math.max(0, (out[m.toColony] ?? 0) - 1)
    return out
  }, [colonyStats, riderMoves])

  // Clicking any of the postal riders standing in front of a state house opens the story of
  // Franklin's post.
  const openPostRiders = useUiStore((s) => s.openPostRiders)
  const { geos, cgeos, matrices, hitMatrices } = useMemo(() => {
    const dummy = new THREE.Object3D()
    const matrices: THREE.Matrix4[] = []
    const hitMatrices: THREE.Matrix4[] = []
    const cs = carriageSpot()
    dummy.position.set(cs.x, heightAt(...(toSheet(cs.x, cs.z) as [number, number])), cs.z); dummy.rotation.set(0, cs.yaw, 0); dummy.scale.setScalar(RIDER_SCALE * 1.0); dummy.updateMatrix() // the carriage and pair read 25% bigger
    for (const c of COLONIES) {
      for (const spot of riderLine(c.name, visible[c.name] ?? 0)) {
        const ground = heightAt(...(toSheet(spot.x, spot.z) as [number, number]))
        dummy.position.set(spot.x, ground, spot.z)
        dummy.rotation.set(0, spot.yaw, 0)
        dummy.scale.setScalar(POSTAL_RIDER_SCALE)
        dummy.updateMatrix()
        matrices.push(dummy.matrix.clone())
        // A clear target around the rider, so that a click beside him still finds him.
        dummy.position.set(spot.x, ground + 1.6, spot.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        hitMatrices.push(dummy.matrix.clone())
      }
    }
    // The unused instances are parked out of sight, so the mesh keeps one length.
    while (matrices.length < TOTAL_RIDERS) {
      dummy.position.set(0, -80, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0); dummy.updateMatrix()
      matrices.push(dummy.matrix.clone())
      hitMatrices.push(dummy.matrix.clone())
    }
    return { geos: makeHorseParts(), cgeos: makeHorseParts(true), matrices, hitMatrices }
  }, [visible])

  // The riders' line changes when a rider leaves or arrives.
  useEffect(() => {
    for (const m of Object.keys(riderRefs.current)) {
      const mesh = riderRefs.current[Number(m)]
      if (!mesh) continue
      matrices.forEach((mx, i) => mesh.setMatrixAt(i, mx))
      mesh.instanceMatrix.needsUpdate = true
    }
    const hit = riderHitRefs.current
    if (hit) {
      hitMatrices.forEach((mx, i) => hit.setMatrixAt(i, mx))
      hit.instanceMatrix.needsUpdate = true
    }
  }, [matrices, hitMatrices])

  return (
    <group>
      {geos.map((g, m) => (
        <instancedMesh
          key={m}
          args={[g, RIDER_MATS[m], TOTAL_RIDERS]}
          castShadow
          frustumCulled={false}
          onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openPostRiders() }}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
          ref={(mesh) => {
            if (!mesh) return
            riderRefs.current[m] = mesh
            matrices.forEach((mx, i) => mesh.setMatrixAt(i, mx))
            mesh.instanceMatrix.needsUpdate = true
          }}
        />
      ))}
      {/* An invisible target on each standing rider, so that a click beside him still opens
          his story. */}
      <instancedMesh
        args={[undefined, undefined, TOTAL_RIDERS]}
        frustumCulled={false}
        onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openPostRiders() }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
        ref={(mesh) => {
          if (!mesh) return
          riderHitRefs.current = mesh
          hitMatrices.forEach((mx, i) => mesh.setMatrixAt(i, mx))
          mesh.instanceMatrix.needsUpdate = true
        }}
      >
        <sphereGeometry args={[3.2, 8, 6]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </instancedMesh>
      {/* The one Committee of Five carriage */}
      {cgeos.map((g, m) => (
        <instancedMesh key={'c' + m} args={[g, CARRIAGE_MATS[m], 1]} castShadow frustumCulled={false}
          visible={!carriageTravelling}
          onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openCommitteeOfFive() }}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
          ref={(mesh) => {
            if (!mesh) return
            carriageMeshes.current[m] = mesh
            mesh.setMatrixAt(0, carriageMatrixFor(homeColony))
            mesh.instanceMatrix.needsUpdate = true
          }} />
      ))}
    </group>
  )
}
