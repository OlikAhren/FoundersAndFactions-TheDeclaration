// Terrain model for the colonial map, driven by the land mask (public/landmask.png).
//
// SHEET SPACE: u = 0..1 west->east, v = 0..1 north->south, covering the whole mask.
// WORLD SPACE: x = (u - 0.5) * MAP_W, z = (v - 0.5) * MAP_D (north is -z).
//
// The mask is loaded asynchronously (loadMapField); everything else reads the
// finished field through getMapField() after GameScene has waited for it.
// NOTE: this module deliberately does not import three.js. It holds the mask's numbers and the
// raw canvases; the GPU textures are built in ./textures, which lives in the lazily loaded
// scene chunk. That keeps three.js out of the first-paint bundle.
import { COLONIES, RIDGE, MAP_W, MAP_D, GULF_WEST_RING } from './mapGeometry'

/** Bump when the land mask artwork changes, so browsers fetch the new coastline. */

export { MAP_W, MAP_D }

// --- Height profile (world units) ------------------------------------------
export const SHORE_H = 3.2 // land height right at the shore (the cliff lip)
export const INLAND_H = 3.8 // height ~SHORE_EASE units inland
export const SHORE_EASE = 25 // world units over which SHORE_H eases to INLAND_H
export const SEA_FLOOR = -2.4
export const WATER_Y = -0.6 // the Ocean plane; below the lip so the cliff reads
export const SPINE_H = 1.8 // extra height under the Appalachian RIDGE
export const SPINE_SIGMA = 12 // gaussian half-width of the spine, world units
export const BEACH_W = 3.2 // sandy band width, world units
export const HILL_AMP = 14 // rolling-hill amplitude west of the range (fbm is ~+-0.3, so ~+-4 units); colony plains use ~0.9
export const HILL_MAX_DROP = -1.5 // hills never dig deeper than this below the plain, so no pits reach the water

/** Sheet-u of the Appalachian crest at sheet-v (piecewise linear; clamped past its ends). */
export function ridgeUAt(v: number): number {
  if (v <= RIDGE[0][1]) return RIDGE[0][0]
  for (let i = 0; i < RIDGE.length - 1; i++) {
    const [ua, va] = RIDGE[i], [ub, vb] = RIDGE[i + 1]
    if (v <= vb) return ua + ((ub - ua) * (v - va)) / (vb - va)
  }
  return RIDGE[RIDGE.length - 1][0]
}

// Terrain mesh resolution: cells of ~1.25 world units (MAP_W/GX), square-ish.
export const GX = 680
export const GZ = 577
// The mesh grid reaches well past the sheet on the west (the land continues there, see
// computeHeights), the north, the east and the south, so no pan or zoom shows a bare edge.
// Cells are ~1.7 world units: 2.35 * 310 / 430 in x, 1.35 * 726 / 577 in z.
export const GRID_U0 = -2.05, GRID_U1 = 1.45, GRID_V0 = -0.2, GRID_V1 = 1.15
export const gridU = (i: number) => GRID_U0 + (i / GX) * (GRID_U1 - GRID_U0)
export const gridV = (j: number) => GRID_V0 + (j / GZ) * (GRID_V1 - GRID_V0)

export const toWorld = (u: number, v: number): [number, number] => [(u - 0.5) * MAP_W, (v - 0.5) * MAP_D]
export const toSheet = (x: number, z: number): [number, number] => [x / MAP_W + 0.5, z / MAP_D + 0.5]

export function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Pt = [number, number]

/** Even-odd point-in-ring test. */
export function pointInRing(px: number, pz: number, ring: Pt[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i]
    const [xj, zj] = ring[j]
    if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

/** Distance from a point to a polyline. */
export function distanceToPolyline(px: number, pz: number, line: Pt[]): number {
  let best = Infinity
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i]
    const [bx, bz] = line[i + 1]
    const dx = bx - ax, dz = bz - az
    const len2 = dx * dx + dz * dz
    let t = len2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / len2 : 0
    t = Math.max(0, Math.min(1, t))
    const d = Math.hypot(px - (ax + t * dx), pz - (az + t * dz))
    if (d < best) best = d
  }
  return best
}

/**
 * Chamfer (3-4) distance transform. `inside` is 1 for cells in the shape. The
 * result is, for every inside cell, the distance in CELLS to the nearest
 * outside cell (0 for outside cells). Cells beyond the grid are NOT counted as
 * outside, so callers pad the grid if the shape must not touch the edge.
 *
 * Two raster sweeps propagate distances using the weights 3 (orthogonal) and
 * 4 (diagonal) - integer approximations of 1 and sqrt(2) scaled by 3 - so the
 * error against true Euclidean distance stays under ~8%. We divide by 3 at the end.
 */
