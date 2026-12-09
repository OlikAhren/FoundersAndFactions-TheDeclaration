// Postal riders: stationary horsemen scattered inside colony borders. They do not
// move on their own. A future "send rider to colony X" order can be passed in via
// the optional `orders` prop (see RiderOrder); for now it is intentionally unused.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { COLONIES } from './mapGeometry'
import { heightAt, inlandAt, toWorld, toSheet, colonyIndexAt, mulberry32, MAP_W, MAP_D } from './terrain'
import { getLayout, housePosition } from './labelLayout'
import { useTravelStore } from './travelStore'
import { labelDrawRect } from './MapLabels'

/** Future hook: ride rider `riderIndex` to the capital of `toColony`. Not acted on yet. */
export interface RiderOrder { riderIndex: number; toColony: string }

/** Exact rider count per colony (owner-specified; 36 in all). */
export const RIDER_COUNTS: Record<string, number> = {
  'New Hampshire': 2, Massachusetts: 4, 'New York': 3, 'Rhode Island': 0, Connecticut: 3, Pennsylvania: 4,
  'New Jersey': 2, Maryland: 4, Delaware: 0, Virginia: 6, 'North Carolina': 4, 'South Carolina': 2, Georgia: 2,
}
export const RIDER_SCALE = 1.5 // doubled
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

/**
 * Choose exactly `want` points inside a colony: on land, the colony label grid says "this colony" at the
 * point and on a ring around it (so no border line is underfoot), clear of the colony's own label rectangle and
 * state house (and every other house/label, which the shared layout also knows). Candidates are sampled
 * deterministically; each rider takes the best-spread candidate, relaxing spacing and margins only if
 * the colony is too cramped to satisfy them at full strength.
 */
function pickPoints(name: string, want: number, rand: () => number): [number, number][] {
  if (want <= 0) return []
  const ci = COLONIES.findIndex((c) => c.name === name)
  const ring = COLONIES[ci].polygons.reduce((a, b) => (b.length > a.length ? b : a))
  const us = ring.map((p) => p[0]), vs = ring.map((p) => p[1])
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs)
  const layout = getLayout(() => 6)
  const out: [number, number][] = []
  const pts: { u: number; v: number; x: number; z: number }[] = []
  for (let k = 0; k < 40000; k++) {
    const u = u0 + rand() * (u1 - u0), v = v0 + rand() * (v1 - v0)
    if (colonyIndexAt(u, v) !== ci) continue
    const [x, z] = toWorld(u, v)
    pts.push({ u, v, x, z })
  }
  // Bias toward the colony's state house: nearer candidates come first (a little jitter keeps them spread out).
  const hs = layout.houses.find((h) => h.name === name)
  if (hs) {
    const key = new Map(pts.map((p) => [p, Math.hypot(p.x - hs.x, p.z - hs.z) + rand() * 22]))
    pts.sort((a, b) => key.get(a)! - key.get(b)!)
  }
  const inside = (x: number, z: number, m: number) => {
    for (let a = 0; a < 8; a++) {
      const [u, v] = toSheet(x + Math.cos(a * Math.PI / 4) * m, z + Math.sin(a * Math.PI / 4) * m)
      if (colonyIndexAt(u, v) !== ci) return false
    }
    return true
  }
  const cs = carriageSpot()
  const clearOfProps = (x: number, z: number, pad: number) => {
    if (Math.hypot(x - cs.x + 3, z - cs.z) < 12) return false
    for (const l of layout.labels) {
      // Rhode Island's name is drawn taller than the flat layout rectangle.
      const r = labelDrawRect(l)
      if (Math.abs(x - r.x) < r.w / 2 + pad && Math.abs(z - r.z) < r.h / 2 + pad) return false
    }
    for (const h of layout.houses) if (Math.hypot(x - h.x, z - h.z) < h.radius + pad + 1) return false
    return true
  }
  // strongest constraints first, then relaxed in steps
  const levels = [{ m: 6, pad: 5, gap: 16, inl: 5 }, { m: 5, pad: 4, gap: 12, inl: 4 }, { m: 4, pad: 3.5, gap: 9, inl: 3 }, { m: 3.2, pad: 3, gap: 6, inl: 2 }, { m: 2.5, pad: 2.5, gap: 4.5, inl: 1 }]
  for (const lv of levels) {
    for (const p of pts) {
      if (out.length >= want) break
      if (inlandAt(p.u, p.v) < lv.inl || !inside(p.x, p.z, lv.m) || !clearOfProps(p.x, p.z, lv.pad)) continue
      if (out.some(([pu, pv]) => { const [px, pz] = toWorld(pu, pv); return Math.hypot(px - p.x, pz - p.z) < lv.gap })) continue
      out.push([p.u, p.v])
    }
    if (out.length >= want) break
  }
  return out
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

