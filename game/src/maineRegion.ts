// Maine: the open country north of Massachusetts, between the mountain range and the Atlantic,
// reaching north to just below the "BRITISH TERRITORY" lettering. It wears Massachusetts' colour.
//
// The western edge follows the main treeline: the wooded crest of the range is the border, so the
// purple runs up the open country east of the wood and stops at the trees. Nothing grows in the
// region either, so the field reads as open country.
import { ridgeUAt } from './terrain'

/** The northern edge: just below the "BRITISH TERRITORY" words of the northern outpost. */
export const MAINE_NORTH_V = 0.2345
/** Below this it is all colony or open British country. */
export const MAINE_SOUTH_V = 0.4
/**
 * How far east of the crest the purple begins. The dense wood along the range reaches about
 * 0.03 either side of the crest, and this leaves a clear margin beyond it.
 */
const MAINE_TREELINE_GAP = 0.05

/** Is this sheet point in Maine? */
export function inMaine(u: number, v: number): boolean {
  if (v < MAINE_NORTH_V || v > MAINE_SOUTH_V) return false
  return u >= ridgeUAt(v) + MAINE_TREELINE_GAP
}