export function distanceTransform(inside: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e9
  const d = new Float32Array(w * h)
  for (let i = 0; i < d.length; i++) d[i] = inside[i] ? INF : 0
  // Forward sweep: look at the already-visited W, NW, N and NE neighbours.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      let v = d[i]
      if (v === 0) continue
      if (x > 0) v = Math.min(v, d[i - 1] + 3)
      if (y > 0) {
        v = Math.min(v, d[i - w] + 3)
        if (x > 0) v = Math.min(v, d[i - w - 1] + 4)
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + 4)
      }
      d[i] = v
    }
  }
  // Backward sweep: the mirror image (E, SE, S, SW).
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      let v = d[i]
      if (v === 0) continue
      if (x < w - 1) v = Math.min(v, d[i + 1] + 3)
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 3)
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + 4)
        if (x > 0) v = Math.min(v, d[i + w - 1] + 4)
      }
      d[i] = v
    }
  }
  for (let i = 0; i < d.length; i++) d[i] = d[i] >= INF ? 1e4 : d[i] / 3
  return d
}

// --- Noise (seeded, identical on every load) --------------------------------
function makeNoise(seed: number) {
  const perm = new Uint8Array(512)
  const rand = mulberry32(seed)
  for (let i = 0; i < 256; i++) perm[i] = Math.floor(rand() * 256)
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i]
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const fade = (t: number) => t * t * (3 - 2 * t)
  const grad = (hash: number, x: number, y: number) => {
    const h = hash & 3
    const u = h < 2 ? x : y
    const v = h < 2 ? y : x
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v)
  }
  const noise2 = (x: number, y: number) => {
    const xi = Math.floor(x) & 255, yi = Math.floor(y) & 255
    const xf = x - Math.floor(x), yf = y - Math.floor(y)
    const u = fade(xf), v = fade(yf)
    const aa = perm[perm[xi] + yi], ab = perm[perm[xi] + yi + 1]
    const ba = perm[perm[xi + 1] + yi], bb = perm[perm[xi + 1] + yi + 1]
    return lerp(lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u), lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u), v) * 0.5
  }
  return (x: number, y: number, octaves: number) => {
    let value = 0, amp = 1, freq = 1, norm = 0
    for (let i = 0; i < octaves; i++) {
      value += noise2(x * freq, y * freq) * amp
      norm += amp; amp *= 0.5; freq *= 2.03
    }
    return value / norm
  }
}
export const fbm = makeNoise(20260704)

// --- Colonies in world space ------------------------------------------------
export interface ColonyShape {
  name: string
  group: 'newEngland' | 'middle' | 'southern'
  rings: Pt[][] // sheet space
  bbox: [number, number, number, number] // u0, v0, u1, v1
}
export const COLONY_SHAPES: ColonyShape[] = COLONIES.map((c) => {
  let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity
  for (const r of c.polygons) for (const [u, v] of r) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
  return { name: c.name, group: c.group, rings: c.polygons, bbox: [u0, v0, u1, v1] }
})

// --- Colony label grid -------------------------------------------------------
// One raster of "which colony is here", shared by every consumer (tint, trees, mountains, borders).
// Built from the polygons with a NON-ZERO WINDING test (not even-odd), so a ring that overlaps
// itself, or loops back on itself, can never leave a hole in the fill. Cells that fall in a thin
// gap between two colonies are given to the nearer one (see below), so neighbours meet in exactly
// one shared edge. Cell size is ~0.6 world units.
export const LABEL_W = 520, LABEL_H = 1210 // cells across the sheet (310 / 520, 726 / 1210 world units)

function windingInside(px: number, pz: number, ring: Pt[]): boolean {
  let wn = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[j], [xj, zj] = ring[i]
    if (zi <= pz) { if (zj > pz && (xj - xi) * (pz - zi) - (px - xi) * (zj - zi) > 0) wn++ }
    else if (zj <= pz && (xj - xi) * (pz - zi) - (px - xi) * (zj - zi) < 0) wn--
  }
  return wn !== 0
}

