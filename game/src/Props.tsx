// Frontier props and shipping: Native Americans and buffalo on the western frontier (east of the
// range, in New York / Pennsylvania / Virginia) and British naval + merchant ships off the Atlantic
// coast. Low-poly primitives, merged per material and instanced, so each group is a few draw calls.
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { COLONIES } from './mapGeometry'
import { toWorld, toSheet, heightAtXZ, isLandAt, isLandAnywhere, inlandAt, offshoreAt, colonyIndexAt, mulberry32, WATER_Y, inExtraLake, gulfCoastDist } from './terrain'
import { britRibbon, inBritRibbon } from './britRibbon'
import { useUiStore } from './uiStore'
import { territoryWords, clearOfTerritory } from './territory'

type Part = { geo: THREE.BufferGeometry; mat: number }
function mergePerMaterial(parts: Part[], nMats: number): THREE.BufferGeometry[] {
  return Array.from({ length: nMats }, (_, m) => {
    const g = parts.filter((p) => p.mat === m).map((p) => p.geo)
    return g.length ? mergeGeometries(g)! : new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Array(9).fill(0), 3))
  })
}
const mk = (parts: Part[]) => (geo: THREE.BufferGeometry, mat: number, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], scl: [number, number, number] = [1, 1, 1]) => {
  geo.scale(...scl)
  geo.rotateX(rot[0]); geo.rotateY(rot[1]); geo.rotateZ(rot[2])
  geo.translate(...pos)
  parts.push({ geo, mat })
}
const std = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness, flatShading: true })

// ---------- Native Americans ----------
export const NAT_MATS = [std('#8a5a3a'), std('#6b4a2c'), std('#3a2a1c'), std('#a8412f'), std('#d8cfae')] // skin, buckskin, hair, accent, feather/spear
export function nativeGeo() {
  const parts: Part[] = []; const add = mk(parts)
  add(new THREE.CylinderGeometry(0.18, 0.15, 1.0, 6), 1, [-0.14, 0.5, 0]); add(new THREE.CylinderGeometry(0.18, 0.15, 1.0, 6), 1, [0.14, 0.5, 0])
  add(new THREE.CylinderGeometry(0.32, 0.26, 0.9, 7), 0, [0, 1.4, 0])
  add(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 7), 3, [0, 1.15, 0])
  add(new THREE.SphereGeometry(0.24, 8, 6), 0, [0, 2.1, 0])
  add(new THREE.SphereGeometry(0.25, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), 2, [0, 2.15, 0])
  add(new THREE.BoxGeometry(0.06, 0.5, 0.2), 4, [0, 2.5, -0.1], [-0.3, 0, 0])
  add(new THREE.CylinderGeometry(0.03, 0.03, 3.2, 4), 4, [0.5, 1.7, 0.1], [0.15, 0, 0])
  add(new THREE.ConeGeometry(0.08, 0.3, 4), 4, [0.5, 3.4, 0.55], [0.15, 0, 0])
  return mergePerMaterial(parts, NAT_MATS.length)
}
// ---------- Buffalo ----------
const BUF_MATS = [std('#4a3424'), std('#2f2218'), std('#d8cfae')]
function buffaloGeo() {
  const parts: Part[] = []; const add = mk(parts)
  add(new THREE.BoxGeometry(2.6, 1.3, 1.3), 0, [0, 1.35, 0])
  add(new THREE.SphereGeometry(0.95, 8, 6), 1, [0.5, 1.9, 0], [0, 0, 0], [1, 0.85, 0.95])
  add(new THREE.BoxGeometry(0.95, 0.85, 0.9), 1, [1.65, 1.15, 0])
  add(new THREE.ConeGeometry(0.1, 0.45, 5), 2, [1.7, 1.72, 0.4], [0.6, 0, 0.3]); add(new THREE.ConeGeometry(0.1, 0.45, 5), 2, [1.7, 1.72, -0.4], [-0.6, 0, 0.3])
  for (const [x, z] of [[0.9, 0.4], [0.9, -0.4], [-0.9, 0.4], [-0.9, -0.4]] as [number, number][]) add(new THREE.CylinderGeometry(0.16, 0.13, 0.9, 5), 1, [x, 0.45, z])
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 4), 1, [-1.4, 1.1, 0])
  return mergePerMaterial(parts, BUF_MATS.length)
}
// ---------- Colonists ----------
// Settlers in plain homespun, walking about the Gulf-coast settlements.
const COLONIST_MATS = [std('#6d5a3a'), std('#c8a27a'), std('#3f3a2c'), std('#8a4b38')]
function colonistGeo() {
  const parts: Part[] = []; const add = mk(parts)
  add(new THREE.CylinderGeometry(0.2, 0.16, 1.1, 6), 0, [-0.14, 0.55, 0])
  add(new THREE.CylinderGeometry(0.2, 0.16, 1.1, 6), 0, [0.14, 0.55, 0])
  add(new THREE.CylinderGeometry(0.34, 0.28, 1.0, 8), 1, [0, 1.6, 0])   // coat
  add(new THREE.SphereGeometry(0.24, 8, 6), 1, [0, 2.3, 0])            // head
  add(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 8), 2, [0, 2.48, 0])   // hat brim
  add(new THREE.CylinderGeometry(0.2, 0.22, 0.3, 8), 2, [0, 2.62, 0])
  add(new THREE.BoxGeometry(0.5, 0.35, 0.3), 3, [0, 1.5, 0.2])          // bundle in the arms
  return mergePerMaterial(parts, COLONIST_MATS.length)
}

/**
 * Colonists walking about: five on the Gulf coast below the "French and Spanish Settlements"
 * lettering, and six at the northern French settlement among its log cabins.
 */
function colonistSpots(): [number, number, number][] {
  const rand = mulberry32(1777)
  const out: [number, number, number][] = []
  const places: [number, number][] = [
    // Gulf coast settlement, strung along the "French and Spanish Settlements" lettering.
    [0.070, 0.820], [0.110, 0.828], [0.150, 0.824], [0.190, 0.830], [0.230, 0.824],
    [0.090, 0.808], [0.130, 0.810], [0.170, 0.808], [0.210, 0.812], [0.245, 0.810],
    [0.075, 0.833], [0.115, 0.834], [0.155, 0.832], [0.195, 0.834], [0.235, 0.832],
    // Northern French settlement, among the cabins and the lettering.
    [0.255, 0.235], [0.295, 0.230], [0.320, 0.235], [0.360, 0.240], [0.285, 0.270], [0.330, 0.270],
    [0.225, 0.235], [0.240, 0.250], [0.262, 0.240], [0.278, 0.252], [0.312, 0.240], [0.350, 0.238],
    [0.375, 0.245], [0.232, 0.270], [0.345, 0.275], [0.385, 0.265], [0.215, 0.255], [0.400, 0.240],
  ]
  for (const [u, v] of places) {
    if (!isLandAt(u, v) || inlandAt(u, v) < 6) continue
    const [x, z] = toWorld(u, v)
    out.push([x, rand() * Math.PI * 2, z])
  }
  return out
}

/**
 * Settlers about the four new cabins in the British territory: two by the cabins south-east
 * of the northern base, and two by the cabins north-east of the lighthouse.
 */
function outpostSettlerSpots(): [number, number, number][] {
  const rand = mulberry32(5150)
  const out: [number, number, number][] = []
  const cabins: [number, number][] = [
    [0.8545, 0.2510], [0.8945, 0.2290],   // along the coast, between the French flag and the wood
    [0.7685, 0.3015], [0.7835, 0.2905],   // north-east of the lighthouse
  ]
  // Where each settler stands relative to his cabin.
  const offsets: [number, number][] = [
    [0.008, -0.009], [-0.009, -0.008], [0.010, 0.008], [-0.011, 0.009],
  ]
  for (const [cu, cv] of cabins) {
    const [cx, cz] = toWorld(cu, cv)
    let placed = 0
    for (const [du, dv] of offsets) {
      if (placed >= 2) break
      const u = cu + du, v = cv + dv
      if (!isLandAt(u, v)) continue
      if (inlandAt(u, v) < 3) continue
      const [x, z] = toWorld(u, v)
      const d = Math.hypot(x - cx, z - cz)
      if (d < 4 || d > 12) continue // beside the cabin, not on it
      out.push([x, rand() * Math.PI * 2, z])
      placed++
    }
  }
  return out
}

