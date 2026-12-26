// Maine: the open country north of Massachusetts, between the mountain range and the Atlantic,
// reaching north to just below the "BRITISH TERRITORY" lettering. It wears Massachusetts' colour.
//
// The western edge follows the mountain sprites: the purple stops a little east of the easternmost
// peak in each band, so no rock and no treed slope stands on coloured ground. Nothing grows in
// the region either, so the field reads as open country.
import { toSheet } from './terrain'
import { peakSpots } from './Mountains'

/** The northern edge: just below the "BRITISH TERRITORY" words of the northern outpost. */
export const MAINE_NORTH_V = 0.2345
/** Below this it is all colony or open British country. */
export const MAINE_SOUTH_V = 0.4
/** Never west of the range. */
export const MAINE_WEST_MIN = 0.7
/** Sheet units kept clear of a peak's own footprint. */
const MAINE_PEAK_GAP = 0.03
/** The step of the western-edge profile. */
const STEP = 0.005

let profile: number[] | null = null

/** The western edge of the region, sampled every STEP of latitude, from the peak positions. */
function westProfile(): number[] {
  if (profile) return profile
  const spots = peakSpots()
  const prof: number[] = []
  for (let v = MAINE_NORTH_V; v <= MAINE_SOUTH_V; v += STEP) {
    let maxU = -1
    for (const sp of spots) {
      const [su, sv] = toSheet(sp.x, sp.z)
      if (sv > v - 0.015 && sv < v + 0.015 && su > 0.4 && su > maxU) maxU = su
    }
    prof.push(maxU < 0 ? MAINE_WEST_MIN : Math.max(MAINE_WEST_MIN, maxU + MAINE_PEAK_GAP))
  }
  profile = prof
  return prof
}

/** Is this sheet point in Maine? */
export function inMaine(u: number, v: number): boolean {
  if (v < MAINE_NORTH_V || v > MAINE_SOUTH_V) return false
  const prof = westProfile()
  const i = Math.min(prof.length - 1, Math.max(0, Math.round((v - MAINE_NORTH_V) / STEP)))
  return u >= prof[i]
}