let labelGrid: Int8Array | null = null
export function getColonyLabels(): Int8Array {
  if (labelGrid) return labelGrid
  const g = new Int8Array(LABEL_W * LABEL_H).fill(-1)
  COLONY_SHAPES.forEach((sh, k) => {
    const x0 = Math.max(0, Math.floor(sh.bbox[0] * LABEL_W) - 1), x1 = Math.min(LABEL_W - 1, Math.ceil(sh.bbox[2] * LABEL_W) + 1)
    const y0 = Math.max(0, Math.floor(sh.bbox[1] * LABEL_H) - 1), y1 = Math.min(LABEL_H - 1, Math.ceil(sh.bbox[3] * LABEL_H) + 1)
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (g[y * LABEL_W + x] >= 0) continue // first colony wins an overlap
      const u = (x + 0.5) / LABEL_W, v = (y + 0.5) / LABEL_H
      for (const r of sh.rings) if (windingInside(u, v, r)) { g[y * LABEL_W + x] = k; break }
    }
  })
  // Gap fill: an empty cell with TWO different colonies within R cells is a crack between them;
  // it goes to the nearer. An empty cell near only one colony stays empty, so the outer border
  // is not pushed outward.
  const R = 4
  const src = g.slice()
  for (let y = R; y < LABEL_H - R; y++) for (let x = R; x < LABEL_W - R; x++) {
    if (src[y * LABEL_W + x] >= 0) continue
    let a = -1, ad = 1e9, b = -1
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const l = src[(y + dy) * LABEL_W + x + dx]
      if (l < 0) continue
      const d = dx * dx + dy * dy
      if (d < ad) { if (a >= 0 && a !== l) b = a; ad = d; a = l } else if (l !== a) b = l
    }
    if (a >= 0 && b >= 0) g[y * LABEL_W + x] = a
  }
  // Hole fill: an empty region that does not reach the edge of the sheet and is small (a hole left by
  // printed lettering or a self-touching ring, e.g. inside Massachusetts) takes the colony that
  // surrounds it. Open water (ocean, bays) reaches the sheet edge or is far larger than MAX_HOLE.
  const MAX_HOLE = 2500 // cells (~2000 world units^2)
  const seen = new Uint8Array(g.length)
  const stack: number[] = []
  for (let s0 = 0; s0 < g.length; s0++) {
    if (g[s0] >= 0 || seen[s0]) continue
    const comp: number[] = []
    let touchesEdge = false
    const votes = new Map<number, number>()
    stack.length = 0; stack.push(s0); seen[s0] = 1
    while (stack.length) {
      const i = stack.pop()!
      comp.push(i)
      const x = i % LABEL_W, y = (i / LABEL_W) | 0
      if (x === 0 || y === 0 || x === LABEL_W - 1 || y === LABEL_H - 1) touchesEdge = true
      for (const j of [x > 0 ? i - 1 : -1, x < LABEL_W - 1 ? i + 1 : -1, y > 0 ? i - LABEL_W : -1, y < LABEL_H - 1 ? i + LABEL_W : -1]) {
        if (j < 0) continue
        if (g[j] >= 0) votes.set(g[j], (votes.get(g[j]) ?? 0) + 1)
        else if (!seen[j]) { seen[j] = 1; stack.push(j) }
      }
    }
    if (touchesEdge || comp.length > MAX_HOLE || votes.size === 0) continue
    let k = -1, best = 0 // the colony that borders the hole most
    for (const [c, n] of votes) if (n > best) { best = n; k = c }
    for (const i of comp) g[i] = k
  }
  labelGrid = g
  return g
}

/** Index into COLONY_SHAPES of the colony containing a sheet point, or -1. */
export function colonyIndexAt(u: number, v: number): number {
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return -1
  return getColonyLabels()[Math.floor(v * LABEL_H) * LABEL_W + Math.floor(u * LABEL_W)]
}

/** Where the "Gulf of Mexico" label sits (sheet space): open water south-west of Florida. */
export const GULF_OF_MEXICO_LABEL = { u: 0.272, v: 0.90, width: 64 }

const RIDGE_WORLD: Pt[] = RIDGE.map(([u, v]) => toWorld(u, v))
export const ridgeDistanceWorld = (x: number, z: number) => distanceToPolyline(x, z, RIDGE_WORLD)

// --- The map field ----------------------------------------------------------
export interface MapField {
  W: number
  H: number
  /** 1 = land after compositing (mask + colonies - lakes - stray ocean), per mask pixel */
  land: Uint8Array
  /** world-unit distance from a land pixel to the nearest water (0 on water) */
  inland: Float32Array
  /** world-unit distance from a water pixel to the nearest land (0 on land) */
  offshore: Float32Array
  /** 0..1, per mask pixel: how deep inside a colony (colonies rasterised then blurred), used to keep hills off them */
  colony: Float32Array
  /** the sharp mask canvas and a blurred copy (soft shore gradient for the Ocean shader);
      ./textures turns them into GPU textures */
  maskCanvas: HTMLCanvasElement
  blurCanvas: HTMLCanvasElement
  /** how far offshore each water pixel is, over the band the surf occupies: 1 at the
      water's edge, 0 at the far edge of the band. On a cliff coast the blurred mask's foam
      band is squeezed under the terrain and never shows; this one is measured from the
      distance to the nearest land, so the surf always breaks on the water. */
  surfCanvas: HTMLCanvasElement
  /** blurred canvas marking the ocean (water that reaches the edge of the sheet): 1 in the
      Atlantic and the Gulf, 0 in the lakes. The Ocean shader uses it to crash the surf
      harder on the sea coasts and leave the lakes alone. */
  oceanCanvas: HTMLCanvasElement
  /** the same ocean test at its sharpest: 1 per water pixel that reaches the edge of the
      sheet (the Atlantic, the Gulf, the bays), 0 in the lakes. */
  ocean: Uint8Array
  /** terrain heights on the (GX+1) x (GZ+1) vertex grid */
  heights: Float32Array
}

let field: MapField | null = null
let loading: Promise<MapField> | null = null

export function getMapField(): MapField {
  if (!field) throw new Error('map field not loaded yet')
  return field
}

/** Load public/landmask.png (via BASE_URL: the site lives under a Pages sub-path) and build the field. */
export function loadMapField(): Promise<MapField> {
  if (!loading) {
    loading = new Promise<MapField>((resolve, reject) => {
      const img = new Image()
      img.onload = () => {
        try {
          field = buildField(img)
          resolve(field)
        } catch (e) { reject(e) }
      }
      img.onerror = () => reject(new Error('landmask.png failed to load'))
      // Fetch the artwork with no-store and hand the image a blob URL: the coastline changes
      // often, and a cached copy would silently show the old shore.
      fetch(import.meta.env.BASE_URL + 'landmask.png', { cache: 'no-store' })
        .then((res) => {
          if (!res.ok) throw new Error('landmask.png failed to load')
          return res.blob()
        })
        .then((blob) => { img.src = URL.createObjectURL(blob) })
        .catch(() => reject(new Error('landmask.png failed to load')))
    })
  }
  return loading
}