/**
 * Settlers in the far south-west, at the log cabins along the Gulf coast: the fishing
 * settlement to the right of the "SPANISH TERRITORY" words, and the row of cabins further
 * west, at the bottom-left corner of the map.
 *
 * These places are west of the sheet, where the land mask has no data, so the land test is
 * the Gulf coast ring (isLandAnywhere) and the depth test is the distance to that coast.
 */
function westSettlerSpots(): [number, number, number][] {
  const rand = mulberry32(9042)
  const out: [number, number, number][] = []
  // The cabins these settlers belong to: the fishing settlement by the hurricane, then the
  // cabins running west along the coast past the Spanish fort.
  const cabins: [number, number][] = [
    [-0.060, 0.846], [-0.083, 0.831], [-0.106, 0.858], [-0.129, 0.836], [-0.151, 0.850], [-0.174, 0.828],
    [-0.330, 0.855], [-0.351, 0.845], [-0.370, 0.855], [-0.390, 0.845], [-0.405, 0.865],
    [-0.425, 0.855], [-0.445, 0.865], [-0.470, 0.855], [-0.490, 0.865], [-0.510, 0.855],
  ]
  // Where each settler stands relative to his cabin: mostly inland (north of the shore).
  const offsets: [number, number][] = [
    [0.007, -0.011], [0.011, -0.005], [-0.007, -0.011], [-0.011, -0.005],
    [0.009, -0.015], [-0.009, -0.015], [0.013, -0.009], [-0.013, -0.009],
    [0.005, -0.019], [-0.005, -0.019], [0.015, -0.013], [-0.015, -0.013],
    [0.009, -0.023], [-0.009, -0.023], [0.017, -0.011], [-0.017, -0.011],
  ]
  // The "SPANISH TERRITORY" lettering (u -0.205, v 0.852) and the flag beside it.
  const [labelX, labelZ] = toWorld(-0.205, 0.852)
  const [flagX, flagZ] = toWorld(-0.270, 0.800)
  // The far bottom-left row of cabins (the last nine) now carries half as many settlers as
  // it used to: only every other cabin gets a man, so the corner reads as half-empty.
  const WEST_ROW_START = 6
  cabins.forEach(([cu, cv], ci) => {
    if (ci >= WEST_ROW_START && (ci - WEST_ROW_START) % 2 === 1) return
    const [cx, cz] = toWorld(cu, cv)
    let placed = 0
    for (const [du, dv] of offsets) {
      if (placed >= 1) break // one settler per cabin: the Spanish settlements are thinned out
      const u = cu + du, v = cv + dv
      if (!isLandAnywhere(u, v)) continue
      if (gulfCoastDist(u, v) < 11) continue // too close to the surf
      const [x, z] = toWorld(u, v)
      const d = Math.hypot(x - cx, z - cz)
      if (d < 6 || d > 12) continue // beside the cabin, not on it
      if (Math.abs(x - labelX) < 18 && Math.abs(z - labelZ) < 9) continue // the lettering
      if (Math.hypot(x - flagX, z - flagZ) < 10) continue // the Spanish flag
      if (out.some(([px, , pz]) => Math.hypot(px - x, pz - z) < 7)) continue
      out.push([x, rand() * Math.PI * 2, z])
      placed++
    }
  })
  return out
}

// ---------- Alligators ----------
// A few alligators in the Florida swamps: a long body, a blunt head, a tapering tail and four legs.
const GATOR_MATS = [std('#3f4a2c'), std('#2c3420'), std('#59613c')]
function gatorGeo() {
  const parts: Part[] = []; const add = mk(parts)
  add(new THREE.BoxGeometry(4.4, 0.7, 1.1), 0, [0, 0.55, 0])            // body
  add(new THREE.BoxGeometry(1.3, 0.5, 0.8), 0, [2.6, 0.62, 0])          // head
  add(new THREE.ConeGeometry(0.55, 3.2, 6), 1, [-3.2, 0.45, 0], [0, 0, Math.PI / 2]) // tail
  for (const [x, z] of [[1.5, 0.55], [1.5, -0.55], [-1.3, 0.55], [-1.3, -0.55]] as [number, number][])
    add(new THREE.BoxGeometry(0.8, 0.35, 0.3), 2, [x, 0.2, z])          // legs
  add(new THREE.BoxGeometry(0.9, 0.12, 0.5), 1, [2.9, 0.85, 0])          // brow ridge
  return mergePerMaterial(parts, GATOR_MATS.length)
}

/** Alligators in the Florida wetlands: on land, near the shore, never inside a colony. */
function gatorSpots() {
  const rand = mulberry32(2307)
  const out: [number, number, number][] = []
  // Three in the French Territory (the Gulf coast west of the colonies), the rest in Florida.
  const want = 10
  for (let k = 0; k < 40000 && out.length < want; k++) {
    const french = out.length < 3
    const u = french ? 0.17 + rand() * 0.11 : 0.42 + rand() * 0.16
    const v = french ? 0.800 + rand() * 0.040 : 0.845 + rand() * 0.085
    if (!isLandAt(u, v)) continue
    if (inExtraLake(u, v)) continue
    const inland = inlandAt(u, v)
    if (inland < 1.5 || inland > 12) continue
    if (colonyIndexAt(u, v) >= 0) continue
    const [x, z] = toWorld(u, v)
    if (out.some(([px, , pz]) => Math.hypot(px - x, pz - z) < 14)) continue
    out.push([x, rand() * Math.PI * 2, z])
  }
  return out
}

// ---------- The western country: longhorn cattle and a teepee camp ----------
// A longhorn: a lean body, a low head and wide, curved horns.
export const LONGHORN_MATS = [std('#7a4a32'), std('#d9c9a8'), std('#3a2a22')]
export function longhornGeo() {
  const parts: Part[] = []; const add = mk(parts)
  add(new THREE.BoxGeometry(3.2, 1.1, 1.3), 0, [0, 1.15, 0])            // body
  add(new THREE.BoxGeometry(0.9, 0.8, 0.8), 0, [1.9, 1.0, 0])          // head
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.35, 0.35, 1.1), 1, [2.0, 1.45, s * 0.55]) // horn
    add(new THREE.BoxGeometry(0.25, 0.25, 0.9), 1, [1.9, 1.45, s * 0.95])
    for (const x of [-1.1, 1.1]) add(new THREE.BoxGeometry(0.28, 0.9, 0.28), 2, [x, 0.45, s * 0.45]) // legs
  }
  return mergePerMaterial(parts, LONGHORN_MATS.length)
}

// ---------- Ships ----------
const SHIP_MATS = [std('#2b2e3a'), std('#6b4a2c'), std('#e9e0c4', 0.95), std('#9a2f2a'), std('#3a2a1c'), std('#c9b27a')]
// Pirate ships: tar-black sails and a black flag on a dark hull. The last slot is the white
// skull-and-crossbones painted on the flag.
const PIRATE_MATS = [std('#2b2e3a'), std('#3a2a1c'), std('#15130f'), std('#0d0c0a'), std('#241c14'), std('#6b5a3c'), std('#e8e2d2')]
// 0 navy hull, 1 merchant hull/deck, 2 sails, 3 red stripe/flag, 4 mast, 5 trim
function shipGeo(navy: boolean) {
  const parts: Part[] = []; const add = mk(parts)
  const hullMat = navy ? 0 : 1
  const hull = new THREE.CylinderGeometry(1.5, 0.9, 1, 6, 1) // low-poly hull cross-section
  add(hull, hullMat, [0, 0.4, 0], [0, 0, 0], [1.0, 1.0, 3.6])
  add(new THREE.BoxGeometry(2.6, 0.1, 7.6), 5, [0, 0.9, 0])
  if (navy) add(new THREE.BoxGeometry(2.7, 0.18, 7.0), 3, [0, 0.55, 0])
  const masts = navy ? [-2.2, 0, 2.2] : [-1.4, 1.4]
  const sh = navy ? 5.2 : 4.2
  for (const z of masts) {
    add(new THREE.CylinderGeometry(0.08, 0.1, sh + 1, 5), 4, [0, (sh + 1) / 2 + 0.8, z])
    // sails are HOISTED: square sails across the mast and a fore-and-aft sail along the hull, so
    // the canvas reads full from any bearing (never a bare mast)
    add(new THREE.BoxGeometry(2.6, sh * 0.5, 0.08), 2, [0, 0.8 + sh * 0.62, z + 0.12])
    add(new THREE.BoxGeometry(1.9, sh * 0.34, 0.08), 2, [0, 0.8 + sh * 1.0, z + 0.12])
    add(new THREE.BoxGeometry(0.07, sh * 0.8, 2.1), 2, [0.12, 0.8 + sh * 0.58, z - 0.1])
    add(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 4), 4, [0, 0.8 + sh * 0.38, z + 0.12], [0, 0, Math.PI / 2])
    add(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 4), 4, [0, 0.8 + sh * 0.84, z + 0.12], [0, 0, Math.PI / 2])
  }
  add(new THREE.BoxGeometry(0.06, 0.5, 0.8), 3, [0, sh + 1.4, masts[masts.length - 1]])
  add(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 4), 4, [0, 1.4, -4.2], [Math.PI / 2 - 0.35, 0, 0])
  return mergePerMaterial(parts, SHIP_MATS.length)
}

