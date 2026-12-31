// Label + state-house layout, computed once and shared by MapLabels and StateHouses.
//
// For each colony we find the "pole of inaccessibility" (the interior point farthest from
// the border) with a rasterised distance transform, then fit the colony's full name
// inside the inscribed circle, then keep the state house clear of the title.
import { COLONY_SHAPES, toWorld, toSheet, colonyIndexAt, distanceTransform, pointInRing, type Pt } from './terrain'
import { COLONIES } from './mapGeometry'

export const HOUSE_R = 6.4 // footprint radius of the small-colony state houses (unchanged size), world units
export const BIG_HOUSE_R = 10 // houses are now twice as large, except in the small colonies below
export const GRAND_HOUSE_R = 14 // Independence Hall (Pennsylvania), doubled
/** Colonies whose state house keeps its original size (they are too small for a doubled one). */
export const SMALL_HOUSE_COLONIES = new Set(['Rhode Island', 'Connecticut', 'Delaware'])
/** New Jersey was halved on request (back to the original size). */
const HALVED = new Set(['New Jersey'])
/** Owner-requested shrink of individual houses (NH 25% smaller, Massachusetts 55% of its original size,
 *  Maryland three-quarters, Pennsylvania 15% smaller). */
const HOUSE_SHRINK: Record<string, number> = { 'New Hampshire': 0.75, Massachusetts: 0.45, Maryland: 0.75, Pennsylvania: 0.85, 'New York': 0.75 }
export const houseRadius = (name: string) => (name === 'Pennsylvania' ? GRAND_HOUSE_R : SMALL_HOUSE_COLONIES.has(name) || HALVED.has(name) ? HOUSE_R : BIG_HOUSE_R) * (HOUSE_SHRINK[name] ?? 1)
/** Size multiplier of a state house relative to the previous (pre-doubling) size. */
export const houseSizeMul = (name: string) => (SMALL_HOUSE_COLONIES.has(name) || HALVED.has(name) ? 1 : 2) * (HOUSE_SHRINK[name] ?? 1)

/** Hand-set label centres (sheet space) and widths. A house override puts the state house at that sheet point. */
const LABEL_OVERRIDE: Record<string, { u: number; v: number; width: number }> = {
  // The word sits level with where the postal riders stood before they moved north-east.
  Massachusetts: { u: 0.687, v: 0.3760, width: 24 },
  Connecticut: { u: 0.6885, v: 0.4065, width: 20 }, // two points smaller again, a little west and a little south
  // Pinned where it sat, now set on two lines and four points bigger.
  'New Jersey': { u: 0.6170, v: 0.4436, width: 19 }, // one point smaller again, a little to the right
  // Rhode Island's wedge is tiny, so the name is set on two lines and is allowed to overhang
  // the coast a little; it sits south-west of the state house, clear of Massachusetts.
  'Rhode Island': { u: 0.762, v: 0.392, width: 10.4 },
  // Pinned where the automatic fit put them, so the moved state houses sit above the names.
  Pennsylvania: { u: 0.497, v: 0.4675, width: 48 }, // a little further north, towards the flag
  Delaware: { u: 0.617, v: 0.4965, width: 15 }, // a little further south
  Maryland: { u: 0.535, v: 0.5155, width: 28 }, // moved down a little at the owner's request
  Virginia: { u: 0.471, v: 0.565, width: 48 },
  'North Carolina': { u: 0.508, v: 0.6410, width: 48 }, // a little further south
  Georgia: { u: 0.310, v: 0.748, width: 41 },
  'South Carolina': { u: 0.44, v: 0.7110, width: 40 }, // a little further south
  'New York': { u: 0.565, v: 0.4043, width: 28 }, // a little further south
}
/** Small owner-requested nudges for labels that are placed automatically (world units; +x is east/right). */
const LABEL_SHIFT: Record<string, { dx?: number; dz?: number }> = {
  'New Hampshire': { dx: 2, dz: -9 },
}
/** State houses sit NORTH of the label, so the text stays readable below. */
const HOUSE_OVERRIDE: Record<string, { u: number; v: number }> = {
  'New Hampshire': { u: 0.680, v: 0.320 }, // middle-top of the state, west of the capital
  Massachusetts: { u: 0.7509, v: 0.3590 }, // Boston, moved north-east
  'New York': { u: 0.608, v: 0.387 }, // up where the name used to be
  'New Jersey': { u: 0.6335, v: 0.4577 }, // a little west of Perth Amboy, moved north and a touch further up and left
  Pennsylvania: { u: 0.492, v: 0.438 }, // top-left of the colony
  Delaware: { u: 0.598, v: 0.4825 }, // top-left, just above the name
  Maryland: { u: 0.525, v: 0.4975 }, // top-left of the colony
  Virginia: { u: 0.470, v: 0.538 }, // centred above the name
  'North Carolina': { u: 0.560, v: 0.614 }, // up and a little west
  Georgia: { u: 0.298, v: 0.725 }, // centred above the name
  Connecticut: { u: 0.7134, v: 0.3915 }, // moved slightly north-east, and east to sit above the riders
  'Rhode Island': { u: 0.783, v: 0.3795 },
}