function ringPath(ctx: CanvasRenderingContext2D, ring: Pt[], W: number, H: number) {
  ring.forEach(([u, v], i) => (i ? ctx.lineTo(u * W, v * H) : ctx.moveTo(u * W, v * H)))
  ctx.closePath()
}

function buildField(img: HTMLImageElement): MapField {
  const W = img.width, H = img.height
  const mk = () => {
    const c = document.createElement('canvas')
    c.width = W; c.height = H
    return c
  }

  // 1. The mask itself: white = land, black = water (ocean, bays and every lake). It is
  //    used exactly as supplied, so the coastline follows it everywhere.
  const comp = mk()
  const ctx = comp.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H)
  ctx.drawImage(img, 0, 0)
  const px = ctx.getImageData(0, 0, W, H).data
  const land = new Uint8Array(W * H)
  for (let i = 0; i < land.length; i++) land[i] = px[i * 4] > 127 ? 1 : 0

  // 2. Keep only the largest connected land mass. The source mask carries a separate
  //    strip of white along its east edge (beyond the Atlantic) that is not part of
  //    the continent, and it would otherwise turn the Atlantic into a lake.
  const label = new Int32Array(W * H)
  const stack = new Int32Array(W * H)
  const sizes: number[] = [0]
  for (let s = 0; s < land.length; s++) {
    if (!land[s] || label[s]) continue
    const id = sizes.length
    let sp = 0, size = 0
    stack[sp++] = s; label[s] = id
    while (sp) {
      const i = stack[--sp]
      size++
      const x = i % W, y = (i / W) | 0
      if (x > 0 && land[i - 1] && !label[i - 1]) { label[i - 1] = id; stack[sp++] = i - 1 }
      if (x < W - 1 && land[i + 1] && !label[i + 1]) { label[i + 1] = id; stack[sp++] = i + 1 }
      if (y > 0 && land[i - W] && !label[i - W]) { label[i - W] = id; stack[sp++] = i - W }
      if (y < H - 1 && land[i + W] && !label[i + W]) { label[i + W] = id; stack[sp++] = i + W }
    }
    sizes.push(size)
  }
  let largest = 1
  for (let k = 1; k < sizes.length; k++) if (sizes[k] > sizes[largest]) largest = k
  for (let i = 0; i < land.length; i++) if (land[i] && label[i] !== largest) land[i] = 0

  // 2b. Ocean or lake? Flood fill the water inwards from the edge of the sheet: water that
  //     reaches the edge is the sea (the Atlantic, the Gulf, the bays), water that does not
  //     is a lake. The Great Lakes are left untouched by the surf on the sea coasts.
  // The band of surf along the water's edge, from the distance to the nearest land: the
  // foam is brightest at the shore and fades out over a few world units of water.
  const ocean = new Uint8Array(W * H)
  {
    const stack: number[] = []
    const push = (i: number) => { if (!land[i] && !ocean[i]) { ocean[i] = 1; stack.push(i) } }
    for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x) }
    for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1) }
    while (stack.length) {
      const i = stack.pop() as number
      const x = i % W, y = (i / W) | 0
      if (x > 0) push(i - 1)
      if (x < W - 1) push(i + 1)
      if (y > 0) push(i - W)
      if (y < H - 1) push(i + W)
    }
  }

  // 3. Colony membership, blurred: 1 deep inside a colony, ~0.5 on its border, 0 outside.
  const cc = mk()
  const cctx = cc.getContext('2d', { willReadFrequently: true })!
  cctx.fillStyle = '#000'; cctx.fillRect(0, 0, W, H)
  cctx.filter = 'blur(5px)'
  cctx.fillStyle = '#fff'
  for (const s of COLONY_SHAPES) for (const r of s.rings) { cctx.beginPath(); ringPath(cctx, r, W, H); cctx.fill() }
  const colPx = cctx.getImageData(0, 0, W, H).data
  const colony = new Float32Array(W * H)
  for (let i = 0; i < colony.length; i++) colony[i] = colPx[i * 4] / 255

  // 4. Distance fields, converted from pixels to world units (MAP_W / W per pixel).
  const unit = MAP_W / W
  const inland = distanceTransform(land, W, H)
  const water = new Uint8Array(W * H)
  for (let i = 0; i < water.length; i++) water[i] = land[i] ? 0 : 1
  const offshore = distanceTransform(water, W, H)
  for (let i = 0; i < inland.length; i++) { inland[i] *= unit; offshore[i] *= unit }

  // 5. Textures (flipY = false so the top image row, north, is v = 0).
  const out = mk()
  const octx = out.getContext('2d')!
  const id = octx.createImageData(W, H)
  for (let i = 0; i < land.length; i++) {
    const v = land[i] ? 255 : 0
    id.data[i * 4] = v; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255
  }
  octx.putImageData(id, 0, 0)
  const blur = mk()
  const bctx = blur.getContext('2d')!
  bctx.filter = 'blur(9px)'
  bctx.drawImage(out, 0, 0)
  // The ocean mask, blurred so it fades inland from the shore.
  const oc = mk()
  const octx2 = oc.getContext('2d')!
  const oid = octx2.createImageData(W, H)
  for (let i = 0; i < ocean.length; i++) {
    const v = ocean[i] ? 255 : 0
    oid.data[i * 4] = v; oid.data[i * 4 + 1] = v; oid.data[i * 4 + 2] = v; oid.data[i * 4 + 3] = 255
  }
  octx2.putImageData(oid, 0, 0)
  const oblur = mk()
  const obctx = oblur.getContext('2d')!
  obctx.filter = 'blur(14px)'
  obctx.drawImage(oc, 0, 0)
  // How far offshore each water pixel is, over the narrow band the surf occupies: 1 at
  // the water's edge, 0 a few world units out. The blurred mask cannot give this on a
  // cliff coast, where the shore changes from water to land within a pixel or two and
  // the whole gradient is squeezed under the terrain. This is measured from the distance to
  // the nearest land, so the waves always break on the water.
  //
  // The distance transform uses chamfer weights of 3 and 4, so its raw value counts a
  // straight step as 3: divide by 3 for the true distance in pixels, and the stored
  // `offshore` has already been scaled to world units.
  // The band's width is in mask pixels, so this is a width in world units too: three
  // pixels is about 1.4 world units, which is the width of the surf line along the
  // Atlantic coast. A wider band gave the north-west bay a great white apron of foam
  // that dwarfed the surf on every other shore.
  const SURF_BAND = 3
  const surf = mk()
  const sctx = surf.getContext('2d')!
  const sid = sctx.createImageData(W, H)
  for (let i = 0; i < land.length; i++) {
    const dist = offshore[i] / 3
    const v = land[i] ? 0 : Math.max(0, 1 - dist / SURF_BAND)
    sid.data[i * 4] = v * 255
    sid.data[i * 4 + 1] = v * 255
    sid.data[i * 4 + 2] = v * 255
    sid.data[i * 4 + 3] = 255
  }
  sctx.putImageData(sid, 0, 0)

  const f: MapField = { W, H, land, inland, offshore, colony, maskCanvas: out, blurCanvas: blur, surfCanvas: surf, oceanCanvas: oblur, ocean, heights: new Float32Array(0) }
  f.heights = computeHeights(f)
  return f
}