/**
 * A pirate ship: the merchant hull with tar-black sails, and a large black Jolly Roger at the
 * mainmast carrying a white skull and crossbones, so the flag reads from a distance.
 */
function pirateShipGeo() {
  const parts: Part[] = []; const add = mk(parts)
  const hull = new THREE.CylinderGeometry(1.5, 0.9, 1, 6, 1)
  add(hull, 1, [0, 0.4, 0], [0, 0, 0], [1.0, 1.0, 3.6])
  add(new THREE.BoxGeometry(2.6, 0.1, 7.6), 5, [0, 0.9, 0])
  const sh = 4.6
  for (const z of [-1.4, 1.4]) {
    add(new THREE.CylinderGeometry(0.08, 0.1, sh + 1, 5), 4, [0, (sh + 1) / 2 + 0.8, z])
    add(new THREE.BoxGeometry(2.6, sh * 0.5, 0.08), 2, [0, 0.8 + sh * 0.62, z + 0.12])
    add(new THREE.BoxGeometry(1.9, sh * 0.34, 0.08), 2, [0, 0.8 + sh * 1.0, z + 0.12])
    add(new THREE.BoxGeometry(0.07, sh * 0.8, 2.1), 2, [0.12, 0.8 + sh * 0.58, z - 0.1])
  }
  // The Jolly Roger: a big black flag hanging from the mainmast, with a white skull and bones.
  const flagY = sh + 2.5
  add(new THREE.BoxGeometry(0.09, 2.6, 3.4), 3, [0.12, flagY, 1.4])
  add(new THREE.BoxGeometry(0.12, 1.0, 1.1), 6, [0.19, flagY + 0.15, 1.3])      // skull
  add(new THREE.BoxGeometry(0.12, 0.28, 0.42), 6, [0.19, flagY - 0.55, 1.3])     // jaw
  for (const a of [-0.5, 0.5]) {
    add(new THREE.BoxGeometry(0.12, 0.24, 2.4), 6, [0.19, flagY - 0.75, 1.3], [0, 0, a])
  }
  add(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 4), 4, [0, 1.4, -4.2], [Math.PI / 2 - 0.35, 0, 0])
  return mergePerMaterial(parts, PIRATE_MATS.length)
}


/**
 * A single pirate ship, drawn with the very same model as the pirates in the fleet, but
 * standing on her own so she can be placed beside a colony and clicked like a landmark.
 */
export function LoosePirateShip({ u, v, yaw = 0, scale = 0.9, onClick }: { u: number; v: number; yaw?: number; scale?: number; onClick?: () => void }) {
  const geos = useMemo(() => pirateShipGeo(), [])
  const [x, z] = toWorld(u, v)
  return (
    <group
      position={[x, WATER_Y + 0.15, z]}
      rotation={[0, yaw, 0]}
      scale={scale}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {geos.map((g, m) => <mesh key={m} geometry={g} material={PIRATE_MATS[m]} castShadow />)}
    </group>
  )
}


// Natives and buffalo mill about the "British Territory" strip (britRibbon.ts, the same strip the label, forest and
// peaks use, so the forest clearance matches) and a few are scattered across the far west. None stand inside a colony.
const N_STRIP = 16, B_STRIP = 16, N_FAR = 7, B_FAR = 6
const N_MIDDLE = 20 // people scattered through the middle of the map, with the buffalo and cattle
const B_MIDDLE = 12 // buffalo scattered evenly through the middle of the map, further west
function frontierSpots() {
  const rand = mulberry32(1776)
  const R = britRibbon()
  const natives: [number, number, number][] = [], buffalo: [number, number, number][] = []
  const all: [number, number, number][] = []
  // The territory lettering is kept clear: nobody stands on the words.
  const territory = territoryWords()
  const okAt = (x: number, z: number, d: number) => {
    const [u, v] = toSheet(x, z)
    if (u < -0.6 || v < 0.05 || v > 0.84 || colonyIndexAt(u, v) >= 0) return false
    if (u >= 0 && (!isLandAt(u, v) || inlandAt(u, v) < 8)) return false
    if (!clearOfTerritory(x, z, territory, 8)) return false
    return all.every(([px, , pz]) => Math.hypot(px - x, pz - z) > d)
  }
  const put = (list: [number, number, number][], x: number, z: number) => { const r: [number, number, number] = [x, rand() * Math.PI * 2, z]; list.push(r); all.push(r) }
  // strip: random points inside the ribbon rectangle (milling around the lettering), buffalo in small herds
  let tries = 0
  while ((natives.length < N_STRIP || buffalo.length < B_STRIP) && tries++ < 40000) {
    const s = (rand() - 0.5) * R.len, t = (rand() - 0.5) * R.half * 2.2
    const x = R.cx + R.dx * s + R.nx * t, z = R.cz + R.dz * s + R.nz * t
    if (!okAt(x, z, 9)) continue
    if (buffalo.length < B_STRIP && (natives.length >= N_STRIP || rand() < 0.42)) {
      // The herd grazes around the lettering, never on top of it.
      if (inBritRibbon(x, z, 15)) continue
      put(buffalo, x, z)
      for (let j = 0; j < 2 && buffalo.length < B_STRIP; j++) {
        const a = rand() * 6.28, d = 6 + rand() * 3, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d
        if (inBritRibbon(bx, bz, 15)) continue
        if (okAt(bx, bz, 5)) put(buffalo, bx, bz)
      }
    } else if (natives.length < N_STRIP) put(natives, x, z)
  }
  // far west (left of the sheet's British Territory): wide scatter
  let nf = 0, bf = 0
  for (let k = 0; k < 40000 && (nf < N_FAR || bf < B_FAR); k++) {
    const u = -0.25 + rand() * 0.45, v = 0.2 + rand() * 0.6
    const [x, z] = toWorld(u, v)
    if (inBritRibbon(x, z, 6) || !okAt(x, z, 26)) continue
    if (heightAtXZ(x, z) < 0.5) continue
    if (bf < B_FAR && (nf >= N_FAR || rand() < 0.4)) { put(buffalo, x, z); bf++ } else if (nf < N_FAR) { put(natives, x, z); nf++ }
  }
  // People scattered through the middle of the map, among the buffalo and the cattle.
  let nm = 0
  for (let k = 0; k < 60000 && nm < N_MIDDLE; k++) {
    const u = -0.22 + rand() * 0.44, v = 0.22 + rand() * 0.46
    if (!isLandAt(u, v)) continue
    if (inExtraLake(u, v)) continue
    if (inlandAt(u, v) < 6) continue
    if (colonyIndexAt(u, v) >= 0) continue
    const [x, z] = toWorld(u, v)
    if (!okAt(x, z, 9)) continue
    put(natives, x, z); nm++
  }
  // The other half of the herd: scattered evenly through the middle of the map, further west,
  // between the colonies and the western range.
  let bm = 0
  for (let k = 0; k < 40000 && bm < B_MIDDLE; k++) {
    const u = -0.22 + rand() * 0.44, v = 0.22 + rand() * 0.46
    if (!isLandAt(u, v)) continue
    if (inExtraLake(u, v)) continue
    if (inlandAt(u, v) < 6) continue
    if (colonyIndexAt(u, v) >= 0) continue
    const [x, z] = toWorld(u, v)
    if (!okAt(x, z, 10)) continue
    put(buffalo, x, z); bm++
  }
  return { natives, buffalo }
}