const GRID = 128 // the local rasterisation grid per colony
const PAD = 2 // empty cells around the shape so the border cells have distance 0
const FIT = 0.9 // label width and height <= 2 * inscribedRadius * FIT
const OVERHANG = 1.15 // small colonies may overhang the polygon by up to 15%
const MIN_W = 9 // legibility floor for the label width, world units
/** Per-colony label overrides: Rhode Island's wedge is tiny, so its name gets a larger floor and overhang. */
const MIN_W_FOR: Record<string, number> = { 'Rhode Island': 11, Massachusetts: 30, Connecticut: 22 }
const OVERHANG_FOR: Record<string, number> = { 'Rhode Island': 1.6, Massachusetts: 1.35, Connecticut: 1.35 }
const MAX_W = 48 // and a cap so big colonies do not get billboard-sized names (colonies are ~45% bigger now)

export interface Candidate { x: number; z: number; r: number } // world position + inscribed radius (world units)

export interface LabelPlacement {
  name: string
  x: number
  z: number
  width: number
  height: number
  r: number
  candidates: Candidate[]
}
export interface HousePlacement { name: string; x: number; z: number; radius: number; grand: boolean }
export interface Layout { labels: LabelPlacement[]; houses: HousePlacement[] }

/** Text aspect ratio (width / height) for the label texture; supplied by the label renderer. */
export type AspectFn = (name: string) => number

/** Top-8 inscribed-circle candidates of one colony (world coordinates). */
function poleCandidates(ci: number): Candidate[] {
  const shape = COLONY_SHAPES[ci]
  const rings: Pt[][] = shape.rings.map((r) => r.map(([u, v]) => toWorld(u, v)))
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
  for (const r of rings) for (const [x, z] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
  // One uniform cell size so distances in cells convert to world units with a single factor.
  const cell = Math.max(x1 - x0, z1 - z0) / (GRID - 2 * PAD)
  const inside = new Uint8Array(GRID * GRID)
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const x = x0 + (gx - PAD + 0.5) * cell, z = z0 + (gy - PAD + 0.5) * cell
      for (const r of rings) if (pointInRing(x, z, r)) { inside[gy * GRID + gx] = 1; break }
    }
  }
  // Chamfer distance to the nearest outside cell, in cells. Its maximum is the pole.
  const dist = distanceTransform(inside, GRID, GRID)
  // Greedy top-8: highest distance first, rejecting cells within half a radius of an accepted one
  // so the candidates are genuinely different spots, not a cluster around the same peak.
  const order: number[] = []
  for (let i = 0; i < dist.length; i++) if (dist[i] > 0.5) order.push(i)
  order.sort((a, b) => dist[b] - dist[a])
  const out: Candidate[] = []
  for (const i of order) {
    const x = x0 + ((i % GRID) - PAD + 0.5) * cell, z = z0 + (((i / GRID) | 0) - PAD + 0.5) * cell
    const r = dist[i] * cell
    if (out.every((c) => Math.hypot(c.x - x, c.z - z) > Math.max(c.r, r) * 0.5)) out.push({ x, z, r })
    if (out.length >= 8) break
  }
  return out
}