/** Bilinear sample of a per-pixel array at a sheet coordinate. */
function sampleBilinear(a: ArrayLike<number>, W: number, H: number, u: number, v: number): number {
  const fx = Math.min(W - 1.001, Math.max(0, u * W - 0.5))
  const fy = Math.min(H - 1.001, Math.max(0, v * H - 0.5))
  const x = Math.floor(fx), y = Math.floor(fy)
  const tx = fx - x, ty = fy - y
  const i = y * W + x
  return (a[i] * (1 - tx) + a[i + 1] * tx) * (1 - ty) + (a[i + W] * (1 - tx) + a[i + W + 1] * tx) * ty
}

const smooth01 = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c) }

/**
 * The signed distance to the shore, in world units: positive on land, negative on water,
 * zero exactly on the water's edge.
 *
 * The two distance fields the map field carries are the answer. `inland` is how far a land
 * point stands from the water and `offshore` is how far a water point stands from the land,
 * so the difference of the two is the signed distance everywhere.
 */
export function shoreSigned(u: number, v: number): number {
  const f = getMapField()
  if (u < 0 || u > 1 || v < 0 || v > 1) return 99 // no mask data off the sheet
  return sampleBilinear(f.inland, f.W, f.H, u, v) - sampleBilinear(f.offshore, f.W, f.H, u, v)
}

/**
 * Nudges a point onto the smooth outline of the shore.
 *
 * The ground is drawn on a square grid, so a coast that runs diagonally would otherwise
 * step from one grid point to the next - a staircase of little cliffs, worst where the
 * coast meets the sea at an angle (Florida, and the Virginia and Carolina shore). The
 * artwork's own outline is smooth, so each point near the water is moved along the shore's
 * normal until it lies on that outline. The mesh then follows the coast instead of the grid.
 *
 * Points well inland, and anywhere off the sheet (where there is no artwork to follow),
 * are left exactly where they are.
 */
export function shoreShift(x: number, z: number): [number, number] {
  const u = x / MAP_W + 0.5, v = z / MAP_D + 0.5
  if (u < 0 || u > 1 || v < 0 || v > 1) return [x, z]
  const s = shoreSigned(u, v)
  const LIMIT = 5.0 // how far from the shore a point will be moved
  if (Math.abs(s) > LIMIT) return [x, z]
  // The shore's normal, from the slope of the signed distance.
  const e = 0.5
  const gx = (shoreSigned(u + e / MAP_W, v) - shoreSigned(u - e / MAP_W, v)) / (2 * e)
  const gz = (shoreSigned(u, v + e / MAP_D) - shoreSigned(u, v - e / MAP_D)) / (2 * e)
  const gl = Math.hypot(gx, gz)
  if (gl < 1e-4) return [x, z]
  const nx = gx / gl, nz = gz / gl
  // Points right on the water's edge move all the way; points further off move less, so the
  // mesh bends smoothly into the new outline instead of tearing.
  const w = 1 - smooth01((Math.abs(s) - 0.8) / (LIMIT - 0.8))
  const k = -s * w
  return [x + nx * k, z + nz * k]
}

