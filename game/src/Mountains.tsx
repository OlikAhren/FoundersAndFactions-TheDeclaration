// Old-map mountain glyphs: faceted grey-brown rock peaks marching along the Appalachian
// RIDGE in staggered rows, like the engraved ranges on the antique map. One InstancedMesh.
import * as THREE from 'three'
import { useMemo } from 'react'
import { heightAt, isLandAt, inlandAt, colonyIndexAt, toWorld, mulberry32 } from './terrain'
import { RIDGE, MAP_W } from './mapGeometry'
import { inBritRibbon } from './britRibbon'
import { territoryWords, clearOfTerritory } from './territory'

export const MOUNTAIN_COUNT = 240
/** The western range: a second rocky chain out on the far side of the continent. */
export const WEST_MOUNTAIN_COUNT = 380
/** The snowy range along the top of the map: far fewer peaks than the mountain ranges. */
export const NORTH_MOUNTAIN_COUNT = 190
/**
 * The crest of the northern range, in sheet space: a band across the top of the map, above the
 * Great Lakes and the northern colonies.
 */
export const NORTH_RIDGE: [number, number][] = (() => {
  const pts: [number, number][] = []
  for (let i = 0; i <= 12; i++) {
    const u = -1.15 + (i / 12) * 1.95
    const v = 0.10 + 0.05 * Math.sin(u * 5.1 + 0.6) + 0.025 * Math.sin(u * 11.7 + 2.0)
    pts.push([u, v])
  }
  return pts
})()
/**
 * The crest of the western range, in sheet space: a north-south chain well west of the
 * "British Territory" lettering, with a slow wander so it is not a ruled line. It runs from the
 * far north of the map down to the Mexican coast.
 */
export const WEST_RIDGE: [number, number][] = (() => {
  const pts: [number, number][] = []
  for (let i = 0; i <= 18; i++) {
    const v = -0.19 + (i / 18) * 1.06
    const u = -0.80 + 0.09 * Math.sin(v * 7.3 + 0.8) + 0.04 * Math.sin(v * 15.1 + 1.7)
    pts.push([u, v])
  }
  return pts
})()
// Five staggered rows across a band centred on RIDGE. Row offsets are fractions (-1..1) of the local
// half-width, which itself wanders between HALF_MIN and HALF_MAX sheet units (0.06-0.10 either side),
// so the range has irregular width instead of reading as a line.
/**
 * The Alamo stands on the western coast, so the rocky range crowds in behind it. A small bite is
 * taken out of the peaks just north of the mission, in world units: the centre of the hollow and
 * its radius.
 */
const ALAMO_HOLLOW = { x: -344, z: 227, r: 56 }

const ROWS = [-1, -0.45, 0.45, 1]
const HALF_MIN = 0.06, HALF_MAX = 0.10
const MIN_H = 4, MAX_H = 9 // world units tall

/**
 * A rocky peak: a 5- or 6-sided pyramid with a jittered apex and a pinched, uneven rim so
 * no two faces are alike. Non-indexed -> every face has its own normal (flat shading).
 * Base on y = 0, unit height, roughly unit width.
 */
function makePeakGeometry(sides: number, seed: number): THREE.BufferGeometry {
  const rand = mulberry32(seed)
  const ring: [number, number, number][] = []
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + (rand() - 0.5) * 0.35
    const r = 0.5 * (0.8 + rand() * 0.4)
    ring.push([Math.cos(a) * r, 0, Math.sin(a) * r])
  }
  const apex: [number, number, number] = [(rand() - 0.5) * 0.16, 1, (rand() - 0.5) * 0.16]
  const tris: number[][] = []
  for (let i = 0; i < sides; i++) {
    tris.push(ring[i], ring[(i + 1) % sides], apex)
    // The underside is never seen, but keep the solid closed for shadow casting.
    tris.push(ring[(i + 1) % sides], ring[i], [0, 0, 0])
  }
  const pos = new Float32Array(tris.length * 3)
  tris.forEach((p, i) => pos.set(p, i * 3))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

/** Where a rocky peak stands, in world units, so other props can keep off its ground. */
export interface PeakSpot { x: number; z: number; w: number; h: number }

let peakCache: { matrices: THREE.Matrix4[]; snowMatrices: THREE.Matrix4[]; spots: PeakSpot[] } | null = null

/**
 * The peaks, built once and shared: the mountains draw them, and the camp round the Alamo
 * reads their positions so it never stands a teepee inside a rock.
 */
