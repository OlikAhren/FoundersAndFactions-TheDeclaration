// The foreign territories on the map: the French holding on the Gulf coast and the Spanish holding in
// Florida, each with its flag and its name written flat on the ground.
//
// One source of truth for both, because three parts of the scene need to agree: the map labels draw
// the words, the flags plant their poles, and the mountain range keeps its peaks off the lettering.
// The flag always stands just above (north of) the words it belongs to.
import { isLandAt, inlandAt, toSheet, toWorld, MAP_W, MAP_D } from './terrain'
import { britRibbon } from './britRibbon'

export interface FlagAnchor { x: number; z: number }

export interface TerritoryWord {
  key: 'french' | 'spanish' | 'british' | 'north' | 'frenchNorth' | 'native'
  lines: string[] // centred lines of lettering
  px: number // canvas font size of the lettering
  height: number // world height of the whole block on the ground
  width: number // world width of the lettering
  aspect: number // texture width / height
  x: number // centre of the word rectangle (world)
  z: number
  flag: FlagAnchor
}

/** First land point at least `inl` units inland, searching from (u, v) in direction (du, dv). */
export function landNear(u: number, v: number, du: number, dv: number, inl = 8): [number, number] {
  for (let i = 0; i < 200; i++) {
    const uu = u + du * i * 0.002, vv = v + dv * i * 0.002
    if (isLandAt(uu, vv) && inlandAt(uu, vv) >= inl) return [uu, vv]
  }
  return [u, v]
}

/**
 * The Spanish flag that stands above the western fort (in Mexico, west of the sheet). It is
 * given directly in sheet space: the land mask does not cover u < 0, so a land search would
 * clamp to the sheet's edge and give the wrong place.
 */
const SPANISH_WEST = { u: -0.270, v: 0.800 }

let SETTLEMENTS_FLAG: FlagAnchor | null = null
/** The Spanish flag that stands with the "French and Spanish Settlements" lettering.
 *  Cached: the land search is not cheap and this is asked for once per prop candidate. */
function settlementsFlag(): FlagAnchor {
  if (!SETTLEMENTS_FLAG) {
    const [u, v] = landNear(0.090, 0.790, 0, -1, 8)
    const [x, z] = toWorld(u, v)
    SETTLEMENTS_FLAG = { x, z }
  }
  return SETTLEMENTS_FLAG
}

/** World positions of the flag poles (British, French, Spanish in Florida, and the Spanish
 *  flag that stands beside the "French and Spanish Settlements" lettering). */
export function flagAnchors(): { british: FlagAnchor; french: FlagAnchor; spanish: FlagAnchor; spanishSettlements: FlagAnchor; spanishWest: FlagAnchor; north: FlagAnchor; frenchNorth: FlagAnchor } {
  const R = britRibbon()
  // British: just to the left (west) of the "British Territory" lettering, level with the middle
  // of the two words.
  const bx = R.cx + R.nx * (R.half + 2)
  const bz = R.cz + R.nz * (R.half + 2)
  // French: Gulf coast north of the "Gulf of Mexico" label, a little down and to the left.
  const [fu, fv] = landNear(0.247, 0.797, 0, -1)
  const [fx, fz] = toWorld(fu, fv)
  // Spanish: middle of the Florida peninsula
  const [su, sv] = landNear(0.52, 0.89, 0, 1, 10)
  const [sx, sz] = toWorld(su, sv)
  // Spanish settlements: on the Gulf coast at the west end of the "French and Spanish Settlements"
  // lettering, so the two flags stand at the ends of the words.
  const G = settlementsFlag()
  const [wx, wz] = toWorld(SPANISH_WEST.u, SPANISH_WEST.v)
  // Northern outpost: the flag stands at the bottom right (south-east) corner of its fort.
  const [nx, nz] = toWorld(NORTH_OUTPOST.u + 0.025, NORTH_OUTPOST.v + 0.015)
  // The northern French settlement: its flag stands just north of the words.
  const [fnx, fnz] = toWorld(FRENCH_NORTH_OUTPOST.u, FRENCH_NORTH_OUTPOST.v - 0.012)
  return {
    british: { x: bx, z: bz }, french: { x: fx, z: fz }, spanish: { x: sx, z: sz },
    spanishSettlements: G, spanishWest: { x: wx, z: wz }, north: { x: nx, z: nz },
    frenchNorth: { x: fnx, z: fnz },
  }
}

