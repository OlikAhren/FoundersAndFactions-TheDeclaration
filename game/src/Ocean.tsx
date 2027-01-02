// The Atlantic: a shader-driven water plane with moving swell, sun glint and
// a foam line where it meets the land.
import * as THREE from 'three'
import { useColonyStore } from './colonyStore'
import { useUiStore } from './uiStore'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MAP_W, MAP_D, WATER_Y, WEST_MASK_U0, WEST_MASK_V0, WEST_MASK_V1, isLakeAt, toSheet } from './terrain'
import { LIVE_DAYLIGHT } from './Daylight'

// The water plane reaches far past the sheet on every side (east: the Atlantic never ends;
// north/south/west: the wide pan limit and the real northern shore mean the view can look well
// beyond the sheet edge, and lakes touching the edge must have water under them). The mask
// sampler clamps at the edges, so the edge pixels simply continue outward.
const EAST_EXTENT = 1500
const WEST_EXTENT = 700
const OCEAN_D = MAP_D * 3
const OCEAN_W = MAP_W + EAST_EXTENT + WEST_EXTENT
const OCEAN_CX = (EAST_EXTENT - WEST_EXTENT) / 2

const vertexShader = /* glsl */`
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const fragmentShader = /* glsl */`
  uniform float uTime;
  uniform float uDay;    // how much daylight there is: 1 in sun, 0 at night
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uFoam;
  uniform vec3 uSunDir;
  uniform sampler2D uLandMask;
  uniform sampler2D uLandSharp;
  uniform sampler2D uSurf;
  uniform sampler2D uOceanMask;
  uniform sampler2D uWestLand;
  uniform sampler2D uWestSharp;
  uniform vec3 uWestRect; // u0, v0, v1 of the west mask in sheet space (its east edge is u = 0)
  uniform float uMapW;
  uniform float uMapD;

  // World XZ -> sheet UV (u west->east, v north->south), matching toSheet() in terrain.ts.
  vec2 toSheetUv(vec2 worldXZ) {
    return worldXZ / vec2(uMapW, uMapD) + 0.5;
  }
  // Smooth gradient noise + 2-octave fbm (no textures): used to warp the swell so it never
  // tiles. Gradient noise, not value noise: value noise sits on a square grid and the sea
  // came out looking like bubble wrap. This one has no lattice in it.
  vec2 grad22(vec2 p) {
    vec2 h = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return -1.0 + 2.0 * fract(sin(h) * 43758.5453123);
  }
  float gnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(grad22(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
    float b = dot(grad22(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(grad22(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(grad22(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 1.4;
  }
  // The same noise in the 0..1 range the callers expect.
  float vnoise(vec2 p) { return gnoise(p) * 0.5 + 0.5; }
  float fbm2(vec2 p) { return vnoise(p) * 0.65 + vnoise(p * 2.13 + 7.1) * 0.35; }

  // The sea's surface: a broad noise swell with a finer chop on top of it, both drifting
  // slowly with the wind. All noise, no sines: sines interfere into a regular lattice and
  // the water came out looking like bubble wrap.
  float seaHeight(vec2 p, float t) {
    // Long shapes, stretched along the wind: the swell runs one way, the chop crosses it.
    // Noise, not sines: sines interfere into a regular lattice and the water came out
    // looking like bubble wrap. Stretching the noise this way still gives the sea its
    // wave shapes and its slope, without the repeating grid.
    vec2 a = vec2(p.x * 0.10 + p.y * 0.045, p.y * 0.34 - p.x * 0.06) + vec2(t * 0.05, -t * 0.09);
    vec2 b = vec2(p.x * 0.34 - p.y * 0.10, p.y * 0.95 + p.x * 0.08) + vec2(-t * 0.20, -t * 0.12);
    return gnoise(a) * 0.80 + gnoise(b) * 0.34 + gnoise(p * 1.05 - vec2(t * 0.44, t * 0.20)) * 0.14;
  }
  // Its gradient, by a small step, so the light on the water follows the swell.
  vec2 seaGrad(vec2 p, float t) {
    float e = 0.4;
    float h0 = seaHeight(p, t);
    return vec2(seaHeight(p + vec2(e, 0.0), t) - h0, seaHeight(p + vec2(0.0, e), t) - h0) / e;
  }

  varying vec2 vUv;
  varying vec3 vWorld;

  void main() {
    // Sample the (blurred) land mask so the water knows where the coast is. The mask
    // texture has flipY = false, so sheet uv indexes it directly; past the east edge the
    // sampler clamps to the edge pixel, which is water.
    // The blurred mask gives a soft foam line; the sharp one decides how deep the
    // water is, so a lake is the same blue as the open sea, not a cream halo.
    float land = texture2D(uLandMask, toSheetUv(vWorld.xz)).r;
    float sharp = texture2D(uLandSharp, toSheetUv(vWorld.xz)).r;
    // How far offshore this water is: 1 at the water's edge, 0 at the far edge of the
    // surf band. Measured from the distance to the nearest land, because where the coast
    // is a cliff the blurred mask's foam band lands under the terrain and never shows.
    float surf = texture2D(uSurf, toSheetUv(vWorld.xz)).r;
    vec2 suv = toSheetUv(vWorld.xz);
    // East of the sheet the mask has no data: its clamped last column is land wherever the
    // mainland runs off the north-east coast. Sampling it straight would paint a pale foam band
    // right across the sea, so the land is faded out over the next few yards of water instead.
    // The cut then carries the same narrow band of breaking surf as any other shore, and the
    // open sea beyond it stays blue. The fade is as wide as the mask's own blur, so the surf
    // rings and the surge read as waves rather than as a flat bar of foam.
    float eastLand = texture2D(uLandMask, vec2(1.0, clamp(suv.y, 0.0, 1.0))).r;
    float eastDist = max(0.0, suv.x - 1.0) * uMapW;
    float eastShore = eastLand * (1.0 - smoothstep(0.0, 5.0, eastDist));
    land = mix(land, eastShore, step(1.0, suv.x));
    sharp = mix(sharp, 0.0, step(1.0, suv.x));
    // The water north of the sheet's top edge is open sea: the mask's top row is land.
    float northOpen = step(suv.y, 0.0);
    land *= 1.0 - northOpen;
    sharp *= 1.0 - northOpen;
    // Everything east of the sheet, and the water north of its top edge, is open Atlantic.
    float eastOpen = max(step(1.0, suv.x), step(suv.y, 0.0) * step(0.0, suv.x));
    // West of the sheet the sheet's mask has no data (its clamped edge column would draw a straight foam
    // line where there is no coast), so a second mask, rasterised from the terrain's own western land
    // (the Gulf coast past the Alamo, the Pacific coast, the extra lakes), supplies the shore there.
    // Beyond that mask's rectangle it is open water.
    float west = 1.0 - step(0.0, suv.x);
    vec2 wuv = vec2((suv.x - uWestRect.x) / -uWestRect.x, (suv.y - uWestRect.y) / (uWestRect.z - uWestRect.y));
    float wIn = west * step(0.0, wuv.x) * step(wuv.x, 1.0) * step(0.0, wuv.y) * step(wuv.y, 1.0);
    vec4 wl = texture2D(uWestLand, wuv);
    land = mix(land, wl.r * wIn, west);
    sharp = mix(sharp, texture2D(uWestSharp, wuv).r * wIn, west);
    // Which water is the sea (the Atlantic, the Gulf, the bays) and which is a lake (the
    // Great Lakes). The sea coasts crash harder; the lakes keep the look they have.
    float ocean = texture2D(uOceanMask, suv).r;
    ocean = mix(ocean, mix(1.0, wl.g, wIn), west);
    ocean = max(ocean, eastOpen);

    // The sea is plain blue. It used to be shaded with the swell's crest highlights, its
    // sun glint, its engraved banding and its whitecaps, and between them they made the
    // water show a repeating lattice of squares. All of that is gone: the water is now
    // one flat blue, and the only thing drawn on it is the surf along the coast.
    // Everything on the water moves at a fifth of the speed it used to.
    float wt = uTime * 0.8;      // the surf at the shore
    float swt = uTime * 1.92;    // the swell on the open water

    // The surf on the sea coasts crashes harder than the surf on the lakes.
    float surfGain = mix(1.0, 1.6, ocean);
    // The foam follows the shore. On most coasts the blurred mask is enough, but in the
    // north-west bay the shore is a cliff: the mask changes from water to land within a
    // pixel or two, so its whole foam band lies under the land and the water gets no surf
    // at all. There the foam is placed from the distance to the shore instead, so the
    // waves break on the water. Only that bay is treated this way, so every other coast
    // keeps the look it has now.
    float nwBay = step(0.0, suv.x) * step(suv.x, 0.17) * step(0.0, suv.y) * step(suv.y, 0.19);
    // In the north-west bay the shore is a gentle beach, so the blurred mask's foam
    // spreads a long way into the water and lays a wide white apron around the bay -
    // far bigger than the surf line on any other coast. There the foam is measured from
    // the distance to the shore instead, which gives the same narrow band as everywhere
    // else and still breaks the waves on the water, even where the coast is a cliff.
    float shore = mix(land, surf, nwBay);
    float foam = smoothstep(0.20, 0.58, shore) * (0.9 + 0.1 * sin(wt * 2.4 + vWorld.x * 5.0 + vWorld.z * 4.0));
    // Surf: broken wavelets rolling in toward the shore (rings of the blurred mask, noise-broken),
    // plus a lacy fringe in the shallows and sparkling splash flecks right at the edge.
    float n1 = fbm2(vWorld.xz * 0.35 + wt * 0.05);
    // How far offshore, in the same units the surf band is measured in: 0 at the shore,
    // rising seaward. The surf band gives the distance from the water's edge, so the
    // breakers roll in from the right place even on a cliff coast.
    float shoreD = 1.0 - shore;
    float ph = shoreD * 14.0 - wt * 0.7 + n1 * 3.0;
    float rolls = smoothstep(0.64, 0.92, sin(ph * 2.2)) * smoothstep(0.78, 0.10, shoreD) * smoothstep(0.0, 0.08, shoreD) * smoothstep(0.24, 0.48, n1);
    // breaking surge: a pulsing white band right at the shore that swells and recedes with the swell
    float surge = smoothstep(0.34, 0.0, shoreD - 0.10 * sin(wt * 1.1 + n1 * 6.0) - 0.06) * smoothstep(0.0, 0.03, shoreD) * (0.66 + 0.34 * sin(wt * 1.1 + n1 * 6.0));
    float lace = smoothstep(0.46, 0.58, vnoise(vWorld.xz * 0.9 + wt * 0.12)) * smoothstep(0.26, 0.48, shore) * (1.0 - smoothstep(0.66, 0.84, shore));
    float fleck = smoothstep(0.78, 0.93, vnoise(vWorld.xz * 2.6 + vec2(wt * 0.6, -wt * 0.4))) * smoothstep(0.16, 0.46, shore);
    // On the sea coasts the swell is bigger and comes in harder, so the surf breaks
    // further out and runs further up the sand. The lakes keep their own, calmer surf.
    float bigRolls = smoothstep(0.58, 0.88, sin(ph * 1.45 + 0.8)) * smoothstep(1.00, 0.24, shoreD) * smoothstep(0.0, 0.10, shoreD) * smoothstep(0.20, 0.48, n1);
    float bigLace = smoothstep(0.42, 0.56, vnoise(vWorld.xz * 0.7 + wt * 0.1)) * smoothstep(0.14, 0.38, shore) * (1.0 - smoothstep(0.62, 0.82, shore));
    foam = clamp(foam + (rolls * 1.15 + lace * 0.8 + fleck * 0.75 + surge * 0.85) * surfGain
                     + (bigRolls * 0.85 + bigLace * 0.55) * ocean * surfGain, 0.0, 1.0);

    float depth = smoothstep(0.0, 0.42, sharp);
    vec3 color = mix(uShallow, uDeep, depth);
    color = mix(color, uFoam, foam * 0.80);

    // The swell, laid softly over the flat blue: the crests catch the light and the
    // troughs go dark, with the sun's glint on the swell and a few whitecaps. It is kept
    // low in contrast so it reads as movement rather than as pattern, and the lakes do
    // not get any of it - they keep the look they have.
    float sw = seaHeight(vWorld.xz, swt);
    vec2 sg = seaGrad(vWorld.xz, swt);
    vec3 n = normalize(vec3(-sg.x * 1.0, 1.0, -sg.y * 1.0));
    float spec = pow(max(dot(reflect(-uSunDir, n), normalize(cameraPosition - vWorld)), 0.0), 16.0);
    float sea = 1.0 - smoothstep(0.0, 0.45, land);
    color += vec3(1.0, 0.93, 0.78) * spec * 0.60 * sea * (1.0 - depth * 0.3);
    color *= 1.0 + sw * 0.085 * sea;
    color += vec3(0.020, 0.030, 0.035) * smoothstep(0.30, 1.0, sw) * 0.6 * sea;
    // Whitecaps on the crests of the swell: noise stretched along the wind and squeezed
    // across it, thresholded high so only a few survive. Noise only, no lattice.
    vec2 sp = vec2(vWorld.x * 0.05 + vWorld.z * 0.12, vWorld.z * 0.5 - vWorld.x * 0.05);
    float streak = smoothstep(0.78, 0.92, vnoise(sp + vec2(swt * 0.05, 0.0)) * 0.6 + vnoise(sp * 2.3 + 11.0) * 0.4);
    float capN = streak * smoothstep(0.35, 0.85, sw);
    color = mix(color, uFoam, capN * 0.16 * sea);

    // By night the water darkens with the land, so the sea is not a bright blue plate in the
    // dark. At noon it is untouched. The night factor follows the brighter night lighting.
    color *= mix(0.78, 1.0, uDay);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

export default function Ocean({ landMask, landSharp, surfMask, oceanMask, westLand, westSharp, sunDir }: { landMask: THREE.Texture; landSharp: THREE.Texture; surfMask: THREE.Texture; oceanMask: THREE.Texture; westLand: THREE.Texture; westSharp: THREE.Texture; sunDir: THREE.Vector3 }) {
  // A click on the water closes the delegate window too.
  const closePanel = useColonyStore((s) => s.closePanel)
  // Clicking one of the Great Lakes opens their story.
  const openGreatLakes = useUiStore((s) => s.openGreatLakes)
  // The delegate panel only closes when the player clicks away from it if they asked
  // for that in the menu; otherwise it stays on top.
  const autoHidePanel = useUiStore((s) => s.autoHidePanel)
  const closeMenu = useUiStore((s) => s.closeMenu)
  const dismissPanel = () => { if (autoHidePanel) closePanel(); closeMenu() }
  const matRef = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color('#416d80') },
      uDeep: { value: new THREE.Color('#142939') },
      uFoam: { value: new THREE.Color('#e6dfc8') },
      uSunDir: { value: sunDir.clone() },
      uDay: { value: 1 },
      uLandMask: { value: landMask },
      uLandSharp: { value: landSharp },
      uSurf: { value: surfMask },
      uOceanMask: { value: oceanMask },
      uWestLand: { value: westLand },
      uWestSharp: { value: westSharp },
      uWestRect: { value: new THREE.Vector3(WEST_MASK_U0, WEST_MASK_V0, WEST_MASK_V1) },
      uMapW: { value: MAP_W },
      uMapD: { value: MAP_D },
    }),
    [landMask, landSharp, surfMask, oceanMask, westLand, westSharp, sunDir],
  )

  useFrame((state) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = state.clock.elapsedTime
      // The glint follows the sun, but never from under the sea.
      matRef.current.uniforms.uSunDir.value.set(sunDir.x, Math.max(sunDir.y, 0.05), sunDir.z).normalize()
      // The sea dims with the daylight.
      matRef.current.uniforms.uDay.value = LIVE_DAYLIGHT.value
    }
  })

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[OCEAN_CX, WATER_Y, 0]} receiveShadow={false}
      onClick={(e: { stopPropagation: () => void; point?: THREE.Vector3; intersections?: { object?: unknown }[] }) => {
        // The water plane covers the whole map and lies under the boats, so a click on a
        // ship meets the water first and the ship second. The water therefore keeps quiet
        // whenever the pointer met anything else - a ship, a boat, a flag - and lets that
        // thing answer for itself; it only handles the clicks that hit nothing but water.
        const ints = e.intersections || []
        if (ints.length > 1) return
        e.stopPropagation()
        // A click in one of the Great Lakes opens their story; every other stretch of
        // water just closes the panel.
        const p = e.point
        if (p) {
          const [su, sv] = toSheet(p.x, p.z)
          if (isLakeAt(su, sv)) { openGreatLakes(); return }
        }
        dismissPanel()
      }}
      onPointerMove={(e: { point?: THREE.Vector3; object?: unknown; intersections?: { object?: unknown }[] }) => {
        // The hand shows over the lakes, the same as over anything else that opens a
        // window, so the player knows the water is clickable before clicking it.
        // The water plane covers the whole map, so it only takes the pointer when the
        // water is the nearest thing under it: otherwise it would wipe the hand off
        // any boat, flag or label that stands in the water.
        const top = e.intersections && e.intersections[0]
        if (!top || top.object !== e.object) return
        const p = e.point
        if (!p) return
        const [su, sv] = toSheet(p.x, p.z)
        const over = isLakeAt(su, sv)
        document.body.style.cursor = over ? 'pointer' : ''
      }}
      onPointerOut={() => { document.body.style.cursor = '' }}>
      <planeGeometry args={[OCEAN_W, OCEAN_D, 1, 1]} />
      <shaderMaterial ref={matRef} args={[{ uniforms, vertexShader, fragmentShader }]} />
    </mesh>
  )
}