/** Ships anchor off the Atlantic coast; the extra ones cruise off South Carolina and Georgia. Every ship has all sails hoisted. */
/** A ship's kind: a British warship, an ordinary merchantman, or a pirate. */
type ShipKind = 'navy' | 'merchant' | 'pirate'

/** Where the big ships lie, so other parts of the map can keep clear of them. */
export function shipSpots() {
  const rand = mulberry32(1607)
  const out: { x: number; z: number; kind: ShipKind; phase: number; ax: number; az: number; port?: boolean }[] = []
  const tryAdd = (u0: number, u1: number, v0: number, v1: number, want: number, minOff: number, gap: number) => {
    const target = out.length + want
    for (let k = 0; k < 20000 && out.length < target; k++) {
      const u = u0 + rand() * (u1 - u0), v = v0 + rand() * (v1 - v0)
      if (offshoreAt(u, v) < minOff) continue
      const [x, z] = toWorld(u, v)
      if (out.some((s) => Math.hypot(s.x - x, s.z - z) < gap)) continue
      out.push({ x, z, kind: out.length % 3 === 0 ? 'navy' : 'merchant', phase: rand() * 6.28, ax: 6 + rand() * 5, az: 5 + rand() * 5 })
    }
  }
  tryAdd(0.62, 0.92, 0.34, 0.70, 11, 22, 30) // the original fleet
  tryAdd(0.44, 0.75, 0.66, 0.84, 7, 14, 24) // off South Carolina and Georgia
  // Gulf of Mexico: two ships west of and below the "GULF OF MEXICO" words (label anchored at u 0.30, v 0.90).
  // The ranges are open Gulf water inside the camera's reach (the left pan limit stops around u 0.27).
  tryAdd(0.265, 0.30, 0.905, 0.925, 1, 8, 25)
  tryAdd(0.30, 0.36, 0.94, 0.965, 1, 8, 25)

  // Named ships, placed by hand so they land exactly where they were asked for.
  // `moored` ships are tied up: no drift radius, so they stay at their berth for good.
  const addShip = (u: number, v: number, kind: ShipKind, minOff: number, moored = false, port = false) => {
    if (offshoreAt(u, v) < minOff) return
    const [x, z] = toWorld(u, v)
    if (out.some((s) => Math.hypot(s.x - x, s.z - z) < 22)) return
    out.push({
      x, z, kind, phase: rand() * 6.28,
      ax: moored ? 0 : 6 + rand() * 5,
      az: moored ? 0 : 5 + rand() * 5,
      port,
    })
  }
  // A British warship moored past the end of the fishing settlement's dock, under the hurricane:
  // it stays put. The dock's planks run east and end at u = -0.058 + 9.5/310 = -0.027, so the
  // ship lies just beyond the plank tip. Clicking her, or the dock behind her, opens the
  // story of the Spanish ports.
  addShip(-0.018, 0.866, 'navy', 14, true, true)
  // Two British warships off the east coast of Florida.
  addShip(0.600, 0.712, 'navy', 16)
  addShip(0.632, 0.746, 'navy', 26)
  // Four British warships scattered through the Atlantic.
  addShip(0.860, 0.552, 'navy', 40)
  addShip(0.900, 0.622, 'navy', 55)
  addShip(0.800, 0.442, 'navy', 18)
  addShip(0.742, 0.622, 'navy', 16)
  // A pirate ship in the strait north of Cuba and south of the Bahamas, and one
  // standing off to the north of the Bahamas, out in the open Atlantic.
  addShip(0.663, 0.915, 'pirate', 14)
  addShip(0.700, 0.885, 'pirate', 30)
  // A third pirate ship, cruising in the open water south of Florida, below the place where
  // the blue wreck used to lie.
  addShip(0.500, 0.980, 'pirate', 18)
  return out
}

/** Static instanced props (no animation): one mesh per material. */
function useInstances(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  matrices: THREE.Matrix4[],
  onClick?: (e: { stopPropagation: () => void }) => void,
) {
  return geos.map((g, m) => (
    <instancedMesh key={m} args={[g, mats[m], matrices.length]} castShadow frustumCulled={false}
      onClick={onClick}
      onPointerOver={onClick ? () => { document.body.style.cursor = 'pointer' } : undefined}
      onPointerOut={onClick ? () => { document.body.style.cursor = '' } : undefined}
      ref={(mesh) => { if (!mesh) return; matrices.forEach((mx, i) => mesh.setMatrixAt(i, mx)); mesh.instanceMatrix.needsUpdate = true }} />
  ))
}

/** Longhorn cattle, out in the western country and along the southern coast. */
function longhornSpots() {
  const rand = mulberry32(9147)
  const out: [number, number, number][] = []
  const want = 26
  for (let k = 0; k < 90000 && out.length < want; k++) {
    // The first herd grazes just to the right of the western mountains; the rest along the
    // southern coast, well west of the "French Territory" lettering.
    const south = out.length >= 16
    const u = south ? -0.43 + rand() * 0.32 : -0.41 + rand() * 0.25
    const v = south ? 0.775 + rand() * 0.060 : 0.26 + rand() * 0.46
    if (!isLandAt(u, v)) continue
    if (inExtraLake(u, v)) continue
    if (inlandAt(u, v) < 4) continue
    const [x, z] = toWorld(u, v)
    if (out.some(([px, , pz]) => Math.hypot(px - x, pz - z) < 11)) continue
    out.push([x, rand() * Math.PI * 2, z])
  }
  // Five cattle grazing around the southern British fort in Florida.
  for (const [u, v] of [[0.438, 0.874], [0.458, 0.868], [0.488, 0.874], [0.508, 0.880], [0.448, 0.886]] as [number, number][]) {
    if (!isLandAt(u, v) || inlandAt(u, v) < 4) continue
    const [x, z] = toWorld(u, v)
    if (out.some(([px, , pz]) => Math.hypot(px - x, pz - z) < 11)) continue
    out.push([x, rand() * Math.PI * 2, z])
  }
  return out
}

// ---------- Cannons ----------
/** An iron cannon on a timber carriage with two wheels, barrel pointing north-west. */
const CANNON_MATS = [std('#3a3e46'), std('#6b4a2c'), std('#2a2a2e')]
function cannonGeo() {
  const parts: Part[] = []; const add = mk(parts)
  // barrel: a tapered cylinder lying along the z axis, raised at the breech
  add(new THREE.CylinderGeometry(0.55, 0.85, 5.2, 10), 0, [0, 1.5, 0], [Math.PI / 2 - 0.12, 0, 0])
  add(new THREE.SphereGeometry(0.9, 10, 8), 0, [0, 1.9, 2.4])
  add(new THREE.CylinderGeometry(0.35, 0.35, 1.0, 8), 0, [0, 1.5, -2.4], [Math.PI / 2, 0, 0])
  // carriage
  add(new THREE.BoxGeometry(1.5, 0.5, 3.4), 1, [0, 0.95, 0.2])
  add(new THREE.BoxGeometry(0.35, 0.9, 3.0), 1, [-0.85, 0.55, 0.2])
  add(new THREE.BoxGeometry(0.35, 0.9, 3.0), 1, [0.85, 0.55, 0.2])
  // wheels
  for (const sx of [-1, 1]) {
    add(new THREE.CylinderGeometry(1.05, 1.05, 0.28, 12), 2, [sx * 1.15, 1.05, 0.6], [0, 0, Math.PI / 2])
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 8), 1, [sx * 1.15, 1.05, 0.6], [0, 0, Math.PI / 2])
  }
  return mergePerMaterial(parts, CANNON_MATS.length)
}

/**
 * Cannons: one in each of the three colonies that keep a British garrison, plus two flanking
 * each of the four military forts.
 */
function cannonSpots(): { x: number; z: number; yaw: number; scale: number }[] {
  const out: { x: number; z: number; yaw: number; scale: number }[] = []
  // The middle of the Massachusetts redcoat line is a small cannon, turned half-way round
  // (barrel to the north) on the owner's instruction. It stands in the gap between the
  // second and third redcoats, at the centre of the row.
  {
    const u = 0.6870, v = 0.3695
    if (isLandAt(u, v) && inlandAt(u, v) >= 4) {
      const [x, z] = toWorld(u, v)
      out.push({ x, z, yaw: Math.PI, scale: 0.62 })
    }
  }
  // Three cannon round every fort: one to each side and one below, well clear of the walls.
  // The one below each fort is turned half-way round (180 degrees).
  for (const [fu, fv] of FORT_PLACES) {
    for (const [du, dv, yaw] of [[-0.030, 0, 0.9], [0.030, 0, -0.9], [0, 0.014, Math.PI]] as [number, number, number][]) {
      const u = fu + du, v = fv + dv
      const onLand = u < 0 ? isLandAnywhere(u, v) : isLandAt(u, v)
      if (!onLand) continue
      const [x, z] = toWorld(u, v)
      out.push({ x, z, yaw, scale: 1 })
    }
  }
  return out
}