// The off-sheet Gulf shore as a world-space polyline (the ring minus its two straight closing sides),
// so the land eases down to the lip at the coast instead of ending in a cliff.
const GULF_COAST_WORLD: Pt[] = GULF_WEST_RING.slice(1, -2).map(([u, v]) => toWorld(u, v))
const GULF_COAST_DIST = (x: number, z: number) => distanceToPolyline(x, z, GULF_COAST_WORLD)
/**
 * Distance in world units from a sheet point to the Gulf coast west of the sheet. Points
 * west of the sheet have no land mask, so this is the depth test used there.
 */
export const gulfCoastDist = (u: number, v: number): number => {
  const [x, z] = toWorld(u, v)
  return GULF_COAST_DIST(x, z)
}

/**
 * The best guess at the western shore of the continent: the Pacific coast, west of the Gulf coast
 * ring's straight closing edge. It bulges out to the west around Oregon and northern California and
 * draws back east along southern California, with a light wiggle so the edge never reads as a
 * ruled line.
 */
export function pacificU(v: number): number {
  // The Oregon / northern California bulge.
  const bulge = -0.12 * Math.exp(-Math.pow((v - 0.33) / 0.16, 2))
  // Southern California pulls back east.
  const base = -1.42 + 0.10 * Math.min(1, Math.max(0, (v - 0.30) / 0.35))
  return base + bulge + 0.03 * Math.sin(v * 9.3 + 2.1) + 0.015 * Math.sin(v * 21.7 + 0.4)
}

/**
 * Two lakes the owner's sheet does not carry, west of the Great Lakes: Superior and Michigan.
 * They are cut into the procedural western land (the height field drops to the sea floor there).
 */
export const EXTRA_LAKES: { u: number; v: number; ru: number; rv: number; tilt: number }[] = [
  { u: -0.115, v: 0.322, ru: 0.105, rv: 0.020, tilt: -0.22 }, // Superior
  { u: -0.082, v: 0.418, ru: 0.030, rv: 0.044, tilt: 0.10 },  // Michigan
]

/** True when the sheet point falls inside one of the extra lakes. */
export function inExtraLake(u: number, v: number): boolean {
  for (const L of EXTRA_LAKES) {
    const du = u - L.u, dv = v - L.v
    const c = Math.cos(L.tilt), s = Math.sin(L.tilt)
    const x = du * c + dv * s, y = -du * s + dv * c
    if ((x / L.ru) ** 2 + (y / L.rv) ** 2 <= 1) return true
  }
  return false
}

/**
 * The land mask for the country WEST of the sheet, for the Ocean shader's surf. The sheet's own mask has
 * no data there, so the Gulf coast past the Alamo, the Pacific coast and the shores of the two extra lakes
 * would get no foam. This rasterises the same land rules computeHeights uses (the Gulf ring south of
 * v = 0.80, the Pacific coast north of it, the extra lakes cut out) over the western part of the terrain grid.
 */
export const WEST_MASK_U0 = GRID_U0
export const WEST_MASK_V0 = GRID_V0
export const WEST_MASK_V1 = GRID_V1
const WEST_MASK_RES = 0.6 // world units per pixel
const WEST_MASK_PAD = 24

export interface WestMask {
  /** R = land (blurred, soft shore gradient), G = sea (1 everywhere except in the extra lakes) */
  blurCanvas: HTMLCanvasElement
  /** sharp 0/255 land, for the water depth */
  sharpCanvas: HTMLCanvasElement
}