/**
 * Where the feather banner stands: well down and to the left (south-west) of the British flag,
 * out in the open country west of the "British Territory" lettering.
 */
export function tribalFlagSpot(): { x: number; z: number } {
  const { x: bx, z: bz } = flagAnchors().british
  const R = britRibbon()
  let x = bx + R.nx * 92, z = bz + R.nz * 92 + 55
  for (let k = 0; k < 60; k++) {
    const [u, v] = toSheet(x, z)
    if (isLandAt(u, v)) break
    x -= R.nx * 2; z -= 2
  }
  return { x, z }
}

/** Text aspect (width / height) of one or more lines in the map font, measured once in the browser. */
const aspectCache = new Map<string, number>()
export function textAspect(lines: string[], px: number): number {
  const key = `${lines.join('|')}|${px}`
  const hit = aspectCache.get(key)
  if (hit !== undefined) return hit
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = `italic bold ${px}px Georgia, "Times New Roman", serif`
  const w = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width))) + 40
  const h = Math.ceil(px * 1.35) * lines.length + 20
  const aspect = w / h
  aspectCache.set(key, aspect)
  return aspect
}

/**
 * Largest scale (<= 1) at which a width x height rectangle centred on world (cx, cz) lies entirely on
 * land. The anchor is slid along a spiral of nearby points until one fits.
 */
export function fitOnLand(cx: number, cz: number, w: number, h: number, minScale = 0.85): { x: number; z: number; scale: number } {
  const fits = (x: number, z: number, sc: number) => {
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) {
      const [u, v] = toWorld(x + (i / 4 - 1) * (w * sc) / 2, z + (j / 2 - 1) * (h * sc) / 2)
      if (!isLandAt(u, v)) return false
    }
    return true
  }
  for (let ring = 0; ring < 40; ring++) {
    const n = ring === 0 ? 1 : 12
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      const x = cx + Math.cos(a) * ring * 4, z = cz + Math.sin(a) * ring * 4
      for (let sc = 1; sc >= minScale; sc -= 0.05) if (fits(x, z, sc)) return { x, z, scale: sc }
    }
  }
  return { x: cx, z: cz, scale: minScale }
}

const FRENCH = { key: 'french' as 'french' | 'spanish', lines: ['French and Spanish', 'Settlements'], px: 96, height: 16 }
/** Where the French lettering sits (sheet space), independent of the flag pole beside it. */
const FRENCH_WORD_ANCHOR = { x: (0.265 - 0.5) * MAP_W, z: (0.79 - 0.5) * MAP_D }
// Florida was British in 1776, so its lettering and its flag are British too.
const FLORIDA = { key: 'british' as 'french' | 'spanish' | 'british' | 'north', lines: ['BRITISH', 'TERRITORY'], px: 84, height: 16 }
// A French settlement in the Canadian interior: north of the Great Lakes and south of the northern
// mountain range.
const FRENCH_NORTH = { key: 'frenchNorth' as 'french' | 'spanish' | 'british' | 'north' | 'frenchNorth', lines: ['French', 'Settlements'], px: 84, height: 16 }
/** Where the northern French settlement sits (sheet space). */
const FRENCH_NORTH_OUTPOST = { u: 0.300, v: 0.255 }
/** The words written under the feather banner, naming the native lands around it. */
const NATIVE = { key: 'native' as const, lines: ['Native American', 'Reserve'], px: 84, height: 16 }
// The northern outpost, on the peninsula north-west of New Hampshire.
const NORTH = { key: 'north' as 'french' | 'spanish' | 'british' | 'north', lines: ['BRITISH', 'TERRITORY'], px: 84, height: 16 }
/** Where the northern outpost sits (sheet space): its fort, its flag and its lettering. */
const NORTH_OUTPOST = { u: 0.820, v: 0.190 }
/** Where the "BRITISH TERRITORY" lettering sits, unchanged by the flag's move. */
const NORTH_WORDS_ANCHOR = { x: (0.820 - 0.5) * MAP_W, z: (0.190 - 0.016 - 0.5) * MAP_D }