/** Where the carriage and pair stand when the Committee is in a given colony. */
export function carriageHome(colony: string): { x: number; z: number } {
  const h = housePosition(colony)
  return { x: h.x + h.radius + 9, z: h.z + 3 }
}

/**
 * Massachusetts: the rider that stands behind the British redcoat rank is moved next to the
 * other Massachusetts rider at the bottom left of the colony. The rank stands at u 0.6945-0.7125,
 * v 0.3705, so the rider behind it is the one nearest (0.7035, 0.3625); the rider at the bottom
 * left is the remaining one with the smallest u and the largest v.
 */
function fixMassachusettsRiders(spots: [number, number][]): [number, number][] {
  if (spots.length < 2) return spots
  const ci = COLONIES.findIndex((c) => c.name === 'Massachusetts')
  const dist2 = (a: [number, number], b: [number, number]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
  const behind: [number, number] = [0.7035, 0.3625]
  let idxBehind = 0
  spots.forEach((s, i) => { if (dist2(s, behind) < dist2(spots[idxBehind], behind)) idxBehind = i })
  let idxCorner = -1
  spots.forEach((s, i) => {
    if (i === idxBehind) return
    const score = s[0] - s[1] // small u and large v: the bottom-left of the colony
    const best = idxCorner < 0 ? Infinity : spots[idxCorner][0] - spots[idxCorner][1]
    if (idxCorner < 0 || score < best) idxCorner = i
  })
  if (idxCorner < 0) return spots
  const anchor = spots[idxCorner]
  // A spot right beside the bottom-left rider: inside the colony, on dry land, clear of every
  // label and house. The colony is narrow, so the ring of candidates is searched in order.
  const layout = getLayout(() => 6)
  const clearOfLabelsAndHouses = (u: number, v: number) => {
    const [wx, wz] = toWorld(u, v)
    for (const l of layout.labels) {
      const r = labelDrawRect(l)
      if (Math.abs(wx - r.x) < r.w / 2 + 3 && Math.abs(wz - r.z) < r.h / 2 + 3) return false
    }
    for (const h of layout.houses) {
      if (Math.hypot(wx - h.x, wz - h.z) < h.radius + 3) return false
    }
    return true
  }
  let moved: [number, number] | null = null
  for (const r of [7, 9, 11, 13]) {
    for (let k = 0; k < 16 && !moved; k++) {
      const a = (k / 16) * Math.PI * 2
      const u = anchor[0] + (Math.cos(a) * r) / MAP_W
      const v = anchor[1] + (Math.sin(a) * r) / MAP_D
      if (colonyIndexAt(u, v) !== ci) continue
      if (inlandAt(u, v) < 3) continue
      if (!clearOfLabelsAndHouses(u, v)) continue
      moved = [u, v]
    }
    if (moved) break
  }
  if (!moved) return spots
  const out = spots.slice()
  out[idxBehind] = moved
  return out
}

/**
 * Owner-requested moves for individual postal riders. Each entry names the colony, an anchor
 * point (world x,z) that identifies the rider by where it stands now, and the spot it moves to.
 * The anchors are the riders' current positions, so each entry still picks the same rider even
 * if the placement algorithm is retuned later.
 */
const RIDER_MOVES: { colony: string; from: [number, number]; to: [number, number] }[] = [
  { colony: 'Massachusetts', from: [80.6, -100.1], to: [73.5, -88] }, // behind the MA banner -> in front of the state house
  { colony: 'Massachusetts', from: [46.2, -85.2], to: [57, -95] }, // behind the CT banner -> above the MA name, west of the redcoats
  { colony: 'Massachusetts', from: [52.7, -83.2], to: [54.5, -84.5] }, // behind the CT banner -> under the MA name
  { colony: 'Massachusetts', from: [53.2, -85.2], to: [59, -84.5] }, // behind the CT banner -> under the MA name
  { colony: 'Connecticut', from: [53.1, -74.1], to: [72, -78] }, // under the CT banner -> right of the CT state house
  { colony: 'New York', from: [17.8, -79.0], to: [24, -66] }, // under the NY banner -> below the NY name, a little right
  { colony: 'New Jersey', from: [46.4, -15.1], to: [41.5, -18.5] }, // behind the DE banner -> up and left of it
  { colony: 'Maryland', from: [-8.4, 6.1], to: [14, 14.5] }, // in front of the MD banner -> below the MD name, down and right
  { colony: 'Virginia', from: [-26.9, 21.8], to: [0, 56] }, // behind the VA banner -> below the VA name, east of the tobacco
  { colony: 'North Carolina', from: [2.2, 83.8], to: [-2, 110] }, // in front of the NC banner -> below the NC name, between the crops
  { colony: 'South Carolina', from: [-26.7, 138.2], to: [-18.6, 155] }, // under the SC banner -> below the SC name, above the rice
  { colony: 'Georgia', from: [-78.0, 168.9], to: [-42, 170] }, // both GA riders -> right of the GA house, above the GA name
  { colony: 'Georgia', from: [-48.0, 170.7], to: [-36, 170] },
  { colony: 'New Hampshire', from: [54.5, -144.1], to: [54.5, -107.5] }, // behind the NH state house -> in front of it, below the NH name
]

/** Apply the owner's rider moves to one colony's spots. */
function applyRiderMoves(spots: [number, number][], colony: string): [number, number][] {
  const moves = RIDER_MOVES.filter((m) => m.colony === colony)
  if (!moves.length || !spots.length) return spots
  const out = spots.slice()
  const used = new Set<number>()
  for (const m of moves) {
    let best = -1
    let bestD = Infinity
    spots.forEach((s, i) => {
      if (used.has(i)) return
      const [x, z] = toWorld(s[0], s[1])
      const d = Math.hypot(x - m.from[0], z - m.from[1])
      if (d < bestD) { bestD = d; best = i }
    })
    if (best < 0) continue
    used.add(best)
    const [u, v] = toSheet(m.to[0], m.to[1])
    out[best] = [u, v]
  }
  return out
}

export default function Riders({ orders: _orders }: { orders?: RiderOrder[] }) {
  // The Committee's carriage stands in whichever colony it is in, and hides while it is on
  // the road (the travel scene draws the moving copy).
  const carriageColony = useTravelStore((s) => s.carriageColony)
  const carriageTravelling = useTravelStore((s) => s.moves.some((m) => m.kind === 'carriage'))
  const carriageMesh = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const mesh = carriageMesh.current
    if (!mesh) return
    const home = carriageHome(carriageColony)
    const dummy = new THREE.Object3D()
    dummy.position.set(home.x, heightAt(...(toSheet(home.x, home.z) as [number, number])), home.z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.setScalar(RIDER_SCALE)
    dummy.updateMatrix()
    mesh.setMatrixAt(0, dummy.matrix)
    mesh.instanceMatrix.needsUpdate = true
  }, [carriageColony])
  const { geos, cgeos, matrices, carriageM } = useMemo(() => {
    const rand = mulberry32(7761)
    const dummy = new THREE.Object3D()
    const matrices: THREE.Matrix4[] = []
    const cs = carriageSpot()
    dummy.position.set(cs.x, heightAt(...(toSheet(cs.x, cs.z) as [number, number])), cs.z); dummy.rotation.set(0, cs.yaw, 0); dummy.scale.setScalar(RIDER_SCALE * 1.0); dummy.updateMatrix() // the carriage and pair read 25% bigger
    const carriageM = dummy.matrix.clone()
    for (const c of COLONIES) {
      let spots = pickPoints(c.name, RIDER_COUNTS[c.name] ?? 0, rand)
      if (c.name === 'Massachusetts') {
        spots = fixMassachusettsRiders(spots)
      }
      spots = applyRiderMoves(spots, c.name)
      for (const [u, v] of spots) {
        const [wx, wz] = toWorld(u, v)
        dummy.position.set(wx, heightAt(u, v), wz)
        dummy.rotation.set(0, rand() * Math.PI * 2, 0)
        dummy.scale.setScalar(RIDER_SCALE)
        dummy.updateMatrix()
        matrices.push(dummy.matrix.clone())
      }
    }
    if (matrices.length !== 36) console.warn('rider count', matrices.length)
    return { geos: makeHorseParts(), cgeos: makeHorseParts(true), matrices, carriageM }
  }, [])

  return (
    <group>
      {geos.map((g, m) => (
        <instancedMesh
          key={m}
          args={[g, RIDER_MATS[m], matrices.length]}
          castShadow
          frustumCulled={false}
          ref={(mesh) => {
            if (!mesh) return
            matrices.forEach((mx, i) => mesh.setMatrixAt(i, mx))
            mesh.instanceMatrix.needsUpdate = true
          }}
        />
      ))}
      {/* The one Committee of Five carriage */}
      {cgeos.map((g, m) => (
        <instancedMesh key={'c' + m} args={[g, CARRIAGE_MATS[m], 1]} castShadow frustumCulled={false}
          visible={!carriageTravelling}
          ref={(mesh) => {
            if (!mesh) return
            carriageMesh.current = mesh
            mesh.setMatrixAt(0, carriageM)
            mesh.instanceMatrix.needsUpdate = true
          }} />
      ))}
    </group>
  )
}