let westMask: WestMask | null = null
export function buildWestMask(): WestMask {
  if (westMask) return westMask
  const W = Math.round((-WEST_MASK_U0 * MAP_W) / WEST_MASK_RES)
  const H = Math.round(((WEST_MASK_V1 - WEST_MASK_V0) * MAP_D) / WEST_MASK_RES)
  const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  const sx = W / -WEST_MASK_U0, sy = H / (WEST_MASK_V1 - WEST_MASK_V0)
  const toPx = (ctx: CanvasRenderingContext2D) => ctx.setTransform(sx, 0, 0, sy, -WEST_MASK_U0 * sx, -WEST_MASK_V0 * sy)

  const sharp = mk(W, H)
  const sc = sharp.getContext('2d')!
  sc.fillStyle = '#000'; sc.fillRect(0, 0, W, H)
  toPx(sc)
  sc.fillStyle = '#fff'
  // North of the Gulf latitudes: land east of the (best-guess) Pacific coast.
  sc.beginPath()
  for (let v = WEST_MASK_V0; v <= 0.80 + 1e-9; v += 0.005) { const u = pacificU(v); v === WEST_MASK_V0 ? sc.moveTo(u, v) : sc.lineTo(u, v) }
  sc.lineTo(0.05, 0.80); sc.lineTo(0.05, WEST_MASK_V0); sc.closePath(); sc.fill()
  // South of them: Mexico, inside the Gulf-coast ring.
  sc.save()
  sc.beginPath(); sc.rect(-3, 0.80, 4, 3); sc.clip()
  sc.beginPath(); GULF_WEST_RING.forEach(([u, v], i) => (i ? sc.lineTo(u, v) : sc.moveTo(u, v))); sc.closePath(); sc.fill()
  sc.restore()
  // The lakes, cut out of the land (and drawn on their own canvas for the sea channel).
  const lakes = mk(W, H)
  const lc = lakes.getContext('2d')!
  lc.fillStyle = '#000'; lc.fillRect(0, 0, W, H)
  toPx(lc)
  for (const [ctx, col] of [[sc, '#000'], [lc, '#fff']] as [CanvasRenderingContext2D, string][]) {
    ctx.fillStyle = col
    for (const L of EXTRA_LAKES) { ctx.beginPath(); ctx.ellipse(L.u, L.v, L.ru, L.rv, L.tilt, 0, Math.PI * 2); ctx.fill() }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
  }

  // Blur the land with its edges replicated outward, so the blur does not darken the borders.
  const P = WEST_MASK_PAD
  const padded = mk(W + 2 * P, H + 2 * P)
  const pc = padded.getContext('2d')!
  pc.drawImage(sharp, P, P)
  pc.drawImage(sharp, 0, 0, 1, H, 0, P, 1, H); pc.drawImage(sharp, 0, 0, 1, H, 0, P, P, H)
  pc.drawImage(sharp, W - 1, 0, 1, H, W + P, P, P, H)
  pc.drawImage(padded, 0, P, W + 2 * P, 1, 0, 0, W + 2 * P, P)
  pc.drawImage(padded, 0, P + H - 1, W + 2 * P, 1, 0, P + H, W + 2 * P, P)
  const blurredPad = mk(W + 2 * P, H + 2 * P)
  const bpc = blurredPad.getContext('2d')!
  bpc.filter = 'blur(5px)'
  bpc.drawImage(padded, 0, 0)
  const lakeBlur = mk(W, H)
  const lbc = lakeBlur.getContext('2d')!
  lbc.filter = 'blur(10px)'
  lbc.drawImage(lakes, 0, 0)

  const landPx = bpc.getImageData(P, P, W, H)
  const lakePx = lbc.getImageData(0, 0, W, H).data
  const d = landPx.data
  for (let i = 0; i < d.length; i += 4) {
    d[i + 1] = 255 - lakePx[i]
    d[i + 2] = 0
    d[i + 3] = 255
  }
  const blur = mk(W, H)
  blur.getContext('2d')!.putImageData(landPx, 0, 0)
  westMask = { blurCanvas: blur, sharpCanvas: sharp }
  return westMask
}

function computeHeights(f: MapField): Float32Array {
  const nx = GX + 1, nz = GZ + 1
  const heights = new Float32Array(nx * nz)
  const landF = new Float32Array(f.land) // 0/1 as float for bilinear sampling
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const u = gridU(i), v = gridV(j)
      const [x, z] = toWorld(u, v)
      // A vertex is land when the bilinearly sampled mask is > 0.5. Past the sheet's east
      // edge is open Atlantic (otherwise the clamped edge column would smear land eastward);
      // past the other edges the edge pixels continue, so the northern land runs off the sheet.
      // Outside the sheet: east of it is open Atlantic; WEST of it the land simply continues
      // (the mask has no data there, and clamping its edge column would leave water-coloured holes
      // wherever a lake touches the edge). North of the sheet is the North Atlantic on the eastern
      // side and open country on the western side; south of it the edge row continues.
      // West of the sheet the land ends on the real US Gulf coast (GULF_WEST_RING, from Natural Earth
      // via tools/gulf-west.mjs); beyond that ring the best-guess Pacific coast (pacificU) runs down
      // the far west, so the continent keeps going to the left of the map.
      const inRing = u < 0 && pointInRing(u, v, GULF_WEST_RING)
      const pacD = (u - pacificU(v)) * MAP_W // world units east of the Pacific coast
      if (u > 1 || (u >= 0 && sampleBilinear(landF, f.W, f.H, u, v) <= 0.5)) { heights[j * nx + i] = SEA_FLOOR; continue }
      if (v < 0 && u >= 0.1) { heights[j * nx + i] = SEA_FLOOR; continue } // the North Atlantic
      // West of the sheet the land runs out to the best-guess Pacific coast; in the Gulf latitudes it
      // is Mexico itself, whose real coast (the ring) runs down to the bottom-left corner. The two
      // rules overlap in a band so the join is a coast, never a straight seam.
      const pacLand = pacD > 0
      // South of the Gulf latitudes the western shore is Mexico's own Gulf coast (the ring); north
      // of them it is the best-guess Pacific coast. One rule at a time, or the two overlap and the
      // Gulf fills with land.
      const gulf = v >= 0.80
      const landWest = gulf ? inRing : pacLand
      if (u < 0 && !landWest) { heights[j * nx + i] = SEA_FLOOR; continue }
      // Lakes in the western country: the land dips to the sea floor inside them.
      if (u < 0 && inExtraLake(u, v)) { heights[j * nx + i] = SEA_FLOOR; continue }
      // Distance inland: the sampled value, plus (for west of the sheet) the distance past the edge,
      // so the plateau eases in smoothly across the sheet's west edge instead of stepping.
      const d = u < 0
        ? Math.min(
            Math.max(sampleBilinear(f.inland, f.W, f.H, 0, v), 0) + -u * MAP_W + SHORE_EASE * 0.5,
            gulf && inRing ? GULF_COAST_DIST(x, z) : Infinity,
            !gulf && pacLand ? Math.max(0, pacD) : Infinity,
            v < 0 ? -v * MAP_D + SHORE_EASE * 0.5 : Infinity,
          )
        : sampleBilinear(f.inland, f.W, f.H, u, v)
      const t = smooth01(d / SHORE_EASE) // 0 at the shore, 1 once SHORE_EASE units inland
      let h = SHORE_H + (INLAND_H - SHORE_H) * t
      // Gentle plateau noise; damped at the shore so the lip stays near SHORE_H.
      const damp = 0.25 + 0.75 * t
      h += fbm(x * 0.018, z * 0.018, 3) * 0.9 * damp
      h += fbm(x * 0.09 + 40, z * 0.09, 2) * 0.35 * damp
      // The Appalachian spine: a gaussian band of SPINE_H along the RIDGE (world distance).
      const dr = ridgeDistanceWorld(x, z) / SPINE_SIGMA
      h += SPINE_H * Math.exp(-dr * dr) * (0.3 + 0.7 * t)
      // Rolling hills in British territory: fractal noise at roughly 10x the colony-plain
      // amplitude. wWest ramps 0 -> 1 across the crest (positive west of the ridge line);
      // wFree is 0 deep inside a colony (blurred colony mask >= 0.5) and 1 outside, so the
      // colony plains are untouched. The hill term fades in with distance from the shore (t).
      const wWest = smooth01((ridgeUAt(v) - u + 0.02) / 0.06)
      const wFree = 1 - smooth01(sampleBilinear(f.colony, f.W, f.H, u, v) * 2)
      const wHill = wWest * wFree * t
      if (wHill > 0) {
        const hill = fbm(x * 0.021 + 7, z * 0.021, 4) * HILL_AMP + fbm(x * 0.07 + 90, z * 0.07 - 30, 3) * HILL_AMP * 0.3
        h += Math.max(HILL_MAX_DROP, hill) * wHill
      }
      heights[j * nx + i] = Math.max(h, SHORE_H - 0.15)
    }
  }
  return heights
}