/** Distance from a point to an axis-aligned rectangle (0 when inside). */
function rectDist(px: number, pz: number, cx: number, cz: number, hw: number, hh: number) {
  const dx = Math.max(Math.abs(px - cx) - hw, 0), dz = Math.max(Math.abs(pz - cz) - hh, 0)
  return Math.hypot(dx, dz)
}
const rectsOverlap = (ax: number, az: number, aw: number, ah: number, bx: number, bz: number, bw: number, bh: number, pad = 0.6) =>
  Math.abs(ax - bx) < (aw + bw) / 2 + pad && Math.abs(az - bz) < (ah + bh) / 2 + pad

/**
 * Size rule for a label of text aspect `aspect` in an inscribed circle of radius r:
 *   width, height <= 2 r * 0.9     (the full name fits inside the polygon)
 * Small colonies whose fitted width would fall under the legibility floor may overhang
 * the polygon by up to 15% (width <= 2 r * 1.15) - the text is never truncated.
 */
export function fitLabel(r: number, aspect: number): { width: number; height: number } {
  const lim = 2 * r * FIT
  let width = Math.min(lim, lim * aspect, MAX_W) // height = width / aspect <= lim
  if (width < MIN_W) width = Math.min(MIN_W, 2 * r * OVERHANG, 2 * r * OVERHANG * aspect)
  return { width, height: width / aspect }
}

const WORLD_RINGS: Pt[][][] = COLONY_SHAPES.map((sh) => sh.rings.map((r) => r.map(([u, v]) => toWorld(u, v))))
// Membership comes from the shared label grid (terrain.ts), so labels, houses, riders and the tint agree.
const insideColony = (ci: number, x: number, z: number) => { const [u, v] = toSheet(x, z); return colonyIndexAt(u, v) === ci }

/**
 * Widest label of text aspect `aspect` (height = width / aspect) centred at (cx, cz) whose whole
 * rectangle lies inside colony `ci`'s outline. A rectangle is inside when 28 points around its
 * perimeter plus its centre line are all inside (the outlines are smooth enough that this is exact
 * to a fraction of a unit). Binary search over the width; the result is capped at MAX_W.
 */
function rectFitWidth(ci: number, cx: number, cz: number, aspect: number): number {
  const ok = (w: number) => {
    const hw = w / 2, hh = w / aspect / 2
    for (let k = 0; k <= 8; k++) {
      const fx = -1 + (k / 4), fz = -1 + (k / 4)
      if (!insideColony(ci, cx + fx * hw, cz - hh) || !insideColony(ci, cx + fx * hw, cz + hh) ||
          !insideColony(ci, cx + fx * hw, cz) || !insideColony(ci, cx - hw, cz + fz * hh) ||
          !insideColony(ci, cx + hw, cz + fz * hh)) return false
    }
    return true
  }
  let lo = 0, hi = MAX_W
  if (ok(hi)) return hi
  for (let it = 0; it < 14; it++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid }
  return lo
}

/**
 * The 1776 seat of government (COLONIES[].capital) in world space. If it is not inside its own colony's
 * outline (or is within 1.5 units of the border/shore), it is moved to the nearest interior point:
 * a spiral search outward for the closest cell of the colony's own label region that is >= 2 units
 * from every edge of the colony.
 */
export function capitalSeat(ci: number): Pt {
  const c = COLONIES[ci]
  const [cx, cz] = toWorld(c.capital.u, c.capital.v)
  const clear = (x: number, z: number) => {
    if (!insideColony(ci, x, z)) return false
    for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (!insideColony(ci, x + dx, z + dz)) return false
    return true
  }
  if (clear(cx, cz)) return [cx, cz]
  for (let r = 0.5; r < 60; r += 0.5) {
    const n = Math.max(8, Math.round(r * 6))
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r
      if (clear(x, z)) return [x, z]
    }
  }
  return [cx, cz]
}

let cached: Layout | null = null
/** Where a colony's state house stands, in world units. */
export function housePosition(name: string): { x: number; z: number; radius: number } {
  const h = getLayout(() => 6).houses.find((q) => q.name === name)
  return h ? { x: h.x, z: h.z, radius: h.radius } : { x: 0, z: 0, radius: 0 }
}

