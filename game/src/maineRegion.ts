// Maine: the open country north of Massachusetts, between the mountain range and the Atlantic,
// reaching north to just below the "BRITISH TERRITORY" lettering. It wears Massachusetts' colour.
//
// The western edge follows the main treeline: the wooded crest of the range is the border, so the
// purple runs up the open country east of the wood and stops at the trees. Nothing grows in the
// region either, so the field reads as open country.
//
// The northern edge is not a ruled line: it is a wavy frontier that climbs a little higher to
// the west of the "BRITISH TERRITORY" words, and the purple stops at the bay so the wooded
// peninsula across the water keeps its own colour.
import { ridgeUAt } from './terrain'

/** The northern edge, just below the "BRITISH TERRITORY" words of the northern outpost. */
export const MAINE_NORTH_V = 0.2345
/** Below this it is all colony or open British country. */
export const MAINE_SOUTH_V = 0.4
/**
 * How far east of the crest the purple begins. The dense wood along the range reaches about
 * 0.03 either side of the crest, and this leaves a clear margin beyond it.
 */
const MAINE_TREELINE_GAP = 0.05
/** The left edge of the northern outpost's "BRITISH TERRITORY" words. */
const BRITISH_WORDS_U = 0.766
/** How far west the purple climbs past the words. */
const BRITISH_WORDS_SPAN = 0.05
/** How much further north the purple reaches at its western end, up toward the outpost. */
const MAINE_RISE = 0.045
/** The bay between the mainland and the wooded peninsula: the purple stops in the water. */
const MAINE_EAST_U = 0.925

/**
 * The northern edge of the purple at this point on the sheet, as a v coordinate.
 *
 * West of the "BRITISH TERRITORY" words the open country reaches a little further north, and the
 * whole edge undulates so the frontier reads as a border between countries rather than a rule
 * drawn across the map. Under the words themselves the edge keeps clear of the letters.
 */
function northEdgeV(u: number): number {
  // How much higher the border sits to the west of the words. At the far west it comes up
  // to the height of the British outpost, so the open country meets the military base.
  const rise = Math.max(0, Math.min(1, (BRITISH_WORDS_U - u) / BRITISH_WORDS_SPAN)) * MAINE_RISE
  // The wave along the whole edge.
  let wave = 0.007 * Math.sin(9.5 * (u - 0.66)) + 0.004 * Math.sin(23 * (u - 0.66) + 1.1)
  // The words are written on the ground just above the border, so the purple keeps off them.
  if (u > BRITISH_WORDS_U - 0.012 && u < BRITISH_WORDS_U + 0.118) wave = Math.min(wave, 0)
  return MAINE_NORTH_V - rise + wave
}

/** Is this sheet point in Maine? */
export function inMaine(u: number, v: number): boolean {
  if (v < northEdgeV(u) || v > MAINE_SOUTH_V) return false
  // The wooded peninsula across the bay is not part of this country.
  if (u > MAINE_EAST_U) return false
  return u >= ridgeUAt(v) + MAINE_TREELINE_GAP
}