function buildPeaks() {
  const matrices: THREE.Matrix4[] = []
  const snowMatrices: THREE.Matrix4[] = []
  const spots: PeakSpot[] = []
  const dummy = new THREE.Object3D()
  // The "French Territory" / "Spanish Territory" lettering lies flat on the ground: no peak may
  // stand on it, and none may hide behind the flag that goes with it.
  const territory = territoryWords()

  // Walk one crest, dropping peaks along it: the Appalachian chain, the western range and the
  // snowy range along the top of the map.
  const placeRange = (crest: [number, number][], want: number, seed: number, halfMin: number, halfMax: number, out: THREE.Matrix4[]) => {
    const r = mulberry32(seed)
    const segLen: number[] = []
    let total = 0
    for (let i = 0; i < crest.length - 1; i++) {
      const l = Math.hypot(crest[i + 1][0] - crest[i][0], crest[i + 1][1] - crest[i][1])
      segLen.push(l); total += l
    }
    if (total <= 0) return
    const perRow = Math.ceil(want / ROWS.length)
    const attempts = perRow * ROWS.length * 3
    for (let k = 0; k < attempts; k++) {
      const row = k % ROWS.length
      const idxInRow = Math.floor(k / ROWS.length)
      // Position along the crest: even spacing + jitter, odd rows shifted half a step (staggered).
      const along = (idxInRow + 0.5 + (row % 2 ? 0.5 : 0) + (r() - 0.5) * 0.9) / (perRow * 1.0)
      let s = Math.max(0, Math.min(total - 1e-6, (along % 1) * total))
      const sFrac = s / total
      let i = 0
      while (s > segLen[i]) { s -= segLen[i]; i++ }
      const t = s / segLen[i]
      const [ax, ay] = crest[i], [bx, by] = crest[i + 1]
      const tx = bx - ax, ty = by - ay
      const tl = Math.hypot(tx, ty)
      const px = -ty / tl, py = tx / tl // unit normal to the crest (sheet space)
      // Local half-width: a slow sine wandens between halfMin and halfMax along the crest.
      const half = halfMin + (halfMax - halfMin) * (0.5 + 0.5 * Math.sin(sFrac * 23 + 1.3) * Math.cos(sFrac * 9))
      const off = ROWS[row] * half + (r() - 0.5) * 0.03
      const u = ax + tx * t + px * off
      const v = ay + ty * t + py * off
      // Height varies along the range (slow swell) and is taller toward the centre line.
      const swell = 0.5 + 0.5 * Math.sin(sFrac * 17 + 0.4)
      const centre = 1 - Math.min(1, Math.abs(off) / halfMax) * 0.5
      const q = Math.min(1, Math.max(0, 0.15 + 0.45 * swell * centre + 0.4 * r()))
      const h = MIN_H + q * (MAX_H - MIN_H)
      const w = h * (0.9 + r() * 0.6)
      const reach = (w * 0.5) / MAP_W + 0.004 // sheet-u footprint radius plus a small margin
      // Must be land, off the beach, and clear of every colony polygon (centre + 4 footprint points):
      // the range never covers a colony.
      if (!isLandAt(u, v) || inlandAt(u, v) < 5) continue
      if (colonyIndexAt(u, v) >= 0 || colonyIndexAt(u + reach, v) >= 0 || colonyIndexAt(u - reach, v) >= 0 ||
          colonyIndexAt(u, v + reach * 0.5) >= 0 || colonyIndexAt(u, v - reach * 0.5) >= 0) continue
      const [wx, wz] = toWorld(u, v)
      // ...and none stands in the hollow just north of the Alamo.
      if (Math.hypot(wx - ALAMO_HOLLOW.x, wz - ALAMO_HOLLOW.z) < ALAMO_HOLLOW.r) continue
      // Peaks never stand in the "British Territory" lettering.
      if (inBritRibbon(wx, wz, 9)) continue
      // ...nor on the French or Spanish territory words, or on their flags.
      if (!clearOfTerritory(wx, wz, territory, 4)) continue
      spots.push({ x: wx, z: wz, w, h })
      dummy.position.set(wx, heightAt(u, v) - 0.15, wz)
      dummy.rotation.set(0, r() * Math.PI * 2, 0)
      dummy.scale.set(w, h, w * (0.8 + r() * 0.4))
      dummy.updateMatrix()
      out.push(dummy.matrix.clone())
    }
  }
  placeRange(RIDGE, MOUNTAIN_COUNT, 1776, HALF_MIN, HALF_MAX, matrices)
  // The western range: the same rocky peaks, twice as wide, reaching further left.
  placeRange(WEST_RIDGE, WEST_MOUNTAIN_COUNT, 8842, 0.10, 0.17, matrices)
  // The snowy range along the top of the map: fewer peaks, and white with snow.
  placeRange(NORTH_RIDGE, NORTH_MOUNTAIN_COUNT, 5150, 0.05, 0.095, snowMatrices)
  const built = { geometry: makePeakGeometry(6, 1776), matrices, snowMatrices, spots }
  peakCache = built
  return built
}

/** Where the rocky peaks stand, so other props can keep off their ground. */
export function peakSpots(): PeakSpot[] {
  if (!peakCache) buildPeaks()
  return peakCache!.spots
}

export default function Mountains() {
  const { geometry, matrices, snowMatrices } = useMemo(() => buildPeaks(), [])

  return (
    <group>
      <instancedMesh
        args={[geometry, undefined, matrices.length]}
        castShadow
        receiveShadow
        ref={(mesh) => {
          if (!mesh) return
          matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
          mesh.instanceMatrix.needsUpdate = true
          mesh.computeBoundingSphere()
        }}
      >
        <meshStandardMaterial color="#9d8c70" roughness={0.97} metalness={0} flatShading />
      </instancedMesh>
      <instancedMesh
        args={[geometry, undefined, snowMatrices.length]}
        castShadow
        receiveShadow
        ref={(mesh) => {
          if (!mesh) return
          snowMatrices.forEach((m, i) => mesh.setMatrixAt(i, m))
          mesh.instanceMatrix.needsUpdate = true
          mesh.computeBoundingSphere()
        }}
      >
        <meshStandardMaterial color="#e9eff5" roughness={0.86} metalness={0} flatShading />
      </instancedMesh>
    </group>
  )
}
