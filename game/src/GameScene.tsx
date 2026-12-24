// The whole scene: terrain, ocean, mountains, forest, borders, labels, state houses and riders, lit like a
// lit model on an old map table.
import * as THREE from 'three'
import { EffectComposer, Bloom, SMAA, Vignette } from '@react-three/postprocessing'
import Terrain from './Terrain'
import Ocean from './Ocean'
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

export const SUN_DIR = new THREE.Vector3(-0.55, 0.72, 0.42).normalize()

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
      {/* Warm key light with soft shadows - the "lit model on a table" look. */}
      <directionalLight
        position={[SUN_DIR.x * 160, SUN_DIR.y * 160, SUN_DIR.z * 160]}
        intensity={2.5}
        color="#ffe6bd"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={20}
        shadow-camera-far={1100}
        shadow-camera-left={-320}
        shadow-camera-right={320}
        shadow-camera-top={620}
        shadow-camera-bottom={-620}
        shadow-bias={-0.0006}
        shadow-normalBias={0.06}
      />
      {/* Cool sky fill, so shadows are blue rather than black. */}
      <hemisphereLight args={['#bcd6ea', '#6b563a', 1.05]} />
      <ambientLight intensity={0.28} color="#f0e2c4" />
      {/* A soft rim from the Atlantic. */}
      <directionalLight position={[120, 60, 140]} intensity={0.5} color="#a9c8e0" />

      <Ocean landMask={landMask} landSharp={landSharp} oceanMask={oceanMask} westLand={westLand} westSharp={westSharp} sunDir={SUN_DIR} />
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
