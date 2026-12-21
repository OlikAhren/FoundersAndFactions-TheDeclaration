// The Atlantic: a shader-driven water plane with moving swell, sun glint and
// a foam line where it meets the land.
import * as THREE from 'three'
import { useColonyStore } from './colonyStore'
import { useUiStore } from './uiStore'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MAP_W, MAP_D, WATER_Y } from './terrain'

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
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uFoam;
  uniform vec3 uSunDir;
  uniform sampler2D uLandMask;
  uniform sampler2D uLandSharp;
  uniform sampler2D uOceanMask;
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
    // East of the sheet is open Atlantic: the clamped edge column would otherwise read as land
    // wherever the northern land touches the east edge (a pale foam band across the sea).
    // The same goes for the water north of the sheet's top edge (its edge row is land).
    vec2 suv = toSheetUv(vWorld.xz);
    float eastOpen = max(step(1.0, suv.x), step(suv.y, 0.0));
    // West of the sheet the mask has no data (its clamped edge column would draw a straight foam line
    // where the real Gulf coast is not), so treat it as open water; the terrain covers any land there.
    eastOpen = max(eastOpen, step(suv.x, 0.0));
    land *= 1.0 - eastOpen;
    sharp *= 1.0 - eastOpen;
    // Which water is the sea (the Atlantic, the Gulf, the bays) and which is a lake (the
    // Great Lakes). The sea coasts crash harder; the lakes keep the look they have.
    float ocean = texture2D(uOceanMask, suv).r;
    ocean = max(ocean, eastOpen);

    // The sea is plain blue. It used to be shaded with the swell's crest highlights, its
    // sun glint, its engraved banding and its whitecaps, and between them they made the
    // water show a repeating lattice of squares. All of that is gone: the water is now
    // one flat blue, and the only thing drawn on it is the surf along the coast.
    // Everything on the water moves at a fifth of the speed it used to.
    float wt = uTime * 0.2;

    // The surf on the sea coasts crashes harder than the surf on the lakes.
    float surfGain = mix(1.0, 1.6, ocean);
    float foam = smoothstep(0.20, 0.58, land) * (0.9 + 0.1 * sin(wt * 2.4 + vWorld.x * 5.0 + vWorld.z * 4.0));
    // Surf: broken wavelets rolling in toward the shore (rings of the blurred mask, noise-broken),
    // plus a lacy fringe in the shallows and sparkling splash flecks right at the edge.
    float n1 = fbm2(vWorld.xz * 0.35 + wt * 0.05);
    float shoreD = 1.0 - land; // 0 at the shore, rises seaward
    float ph = shoreD * 14.0 - wt * 0.7 + n1 * 3.0;
    float rolls = smoothstep(0.64, 0.92, sin(ph * 2.2)) * smoothstep(0.78, 0.10, shoreD) * smoothstep(0.0, 0.08, shoreD) * smoothstep(0.24, 0.48, n1);
    // breaking surge: a pulsing white band right at the shore that swells and recedes with the swell
    float surge = smoothstep(0.34, 0.0, shoreD - 0.10 * sin(wt * 1.1 + n1 * 6.0) - 0.06) * smoothstep(0.0, 0.03, shoreD) * (0.66 + 0.34 * sin(wt * 1.1 + n1 * 6.0));
    float lace = smoothstep(0.46, 0.58, vnoise(vWorld.xz * 0.9 + wt * 0.12)) * smoothstep(0.26, 0.48, land) * (1.0 - smoothstep(0.66, 0.84, land));
    float fleck = smoothstep(0.78, 0.93, vnoise(vWorld.xz * 2.6 + vec2(wt * 0.6, -wt * 0.4))) * smoothstep(0.16, 0.46, land);
    // On the sea coasts the swell is bigger and comes in harder, so the surf breaks
    // further out and runs further up the sand. The lakes keep their own, calmer surf.
    float bigRolls = smoothstep(0.58, 0.88, sin(ph * 1.45 + 0.8)) * smoothstep(1.00, 0.24, shoreD) * smoothstep(0.0, 0.10, shoreD) * smoothstep(0.20, 0.48, n1);
    float bigLace = smoothstep(0.42, 0.56, vnoise(vWorld.xz * 0.7 + wt * 0.1)) * smoothstep(0.14, 0.38, land) * (1.0 - smoothstep(0.62, 0.82, land));
    foam = clamp(foam + (rolls * 1.15 + lace * 0.8 + fleck * 0.75 + surge * 0.85) * surfGain
                     + (bigRolls * 0.85 + bigLace * 0.55) * ocean * surfGain, 0.0, 1.0);

    float depth = smoothstep(0.0, 0.42, sharp);
    vec3 color = mix(uShallow, uDeep, depth);
    color = mix(color, uFoam, foam * 0.80);

    // A slow, soft movement on the open sea, so the water is not dead flat. Broad noise,
    // no sines: sines interfere into a regular lattice and the sea looked like bubble
    // wrap. The lakes do not get this - they keep the look they have.
    float swellA = fbm2(vWorld.xz * 0.045 + wt * 0.05) - 0.5;
    float swellB = fbm2(vWorld.xz * 0.11 - wt * 0.03 + 7.0) - 0.5;
    float seaMove = (swellA * 0.72 + swellB * 0.28) * ocean;
    color += vec3(0.022, 0.028, 0.032) * seaMove * (0.35 + depth * 0.65);
    color *= 1.0 + seaMove * 0.06;
    // A few slow whitecaps drifting on the open water. Noise only, no lattice.
    float capN = smoothstep(0.89, 0.98, vnoise(vWorld.xz * 0.30 + vec2(wt * 0.07, wt * 0.03)));
    color = mix(color, uFoam, capN * 0.10 * ocean * (1.0 - smoothstep(0.0, 0.45, land)));

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

export default function Ocean({ landMask, landSharp, oceanMask, sunDir }: { landMask: THREE.Texture; landSharp: THREE.Texture; oceanMask: THREE.Texture; sunDir: THREE.Vector3 }) {
  // A click on the water closes the delegate window too.
  const closePanel = useColonyStore((s) => s.closePanel)
  // The delegate panel only closes when the player clicks away from it if they asked
  // for that in the menu; otherwise it stays on top.
  const autoHidePanel = useUiStore((s) => s.autoHidePanel)
  const closeMenu = useUiStore((s) => s.closeMenu)
  const dismissPanel = () => { if (autoHidePanel) closePanel(); closeMenu() }
  const matRef = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color('#4d7f93') },
      uDeep: { value: new THREE.Color('#1b3448') },
      uFoam: { value: new THREE.Color('#e6dfc8') },
      uSunDir: { value: sunDir.clone() },
      uLandMask: { value: landMask },
      uLandSharp: { value: landSharp },
      uOceanMask: { value: oceanMask },
      uMapW: { value: MAP_W },
      uMapD: { value: MAP_D },
    }),
    [landMask, landSharp, oceanMask, sunDir],
  )

  useFrame((state) => {
    if (matRef.current) matRef.current.uniforms.uTime.value = state.clock.elapsedTime
  })

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[OCEAN_CX, WATER_Y, 0]} receiveShadow={false}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); dismissPanel() }}>
      <planeGeometry args={[OCEAN_W, OCEAN_D, 1, 1]} />
      <shaderMaterial ref={matRef} args={[{ uniforms, vertexShader, fragmentShader }]} />
    </mesh>
  )
}