// ---------- A colonial fort ----------
// A square star fort: ramparts, four corner bastions and a little signal tower.
const FORT_MATS = [std('#9a958a'), std('#5d5348'), std('#3a2a22')]
function fortGeo() {
  const parts: Part[] = []; const add = mk(parts)
  add(new THREE.BoxGeometry(17, 3.4, 17), 0, [0, 1.7, 0])                 // ramparts
  for (const [x, z] of [[8.5, 8.5], [-8.5, 8.5], [8.5, -8.5], [-8.5, -8.5]] as [number, number][]) {
    add(new THREE.BoxGeometry(6.5, 5.2, 6.5), 0, [x, 2.6, z])             // corner bastions
  }
  add(new THREE.BoxGeometry(5, 4.5, 5), 1, [0, 5.7, 0])                   // inner keep
  add(new THREE.CylinderGeometry(0.35, 0.45, 9, 6), 2, [0, 9, 0])          // signal pole
  return mergePerMaterial(parts, FORT_MATS.length)
}

/** Where the forts stand: one west of the "French Territory" lettering, one above-left of the
 *  "Spanish Territory" lettering. */
/** Where the four military forts stand (sheet space). */
const FORT_PLACES: [number, number][] = [[-0.070, 0.805], [0.472, 0.884], [-0.270, 0.828], [0.820, 0.190]]
/** The two forts in the Spanish holding: they open the story of Spanish Louisiana. */
const SPANISH_FORTS: [number, number][] = [[-0.070, 0.805], [-0.270, 0.828]]
/** The fort on the Florida peninsula: it opens the story of the British Floridas. */
const FLORIDA_FORT: [number, number] = [0.472, 0.884]
/** True when a world point lies at the Florida fort. */
function isFloridaFort(x: number, z: number): boolean {
  const [fx, fz] = toWorld(FLORIDA_FORT[0], FLORIDA_FORT[1])
  return Math.hypot(x - fx, z - fz) < 6
}

/** The fort at the northern outpost, north of the Maine purple. */
const NORTH_FORT: [number, number] = [0.820, 0.190]
function isNorthFort(x: number, z: number): boolean {
  const [fx, fz] = toWorld(NORTH_FORT[0], NORTH_FORT[1])
  return Math.hypot(x - fx, z - fz) < 8
}

function fortSpots() {
  const out: [number, number, number][] = []
  const places: [number, number][] = FORT_PLACES
  for (const [u, v] of places) {
    // West of the sheet (u < 0) the land is Mexico, which the mask does not cover: test the real
    // Gulf-coast ring there, or the fort would be dropped as "water".
    const onLand = u < 0 ? isLandAnywhere(u, v) : isLandAt(u, v)
    if (!onLand) continue
    const [x, z] = toWorld(u, v)
    out.push([x, Math.atan2(x, z), z])
  }
  return out
}


// ---------- Mounted Indians ----------
// A rider on a horse, for the patrols out in the middle of the map.
const MOUNT_MATS = [std('#6b4a2c'), std('#8a5a3c'), std('#c8a27a'), std('#3a2a22')]
// The two horses at the ends of the Massachusetts line: white coats, British scarlet riders.
const WHITE_MOUNT_MATS = [std('#f3f1e9'), std('#8a5a3c'), std('#b3272d'), std('#2a2a2e')]
function mountGeo() {
  const parts: Part[] = []; const add = mk(parts)
  add(new THREE.BoxGeometry(3.6, 1.2, 1.3), 0, [0, 1.4, 0])          // horse body
  add(new THREE.BoxGeometry(1.1, 0.9, 0.8), 0, [2.0, 1.8, 0])         // horse head
  add(new THREE.BoxGeometry(0.5, 0.8, 0.5), 2, [0.2, 2.5, 0])         // rider
  add(new THREE.SphereGeometry(0.26, 7, 6), 2, [0.2, 3.1, 0])        // rider head
  add(new THREE.CylinderGeometry(0.34, 0.38, 0.22, 8), 3, [0.2, 3.35, 0]) // hat
  for (const [x, z] of [[1.2, 0.5], [1.2, -0.5], [-1.2, 0.5], [-1.2, -0.5]] as [number, number][]) {
    add(new THREE.BoxGeometry(0.26, 1.3, 0.26), 3, [x, 0.65, z])       // legs
  }
  add(new THREE.BoxGeometry(1.2, 0.2, 1.0), 1, [0.2, 2.05, 0])      // saddle
  return mergePerMaterial(parts, MOUNT_MATS.length)
}

/** Mounted patrols, scattered through the middle of the map among the buffalo and cattle. */
function mountSpots() {
  const rand = mulberry32(6060)
  const out: [number, number, number][] = []
  const want = 20
  for (let k = 0; k < 60000 && out.length < want; k++) {
    const u = -0.22 + rand() * 0.44, v = 0.22 + rand() * 0.46
    if (!isLandAt(u, v)) continue
    if (inExtraLake(u, v)) continue
    if (inlandAt(u, v) < 6) continue
    if (colonyIndexAt(u, v) >= 0) continue
    const [x, z] = toWorld(u, v)
    if (out.some(([px, , pz]) => Math.hypot(px - x, pz - z) < 12)) continue
    out.push([x, rand() * Math.PI * 2, z])
  }
  return out
}

// ---------- Soldiers ----------
// A foot soldier: coat, hat, boots and a musket. Spanish troops wear dark red, French blue.
const SOLDIER_MATS = [std('#6b1f24'), std('#2f4f86'), std('#c8a27a'), std('#2a2a2e'), std('#b9b2a2')]
// Spanish troops wear a dark red coat, French troops a blue one.
const SOLDIER_MATS_SPANISH = SOLDIER_MATS.map((m, i) => (i === 0 ? std('#6b1f24') : m))
const SOLDIER_MATS_FRENCH = SOLDIER_MATS.map((m, i) => (i === 0 ? std('#2f4f86') : m))
// British redcoats: a brighter scarlet coat with blue facings.
/** The British redcoats' materials, exported so the travel scene can raise a column of them. */
export const BRITISH_SOLDIER_MATS = SOLDIER_MATS.map((m, i) => (i === 0 ? std('#b3272d') : i === 1 ? std('#2f4f86') : m))
/** A foot soldier's parts, merged per material. Exported for the British encounter scene. */
export function soldierGeo() {
  const parts: Part[] = []; const add = mk(parts)
  add(new THREE.BoxGeometry(0.9, 1.5, 0.6), 0, [0, 1.55, 0])        // coat
  add(new THREE.SphereGeometry(0.28, 8, 6), 2, [0, 2.55, 0])           // head
  add(new THREE.CylinderGeometry(0.34, 0.38, 0.28, 8), 4, [0, 2.85, 0]) // hat
  add(new THREE.BoxGeometry(0.12, 0.3, 0.7), 3, [0, 3.0, 0])          // hat brim
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.26, 0.85, 0.28), 3, [0, 0.42, s * 0.18]) // boots
    add(new THREE.BoxGeometry(0.22, 1.1, 0.24), 0, [0.55, 1.5, s * 0.32]) // arms
  }
  add(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 5), 3, [0.5, 1.3, 0.45], [0.25, 0, 0.2]) // musket
  return mergePerMaterial(parts, SOLDIER_MATS.length)
}