/** Bilinear terrain height at sheet (u, v). */
export function heightAt(u: number, v: number): number {
  const f = getMapField()
  const nx = GX + 1
  const gx = Math.max(0, Math.min(GX - 1e-4, ((u - GRID_U0) / (GRID_U1 - GRID_U0)) * GX))
  const gz = Math.max(0, Math.min(GZ - 1e-4, ((v - GRID_V0) / (GRID_V1 - GRID_V0)) * GZ))
  const i = Math.floor(gx), j = Math.floor(gz)
  const fx = gx - i, fz = gz - j
  const h = f.heights
  const a = h[j * nx + i], b = h[j * nx + i + 1], c = h[(j + 1) * nx + i], d = h[(j + 1) * nx + i + 1]
  return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz
}
export const heightAtXZ = (x: number, z: number) => { const [u, v] = toSheet(x, z); return heightAt(u, v) }

/** Nearest-pixel mask lookups at sheet coordinates. */
function pixelIndex(f: MapField, u: number, v: number): number {
  const x = Math.min(f.W - 1, Math.max(0, Math.floor(u * f.W)))
  const y = Math.min(f.H - 1, Math.max(0, Math.floor(v * f.H)))
  return y * f.W + x
}
export const isLandAt = (u: number, v: number) => getMapField().land[pixelIndex(getMapField(), u, v)] === 1
/**
 * Land test that also works west of the sheet (u < 0), where the mask has no data and the
 * continent continues as Mexico down to the Gulf-coast ring. Use this for anything placed in
 * the far west, otherwise the mask's clamped edge column can report water and drop the prop.
 */
export const isLandAnywhere = (u: number, v: number): boolean => {
  if (u >= 0) return isLandAt(u, v)
  if (v >= 0.80) return pointInRing(u, v, GULF_WEST_RING)
  return (u - pacificU(v)) * MAP_W > 0
}
/** World-unit distance inland from the shore (0 on water). */
export const inlandAt = (u: number, v: number) => { const f = getMapField(); return f.inland[pixelIndex(f, u, v)] }
/** World-unit distance from a water point to the nearest land (0 on land). */
export const offshoreAt = (u: number, v: number) => { const f = getMapField(); return f.offshore[pixelIndex(f, u, v)] }
/**
 * True when the sheet point is water that does NOT reach the edge of the sheet - that is, a
 * lake rather than the sea. The rule is the same one the map's own ocean mask uses: water
 * reachable from the edge is the Atlantic or the Gulf, water cut off from it is a lake.
 */
export const isLakeAt = (u: number, v: number): boolean => {
  // The extra lakes west of the sheet are cut out of the land there.
  if (inExtraLake(u, v)) return true
  // West of the sheet the mask has no data: it is open ocean or the western land.
  if (u < 0) return false
  const f = getMapField()
  if (f.land[pixelIndex(f, u, v)] === 1) return false
  // Inside the sheet: water that never reaches the edge is a lake.
  return f.ocean[pixelIndex(f, u, v)] === 0
}
