// The whole scene: terrain, ocean, mountains, forest, borders, labels, state houses and riders, lit like a
// lit model on an old map table.
import { EffectComposer, Bloom, SMAA, Vignette } from '@react-three/postprocessing'
import Terrain from './Terrain'
import Ocean from './Ocean'
import Daylight, { LIVE_SUN_DIR } from './Daylight'
import Snowfall from './Snowfall'
import Forest from './Forest'
import Mountains from './Mountains'
import ColonyBorders from './ColonyBorders'
import MapLabels from './MapLabels'
import StateHouses from './StateHouses'
import Riders from './Riders'
import Travel from './Travel'
import Props from './Props'
import Flags from './Flags'
import ColonyFlags from './ColonyFlags'
import Birds from './Birds'
import Rivers from './Rivers'
import Hurricane from './Hurricane'
import Landmarks from './Landmarks'
import AlamoCamp from './AlamoCamp'
import { getMapField, buildWestMask } from './terrain'
import { maskTexture } from './textures'

export default function GameScene() {
  // The sea mask for the Ocean shader: a lightly blurred copy of the land mask, so the foam
  // and depth gradients fade softly off the shore. (getMapField is ready: App waits for it.)
  const field = getMapField()
  const landMask = maskTexture(field.blurCanvas, true)
  const landSharp = maskTexture(field.maskCanvas)
  // Which water is the sea and which is a lake, so the surf can crash harder on the
  // Atlantic and Gulf coasts without touching the Great Lakes.
  const oceanMask = maskTexture(field.oceanCanvas, true)
  // The same for the country west of the sheet, so the surf runs along the Gulf coast past the Alamo
  // and around the extra lakes.
  const west = buildWestMask()
  const westLand = maskTexture(west.blurCanvas, true)
  const westSharp = maskTexture(west.sharpCanvas)

  return (
    <>
      {/* The key, sky, ambient and rim lights live in Daylight, which moves them while the buggy rides. */}
      <Daylight />

      <Ocean landMask={landMask} landSharp={landSharp} oceanMask={oceanMask} westLand={westLand} westSharp={westSharp} sunDir={LIVE_SUN_DIR} />
      <Terrain />
      <ColonyBorders />
      <Mountains />
      <Snowfall />
      <Forest />
      <Rivers />
      <MapLabels />
      <StateHouses />
      <Riders />
      <Travel />
      <Props />
      <Landmarks />
      <AlamoCamp />
      <Hurricane />
      {/* A second storm off the north-east coast, where the mainland runs off the edge of
          the sheet: its arms break up the straight cut of the shoreline. It sits just east
          of the sheet's edge and a little south. Measured over the storm's whole drift,
          its arms never reach the land (closest approach 2.5 world units) and stay 39
          units clear of the whales. */}
      <Hurricane u={1.24} v={0.26} />
      <Flags />
      <ColonyFlags />
      <Birds />

      {/* Post-processing: a gentle bloom on the sun glint, SMAA edges, and a
          vignette that frames the map like an old document. */}
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom intensity={0.42} luminanceThreshold={0.72} luminanceSmoothing={0.28} mipmapBlur radius={0.6} />
        <SMAA />
        <Vignette offset={0.28} darkness={0.52} eskil={false} />
      </EffectComposer>
    </>
  )
}