/** Where the foot soldiers walk. */
function soldierSpots(): { spanish: [number, number, number][]; french: [number, number, number][]; british: [number, number, number][]; britishPatrol: [number, number, number][]; britishPatrolMass: [number, number, number][]; whiteMounts: { x: number; yaw: number; z: number }[] } {
  const rand = mulberry32(7717)
  const spanish: [number, number, number][] = []
  const french: [number, number, number][] = []
  const british: [number, number, number][] = []
  const britishPatrol: [number, number, number][] = []
  // The Massachusetts rank stands its own ground and faces the other way from the rest.
  const britishPatrolMass: [number, number, number][] = []

  const pick = (list: [number, number, number][], u0: number, u1: number, v0: number, v1: number, want: number, near = 6) => {
    for (let k = 0; k < 40000 && list.length < want; k++) {
      const u = u0 + rand() * (u1 - u0), v = v0 + rand() * (v1 - v0)
      const onLand = u < 0 ? isLandAnywhere(u, v) : isLandAt(u, v)
      if (!onLand) continue
      if (inExtraLake(u, v)) continue
      if (u >= 0 && inlandAt(u, v) < 3) continue
      const [x, z] = toWorld(u, v)
      if (list.some(([px, , pz]) => Math.hypot(px - x, pz - z) < near)) continue
      list.push([x, rand() * Math.PI * 2, z])
    }
  }
  // British redcoats hold Florida, which is British territory: a full company around the
  // "British Territory" lettering, twelve more up the peninsula, and eight at the northern
  // fort. Each pick() tops the list up to its target, so the targets must rise.
  // The company stops short of the eastern edge of the "BRITISH TERRITORY" lettering: the man
  // who stood beyond it was on the shore, in the water.
  pick(british, 0.44, 0.572, 0.86, 0.95, 14, 7)
  pick(british, 0.780, 0.870, 0.155, 0.225, 36, 5)
  // Five more on the southern coast, far left towards the western range.
  pick(spanish, -0.28, -0.04, 0.78, 0.84, 5, 12)
  // Ten more around the fort, between the hurricane and the western mountains.
  pick(spanish, -0.305, -0.225, 0.815, 0.842, 15, 8)
  // Five French soldiers west of the "French Territory" lettering.
  pick(french, -0.02, 0.13, 0.76, 0.83, 5)
  // Three more around the French flag itself, out on the Gulf coast.
  pick(french, 0.205, 0.285, 0.775, 0.830, 8, 8)
  // Four more around the French fort, out west on the Gulf coast.
  pick(french, -0.105, -0.035, 0.780, 0.830, 12, 8)
  // A few British garrisons in the colonies: two in Massachusetts, one in New Jersey, two in
  // New York. These stand their ground - they shift about, but only a little.
  const patrol = (u: number, v: number, list: [number, number, number][] = britishPatrol) => {
    if (!isLandAt(u, v) || inlandAt(u, v) < 4) return
    const [x, z] = toWorld(u, v)
    // Only a shoulder-width apart: the ranks stand shoulder to shoulder, so the spacing
    // rule must be small (it used to be 9 units, which silently dropped every man but the
    // first in each rank).
    if (list.some(([px, , pz]) => Math.hypot(px - x, pz - z) < 1.2)) return
    list.push([x, rand() * Math.PI * 2, z])
  }
  // The colony guns are gone; each state has one more redcoat than before, and they stand
  // shoulder to shoulder.
  // The line stands centred over the word MASSACHUSETTS (the name's centre is u 0.687),
  // north of the name and west of the state house.
  patrol(0.6780, 0.3695, britishPatrolMass) // Massachusetts
  patrol(0.6825, 0.3695, britishPatrolMass) // Massachusetts
  patrol(0.6915, 0.3695, britishPatrolMass) // Massachusetts
  patrol(0.6960, 0.3695, britishPatrolMass) // Massachusetts
  // The middle of the Massachusetts line is a cannon (see cannonSpots), and two white horses
  // with redcoat riders close the line at each end, both turned to face the player.
  const whiteMounts: { x: number; yaw: number; z: number }[] = []
  for (const u of [0.6720, 0.7020]) {
    if (!isLandAt(u, 0.3695) || inlandAt(u, 0.3695) < 4) continue
    const [x, z] = toWorld(u, 0.3695)
    // The horse model faces +x; turn it to face south (+z), where the player stands, with a
    // slight angle so the animal reads as a horse rather than head-on, then a further 15
    // degrees clockwise.
    whiteMounts.push({ x, yaw: -Math.PI / 2 + 0.3 - Math.PI / 12, z })
  }
  // A redcoat sentry at each east-coast dock: Maryland, Rhode Island and North Carolina.
  patrol(0.6280, 0.5260) // Maryland dock
  patrol(0.7800, 0.3810) // Rhode Island dock
  patrol(0.6380, 0.6360) // North Carolina dock
  return { spanish, french, british, britishPatrol, britishPatrolMass, whiteMounts }
}

/** The redcoat sentries standing beside the east-coast docks: Maryland, Rhode Island and North Carolina. */
const DOCK_SENTRIES: [number, number][] = [[0.6280, 0.5260], [0.7800, 0.3810], [0.6380, 0.6360]]

/** True when a patrol anchor is one of the sentries by the docks. */
function isDockSentry(anchor: [number, number, number] | undefined) {
  if (!anchor) return false
  const [x, , z] = anchor
  return DOCK_SENTRIES.some(([su, sv]) => {
    const [sx, sz] = toWorld(su, sv)
    return Math.hypot(x - sx, z - sz) < 2
  })
}

// A teepee: a tall cone of hide with a smoke flap at the top.
export const TEEPEE_MATS = [std('#a8763f'), std('#6b4a2c')]
export function teepeeGeo() {
  const parts: Part[] = []; const add = mk(parts)
  add(new THREE.ConeGeometry(2.2, 7.0, 8), 0, [0, 3.5, 0])
  add(new THREE.BoxGeometry(0.5, 1.6, 0.12), 1, [0, 5.8, 1.9])
  return mergePerMaterial(parts, TEEPEE_MATS.length)
}

/** Teepees around the British Territory lettering, never standing on the words. */
function teepeeSpots() {
  const rand = mulberry32(3307)
  const out: [number, number, number][] = []
  const want = 12
  for (let k = 0; k < 60000 && out.length < want; k++) {
    const u = -0.55 + rand() * 0.95, v = 0.26 + rand() * 0.48
    if (!isLandAt(u, v)) continue
    // No teepee in the western lakes.
    if (inExtraLake(u, v)) continue
    const [x, z] = toWorld(u, v)
    // Keep the lettering clear: a teepee never stands on the words.
    if (inBritRibbon(x, z, 20)) continue
    if (out.some(([px, , pz]) => Math.hypot(px - x, pz - z) < 11)) continue
    out.push([x, rand() * Math.PI * 2, z])
  }
  const R = britRibbon()
  // Stand a teepee at a point relative to the lettering: `along` runs with the words (north positive),
  // `across` is west of them (positive = west). The lettering test needs a small pad: a wide one threw
  // these placements away before they were ever drawn.
  const stand = (along: number, across: number) => {
    const x = R.cx + R.dx * along + R.nx * across
    const z = R.cz + R.dz * along + R.nz * across
    const [u, v] = toSheet(x, z)
    if (!isLandAt(u, v)) return
    if (inExtraLake(u, v)) return
    if (inBritRibbon(x, z, 2)) return
    out.push([x, rand() * Math.PI * 2, z])
  }
  // Two above and below the British flag (which stands west of the lettering).
  stand(-16, R.half + 6); stand(16, R.half + 6)
  // Two immediately west of the words themselves.
  stand(-10, R.half + 10); stand(10, R.half + 10)
  // Two in the open country to the right of the lettering and short of the western range.
  for (const [u, v] of [[0.030, 0.470], [0.085, 0.525]] as [number, number][]) {
    if (!isLandAt(u, v)) continue
    if (inExtraLake(u, v)) continue
    const [x, z] = toWorld(u, v)
    if (inBritRibbon(x, z, 2)) continue
    out.push([x, rand() * Math.PI * 2, z])
  }
  // One below the British flag.
  stand(-19, R.half + 10)
  return out
}