export function getLayout(aspectOf: AspectFn): Layout {
  if (cached) return cached
  const houses: HousePlacement[] = COLONIES.map((c, ci) => {
    const ho = HOUSE_OVERRIDE[c.name]
    const [x, z] = ho ? toWorld(ho.u, ho.v) : capitalSeat(ci)
    return { name: c.name, x, z, radius: houseRadius(c.name), grand: c.name === 'Pennsylvania' }
  })
  const labels: LabelPlacement[] = []
  const placed: LabelPlacement[] = [] // in placement order (labels[] is indexed by colony)
  // Place small colonies first: they have the fewest options.
  const order = COLONY_SHAPES.map((_, i) => i).sort((a, b) => {
    const ra = poleCandidates(a)[0]?.r ?? 0, rb = poleCandidates(b)[0]?.r ?? 0
    return ra - rb
  })
  for (const ci of order) {
    const name = COLONY_SHAPES[ci].name
    const house = houses[ci]
    const aspect = aspectOf(name)
    const ov = LABEL_OVERRIDE[name]
    if (ov) {
      const [ox, oz] = toWorld(ov.u, ov.v)
      const lp = { name, x: ox, z: oz, width: ov.width, height: ov.width / aspect, r: 0, candidates: [] as Candidate[] }
      labels[ci] = lp
      placed.push(lp)
      continue
    }
    // Candidate centres: the inscribed-circle poles plus a coarse lattice of interior points.
    // A long name wants a long, thin spot, which the circle poles do not always find.
    const cands = poleCandidates(ci)
    {
      const rs = WORLD_RINGS[ci].flat()
      const bx0 = Math.min(...rs.map((p) => p[0])), bx1 = Math.max(...rs.map((p) => p[0]))
      const bz0 = Math.min(...rs.map((p) => p[1])), bz1 = Math.max(...rs.map((p) => p[1]))
      for (let gz = 1; gz < 10; gz++) for (let gx = 1; gx < 14; gx++) {
        const x = bx0 + ((bx1 - bx0) * gx) / 14, z = bz0 + ((bz1 - bz0) * gz) / 10
        if (insideColony(ci, x, z)) cands.push({ x, z, r: 0 })
      }
    }
    // Per-colony fit helper: polygon-true rectangle fit, falling back to the legibility overhang rule.
    const fitFor = (cix: number, c: Candidate, asp: number) => {
      let width = rectFitWidth(cix, c.x, c.z, asp)
      const minW = MIN_W_FOR[name] ?? MIN_W, over = OVERHANG_FOR[name] ?? OVERHANG
      if (width < minW) width = Math.max(width, Math.min(minW, 2 * Math.max(c.r, 0.01) * over * asp, 2 * Math.max(c.r, 0.01) * over))
      return { width, height: width / asp }
    }
    // A candidate is acceptable if the label (a) keeps the house clear: centre distance
    // >= house radius + label half width, then relaxed to true rectangle clearance, and
    // (b) does not overlap any label already placed.
    const test = (c: Candidate, strict: boolean) => {
      const { width, height } = fitFor(ci, c, aspect)
      if (strict) { if (Math.hypot(c.x - house.x, c.z - house.z) < house.radius + width / 2) return null }
      else if (rectDist(house.x, house.z, c.x, c.z, width / 2, height / 2) < house.radius + 0.4) return null
      for (const o of placed) if (rectsOverlap(c.x, c.z, width, height, o.x, o.z, o.width, o.height)) return null
      return { width, height }
    }
    let pick: { c: Candidate; width: number; height: number } | null = null
    for (const strict of [true, false]) {
      // Take the acceptable candidate that gives the largest label (the first on ties).
      for (const c of cands) {
        const t = test(c, strict)
        if (t && (!pick || t.width > pick.width + 0.01)) pick = { c, ...t }
      }
      if (pick) break
    }
    if (!pick) {
      // Every candidate is blocked: keep the best one and shrink the text until it clears the house
      // (the name is scaled, never cut).
      const c = cands[0]
      let { width, height } = fitFor(ci, c, aspect)
      for (let s = 0; s < 8 && rectDist(house.x, house.z, c.x, c.z, width / 2, height / 2) < house.radius + 0.4; s++) { width *= 0.88; height *= 0.88 }
      pick = { c, width, height }
    }
    const lp = { name, x: pick.c.x, z: pick.c.z, width: pick.width, height: pick.height, r: pick.c.r, candidates: cands }
    const sh = LABEL_SHIFT[name]
    if (sh) { lp.x += sh.dx ?? 0; lp.z += sh.dz ?? 0 }
    labels[ci] = lp
    placed.push(lp)
  }
  cached = { labels, houses }
  return cached
}