/**
 * The two territory words and the flags above them.
 * The French words lie west of their flag (the Gulf coast runs north-south there) and the Spanish
 * words just under theirs, a little to the right of where they used to sit.
 */
export function territoryWords(): TerritoryWord[] {
  const A = flagAnchors()
  const build = (spec: { key: TerritoryWord['key']; lines: string[]; px: number; height: number }, flag: FlagAnchor, dx: number, dz: number, onLand: boolean, centred = false): TerritoryWord => {
    const aspect = textAspect(spec.lines, spec.px)
    const width = spec.height * aspect
    // `centred` puts the flag directly above the middle of the words (the rectangle is centred on it).
    const wanted = { x: centred ? flag.x : flag.x + dx - width / 2, z: flag.z + dz }
    // The French words follow the Gulf coast and stay on land; the Spanish ones sit on the Florida
    // peninsula, which is why they are written on two lines.
    const fit = onLand ? fitOnLand(wanted.x, wanted.z, width, spec.height) : { x: wanted.x, z: wanted.z, scale: 1 }
    return {
      key: spec.key, lines: spec.lines, px: spec.px, height: spec.height * fit.scale,
      width: width * fit.scale, aspect, x: fit.x, z: fit.z, flag,
    }
  }
  // French: the flag stands above the words, which run west along the coast. The words keep their
  // own anchor so moving the pole does not drag the lettering with it.
  const french = build(FRENCH, FRENCH_WORD_ANCHOR, 0, FRENCH.height / 2 + 8, true)
  french.flag = A.french
  // Florida: the flag stands centred directly above the words on the peninsula below it.
  const florida = build(FLORIDA, A.spanish, -5, FLORIDA.height / 2 + 4, false, true)
  // The northern outpost: the flag now stands at the fort's bottom right corner, so the words
  // keep their own anchor - they stay below the fort, exactly where they were before.
  const north = build(NORTH, NORTH_WORDS_ANCHOR, 0, NORTH.height / 2 + 26, false, true)
  // The northern French settlement: its flag above, its words below.
  const frenchNorth = build(FRENCH_NORTH, A.frenchNorth, 0, FRENCH_NORTH.height / 2 + 14, false, true)
  // The native lands: the words sit under the feather banner, which stands clear of the
  // "British Territory" lettering to the west of it.
  const T = tribalFlagSpot()
  // The words are centred under the middle of the banner itself, not its pole.
  const native = build(NATIVE, { x: T.x + 6, z: T.z }, 0, NATIVE.height / 2 + 8, false, true)
  return [french, florida, north, frenchNorth, native]
}

/** True when a world point is clear of the territory words and their flags (no sprite may stand there). */
export function clearOfTerritory(x: number, z: number, words: TerritoryWord[], pad = 3): boolean {
  for (const w of words) {
    if (Math.abs(x - w.x) < w.width / 2 + pad && Math.abs(z - w.z) < w.height / 2 + pad) return false
    if (Math.hypot(x - w.flag.x, z - w.flag.z) < 8) return false
  }
  // The Spanish settlements flag stands with the French one, and the western Spanish flag stands
  // above the fort; neither belongs to a word of its own.
  {
    const G = settlementsFlag()
    if (Math.hypot(x - G.x, z - G.z) < 8) return false
    const [wx, wz] = toWorld(SPANISH_WEST.u, SPANISH_WEST.v)
    if (Math.hypot(x - wx, z - wz) < 8) return false
  }
  return true
}