export default function Props() {
  const openPrivateer = useUiStore((s) => s.openPrivateer)
  const openBritishTroops = useUiStore((s) => s.openBritishTroops)
  const openNativeTribes = useUiStore((s) => s.openNativeTribes)
  const openFloridaBritish = useUiStore((s) => s.openFloridaBritish)
  const openFourteenthColony = useUiStore((s) => s.openFourteenthColony)
  const openBritishPortTax = useUiStore((s) => s.openBritishPortTax)
  // The post riders: clicking any of the mounted men opens the story of Franklin's post.
  const openPostRiders = useUiStore((s) => s.openPostRiders)
  const openSpanishTerritory = useUiStore((s) => s.openSpanishTerritory)
  // The ship moored past the Spanish settlement's dock opens the story of the Spanish ports.
  const openSpanishPorts = useUiStore((s) => s.openSpanishPorts)
  const data = useMemo(() => {
    const { natives, buffalo } = frontierSpots()
    return {
      natGeo: nativeGeo(), bufGeo: buffaloGeo(), navyGeo: shipGeo(true), merGeo: shipGeo(false),
      colGeo: colonistGeo(), colAnchors: [...colonistSpots(), ...westSettlerSpots(), ...outpostSettlerSpots()],
      cannonGeo: cannonGeo(), cannonAnchors: cannonSpots(),
      pirateGeo: pirateShipGeo(),
      natAnchors: natives, bufAnchors: buffalo, ships: shipSpots(),
      gatGeo: gatorGeo(), gatAnchors: gatorSpots(),
      longhornGeo: longhornGeo(), longhornAnchors: longhornSpots(),
      soldierGeo: soldierGeo(), soldierAnchors: soldierSpots(),
      mountGeo: mountGeo(), mountAnchors: mountSpots(),
      fortGeo: fortGeo(), fortAnchors: fortSpots(),
      teepeeGeo: teepeeGeo(), teepeeAnchors: teepeeSpots(),
    }
  }, [])
  const navy = data.ships.filter((s) => s.kind === 'navy')
  const mer = data.ships.filter((s) => s.kind === 'merchant')
  const pirates = data.ships.filter((s) => s.kind === 'pirate')
  const navyRefs = useRef<(THREE.InstancedMesh | null)[]>([]), merRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const pirateRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const natRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const colRefs = useRef<(THREE.InstancedMesh | null)[]>([]), bufRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const solRefs = useRef<(THREE.InstancedMesh | null)[]>([]), frRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const brRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const brPatrolRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const brMassRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const mountRefs = useRef<(THREE.InstancedMesh | null)[]>([]), cowRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  // The invisible targets that ride along with the post riders, so that a click beside a
  // rider still finds him.
  const mountHitRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const gatRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const tmp = useMemo(() => ({ o: new THREE.Object3D() }), [])
  const W = 0.045 // drift angular speed: one slow lap takes ~2.3 minutes
  const WALK = 0.12 // the frontier folk and the buffalo wander more briskly than the ships drift
  useFrame((st) => {
    const t = st.clock.elapsedTime
    const upd = (refs: (THREE.InstancedMesh | null)[], list: typeof navy) => {
      for (const mesh of refs) {
        if (!mesh) continue
        list.forEach((s, i) => {
          const o = tmp.o, a = t * W + s.phase
          // slow Lissajous drift around its anchor; the bow (-z) points along the velocity
          const vx = s.ax * W * Math.cos(a), vz = -s.az * W * 0.7 * Math.sin(a * 0.7)
          o.position.set(s.x + s.ax * Math.sin(a), WATER_Y + 0.15 + Math.sin(t * 0.9 + s.phase) * 0.12, s.z + s.az * Math.cos(a * 0.7))
          o.rotation.set(Math.sin(t * 0.7 + s.phase) * 0.03, Math.atan2(-vx, -vz), Math.sin(t * 0.8 + s.phase * 1.3) * 0.05)
          o.scale.setScalar(0.9)
          o.updateMatrix(); mesh.setMatrixAt(i, o.matrix)
        })
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    upd(navyRefs.current, navy); upd(merRefs.current, mer); upd(pirateRefs.current, pirates)
    // The Native Americans and the buffalo wander around their anchor instead of standing still:
    // a small lazy circle, facing the way they are moving.
    const wander = (refs: (THREE.InstancedMesh | null)[], list: [number, number, number][], scale: number, speed: number, reach: number, yaw = 0) => {
      list.forEach(([ax, , az], i) => {
        const o = tmp.o
        const ph = (ax * 0.37 + az * 0.11) % 6.28
        const a = t * speed + ph
        const rad = reach * (0.7 + (Math.abs(ax * 13.7) % 4) * 0.3)
        const px = ax + Math.cos(a) * rad
        const pz = az + Math.sin(a * 0.8) * rad * 0.6
        const vx = -Math.sin(a) * rad
        const vz = Math.cos(a * 0.8) * rad * 0.48
        o.position.set(px, heightAtXZ(px, pz) - 0.05, pz)
        o.rotation.set(0, Math.atan2(vx, vz) + Math.PI + yaw, 0)
        o.scale.setScalar(scale)
        o.updateMatrix()
        for (const mesh of refs) if (mesh) mesh.setMatrixAt(i, o.matrix)
      })
      for (const mesh of refs) if (mesh) mesh.instanceMatrix.needsUpdate = true
    }
    wander(natRefs.current, data.natAnchors, 1.5, WALK, 5)
    // The colonists walk about their settlements.
    wander(colRefs.current, data.colAnchors, 1.0, WALK * 0.45, 4.5)
    wander(bufRefs.current, data.bufAnchors, 1.5, WALK, 5)
    // The foot soldiers patrol: Spanish in Florida and on the far southern coast, French west of
    // the "French Territory" lettering.
    wander(solRefs.current, data.soldierAnchors.spanish, 1.0, WALK * 0.55, 3.5)
    // The cattle amble, and the mounted riders patrol.
    wander(cowRefs.current, data.longhornAnchors, 1.4, WALK * 0.4, 3.0)
    wander(mountRefs.current, data.mountAnchors, 1.0, WALK * 0.8, 4.5)
    // The riders' click targets follow them about exactly as the riders do.
    wander(mountHitRefs.current, data.mountAnchors, 1.0, WALK * 0.8, 4.5)
    wander(frRefs.current, data.soldierAnchors.french, 1.0, WALK * 0.55, 3.5)
    // The British redcoats in Florida patrol their own ground.
    wander(brRefs.current, data.soldierAnchors.british, 1.0, WALK * 0.55, 3.5)
    // The colonial garrisons hold their posts: no wandering at all (reach 0).
    wander(brPatrolRefs.current, data.soldierAnchors.britishPatrol, 1.0, 0, 0)
    // The Massachusetts rank stands the same way but turned half about, facing the other way.
    wander(brMassRefs.current, data.soldierAnchors.britishPatrolMass, 1.0, 0, 0, Math.PI)
    // The alligators crawl much more slowly than the buffalo walk.
    wander(gatRefs.current, data.gatAnchors, 1.1, 0.045, 2.2)
  })
  return (
    <group>
      {data.natGeo.map((g, m) => <instancedMesh key={'na' + m} ref={(r) => { natRefs.current[m] = r }} args={[g, NAT_MATS[m], data.natAnchors.length]} castShadow frustumCulled={false} />)}
      {data.colGeo.map((g, m) => <instancedMesh key={'co' + m} ref={(r) => { colRefs.current[m] = r }} args={[g, COLONIST_MATS[m], data.colAnchors.length]} castShadow frustumCulled={false} />)}
      {data.bufGeo.map((g, m) => <instancedMesh key={'bf' + m} ref={(r) => { bufRefs.current[m] = r }} args={[g, BUF_MATS[m], data.bufAnchors.length]} castShadow frustumCulled={false} />)}
      {data.gatGeo.map((g, m) => <instancedMesh key={'ga' + m} ref={(r) => { gatRefs.current[m] = r }} args={[g, GATOR_MATS[m], data.gatAnchors.length]} castShadow frustumCulled={false} />)}
      {data.fortGeo.map((g, m) => (
        <instancedMesh
          key={'ft' + m}
          args={[g, FORT_MATS[m], data.fortAnchors.length]}
          castShadow
          frustumCulled={false}
          ref={(mesh) => { if (!mesh) return; data.fortAnchors.forEach(([x, yaw, z], i) => {
            const d = new THREE.Object3D(); d.position.set(x, heightAtXZ(x, z) - 0.2, z); d.rotation.set(0, yaw, 0); d.scale.setScalar(0.44); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix)
          }); mesh.instanceMatrix.needsUpdate = true }}
          onClick={(e: { stopPropagation: () => void; instanceId?: number }) => {
            const id = e.instanceId
            if (id === undefined) return
            const [fx, , fz] = data.fortAnchors[id]
            // The fort on the Florida peninsula opens the story of the British Floridas.
            if (isFloridaFort(fx, fz)) {
              e.stopPropagation()
              openFloridaBritish()
              return
            }
            // The fort at the northern outpost opens the story of the northern territories.
            if (isNorthFort(fx, fz)) {
              e.stopPropagation()
              openFourteenthColony()
              return
            }
            // Only the two forts in the Spanish holding open the story.
            if (!SPANISH_FORTS.some(([su, sv]) => {
              const [sx2, sz2] = toWorld(su, sv)
              return Math.hypot(fx - sx2, fz - sz2) < 6
            })) return
            e.stopPropagation()
            openSpanishTerritory()
          }}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        />
      ))}
      {data.longhornGeo.map((g, m) => <instancedMesh key={'cow' + m} ref={(r) => { cowRefs.current[m] = r }} args={[g, LONGHORN_MATS[m], data.longhornAnchors.length]} castShadow frustumCulled={false} />)}
      {/* The mounted riders: the post riders of the colonies. Clicking one opens the story
          of Franklin's post. */}
      {data.mountGeo.map((g, m) => (
        <instancedMesh key={'mt' + m} ref={(r) => { mountRefs.current[m] = r }} args={[g, MOUNT_MATS[m], data.mountAnchors.length]} castShadow frustumCulled={false}
          onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openPostRiders() }}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        />
      ))}
      {/* An invisible target on each post rider, so that clicking beside him still opens
          his story. It rides with him as he goes. */}
      <instancedMesh
        ref={(r) => { mountHitRefs.current[0] = r }}
        args={[undefined, undefined, Math.max(1, data.mountAnchors.length)]}
        frustumCulled={false}
        onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openPostRiders() }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <sphereGeometry args={[3.4, 8, 6]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </instancedMesh>
      {/* The two white horses with redcoat riders at the ends of the Massachusetts line. */}
      {useInstances(data.mountGeo, WHITE_MOUNT_MATS, data.soldierAnchors.whiteMounts.map((m) => {
        const d = tmp.o
        d.position.set(m.x, heightAtXZ(m.x, m.z), m.z)
        d.rotation.set(0, m.yaw, 0)
        d.scale.setScalar(1)
        d.updateMatrix()
        return d.matrix.clone()
      }), (e: { stopPropagation: () => void }) => { e.stopPropagation(); openBritishTroops() })}
      {/* The teepees of the Native American Reserve: clicking one opens the story of the
          tribes. */}
      {useInstances(data.teepeeGeo, TEEPEE_MATS, data.teepeeAnchors.map(([x, yaw, z]) => {
        const d = new THREE.Object3D(); d.position.set(x, heightAtXZ(x, z) - 0.1, z); d.rotation.set(0, yaw, 0); d.scale.setScalar(1.2); d.updateMatrix(); return d.matrix.clone()
      }), (e: { stopPropagation: () => void }) => { e.stopPropagation(); openNativeTribes() })}
      {data.soldierGeo.map((g, m) => <instancedMesh key={'sp' + m} ref={(r) => { solRefs.current[m] = r }} args={[g, SOLDIER_MATS_SPANISH[m], data.soldierAnchors.spanish.length]} castShadow frustumCulled={false} />)}
      {data.soldierGeo.map((g, m) => <instancedMesh key={'fr' + m} ref={(r) => { frRefs.current[m] = r }} args={[g, SOLDIER_MATS_FRENCH[m], data.soldierAnchors.french.length]} castShadow frustumCulled={false} />)}
      {data.soldierGeo.map((g, m) => <instancedMesh key={'br' + m} ref={(r) => { brRefs.current[m] = r }} args={[g, BRITISH_SOLDIER_MATS[m], data.soldierAnchors.british.length]} castShadow frustumCulled={false} />)}
      {/* A generous invisible target round each dock sentry. The guards are tiny on the
          map, and a touch or a click that lands a little off the figure used to do
          nothing at all; now the whole post is clickable. */}
      {DOCK_SENTRIES.map(([su, sv]) => {
        const [sx, sz] = toWorld(su, sv)
        return (
          <mesh
            key={`sentry-${su}-${sv}`}
            position={[sx, heightAtXZ(sx, sz) + 1.3, sz]}
            onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openBritishPortTax() }}
            onPointerOver={() => { document.body.style.cursor = 'pointer' }}
            onPointerOut={() => { document.body.style.cursor = '' }}
          >
            <sphereGeometry args={[3.4, 8, 6]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )
      })}
      {/* The redcoat sentries beside the docks: the customs guards. Clicking one opens the
          story of the British port taxes. */}
      {data.soldierGeo.map((g, m) => (
        <instancedMesh key={'bp' + m} ref={(r) => { brPatrolRefs.current[m] = r }} args={[g, BRITISH_SOLDIER_MATS[m], data.soldierAnchors.britishPatrol.length]} castShadow frustumCulled={false}
          onClick={(e: { stopPropagation: () => void; instanceId?: number }) => {
            const id = e.instanceId
            if (id === undefined) return
            if (!isDockSentry(data.soldierAnchors.britishPatrol[id])) return
            e.stopPropagation()
            openBritishPortTax()
          }}
          onPointerOver={(e: { instanceId?: number }) => {
            const id = e.instanceId
            if (id !== undefined && isDockSentry(data.soldierAnchors.britishPatrol[id])) document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        />
      ))}
      {/* The line of redcoats in Massachusetts: clicking any of them opens the story of the
          British troops. */}
      {data.soldierGeo.map((g, m) => (
        <instancedMesh key={'bm' + m} ref={(r) => { brMassRefs.current[m] = r }} args={[g, BRITISH_SOLDIER_MATS[m], data.soldierAnchors.britishPatrolMass.length]} castShadow frustumCulled={false}
          onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openBritishTroops() }}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        />
      ))}
      {data.cannonGeo.map((g, m) => (
        <instancedMesh key={'cn' + m} args={[g, CANNON_MATS[m], data.cannonAnchors.length]} castShadow frustumCulled={false}
          onClick={(e: { stopPropagation: () => void; instanceId?: number }) => {
            // The gun standing in the middle of the Massachusetts redcoat line belongs to
            // that garrison, and opens the same story as the soldiers around it.
            const id = e.instanceId
            if (id === undefined) return
            const { x: cx, z: cz } = data.cannonAnchors[id]
            const [mx, mz] = toWorld(0.6870, 0.3695)
            if (Math.hypot(cx - mx, cz - mz) > 4) return
            e.stopPropagation()
            openBritishTroops()
          }}
          onPointerOver={(e: { instanceId?: number }) => {
            const id = e.instanceId
            if (id === undefined) return
            const { x: cx, z: cz } = data.cannonAnchors[id]
            const [mx, mz] = toWorld(0.6870, 0.3695)
            if (Math.hypot(cx - mx, cz - mz) <= 4) document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => { document.body.style.cursor = '' }}
          ref={(mesh) => {
            if (!mesh) return
            data.cannonAnchors.forEach((c, i) => {
              const o = tmp.o
              o.position.set(c.x, heightAtXZ(c.x, c.z) - 0.1, c.z)
              o.rotation.set(0, c.yaw, 0)
              o.scale.setScalar(c.scale ?? 1)
              o.updateMatrix()
              mesh.setMatrixAt(i, o.matrix)
            })
            mesh.instanceMatrix.needsUpdate = true
          }} />
      ))}
      {data.navyGeo.map((g, m) => (
        <instancedMesh
          key={'n' + m}
          ref={(r) => { navyRefs.current[m] = r }}
          args={[g, SHIP_MATS[m], navy.length]}
          castShadow
          frustumCulled={false}
          onClick={(e: { stopPropagation: () => void; instanceId?: number }) => {
            // Only the ship moored past the Spanish settlement's dock opens the ports' story.
            const s = navy[e.instanceId ?? -1]
            if (!s?.port) return
            e.stopPropagation()
            openSpanishPorts()
          }}
          onPointerMove={(e: { instanceId?: number }) => {
            const s = navy[e.instanceId ?? -1]
            document.body.style.cursor = s?.port ? 'pointer' : ''
          }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        />
      ))}
      {data.merGeo.map((g, m) => <instancedMesh key={'m' + m} ref={(r) => { merRefs.current[m] = r }} args={[g, SHIP_MATS[m], mer.length]} castShadow frustumCulled={false} />)}
      {data.pirateGeo.map((g, m) => (
        <instancedMesh
          key={'p' + m}
          ref={(r) => { pirateRefs.current[m] = r }}
          args={[g, PIRATE_MATS[m], pirates.length]}
          castShadow
          frustumCulled={false}
          onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openPrivateer() }}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        />
      ))}
    </group>
  )
}
void COLONIES
