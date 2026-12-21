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

  // Swell height: the long swell travels as sines, and the fine chop on top of it is noise.
  // Sines alone interfere into a regular lattice, and the sea came out looking like bubble
  // wrap; the chop is noise, which has no lattice in it.
  float waveSwell(vec2 p, float t) {
    return sin(p.x * 0.9 + t * 0.9) * 0.5 + sin(p.y * 1.3 - t * 0.7) * 0.4
         + sin((p.x + p.y) * 0.55 + t * 0.5) * 0.3;
  }
  // The chop: two layers of noise drifting with the wind.
  float waveChop(vec2 p, float t) {
    return gnoise(p * 0.62 + vec2(t * 0.30, -t * 0.24)) * 0.20
         + gnoise(p * 1.35 - vec2(t * 0.44, t * 0.20)) * 0.09;
  }
  float wave(vec2 p, float t) { return waveSwell(p, t) + waveChop(p, t); }
  // Its gradient (d/dx, d/dy): the swell's exactly, the chop's by a small step, so the
  // light on the water follows the chop as well.
  vec2 waveGrad(vec2 p, float t) {
    float a = cos(p.x * 0.9 + t * 0.9) * 0.45;
    float b = cos(p.y * 1.3 - t * 0.7) * 0.52;
    float c = cos((p.x + p.y) * 0.55 + t * 0.5) * 0.165;
    vec2 g = vec2(a + c, b + c);
    float e = 0.4;
    float h0 = waveChop(p, t);
    g.x += (waveChop(p + vec2(e, 0.0), t) - h0) / e;
    g.y += (waveChop(p + vec2(0.0, e), t) - h0) / e;
    return g;
  }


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

    // Domain warp: the swell coordinates are pushed around by slow noise, and its amplitude is
    // modulated by a second noise, so no repeat distance is visible.
    vec2 q = vWorld.xz * 0.9;
    vec2 warp = vec2(fbm2(vWorld.xz * 0.021 + uTime * 0.02), fbm2(vWorld.xz * 0.021 + 31.7 - uTime * 0.015)) - 0.5;
    // A second, finer warp breaks the long crests into shorter, ragged lengths.
    vec2 warp2 = vec2(fbm2(vWorld.xz * 0.075 - uTime * 0.035 + 5.0), fbm2(vWorld.xz * 0.075 + uTime * 0.028 + 17.0)) - 0.5;
    vec2 wp = q + warp * 9.0 + warp2 * 3.4;
    float amp = 1.1 + 0.35 * fbm2(vWorld.xz * 0.012 + 5.0);
    float w = wave(wp, uTime) * amp;
    vec2 g = waveGrad(wp, uTime) * amp;
    // The crests come in patches rather than unbroken lines: the sea is not ruled.
    float crestPatch = 0.45 + 0.55 * fbm2(vWorld.xz * 0.055 + uTime * 0.015 + 3.0);
    // Fine, fast texture rather than wide bands: a low-frequency modulation here
    // turns every shoreline into a striped ribbon.
    float foam = smoothstep(0.20, 0.58, land) * (0.9 + 0.1 * sin(uTime * 2.4 + vWorld.x * 5.0 + vWorld.z * 4.0));
    // Surf: broken wavelets rolling in toward the shore (rings of the blurred mask, noise-broken),
    // plus a lacy fringe in the shallows and sparkling splash flecks right at the edge.
    float n1 = fbm2(vWorld.xz * 0.35 + uTime * 0.05);
    float n2 = fbm2(vWorld.xz * 0.16 - uTime * 0.03 + 11.0);
    float shoreD = 1.0 - land; // 0 at the shore, rises seaward
    float ph = shoreD * 14.0 - uTime * 0.7 + n1 * 3.0;
    float rolls = smoothstep(0.64, 0.92, sin(ph * 2.2)) * smoothstep(0.78, 0.10, shoreD) * smoothstep(0.0, 0.08, shoreD) * smoothstep(0.24, 0.48, n1);
    // A second set of waves further out, coming in behind the first.
    float ph2 = shoreD * 8.5 - uTime * 0.42 + n2 * 2.6;
    float rolls2 = smoothstep(0.74, 0.95, sin(ph2 * 1.7)) * smoothstep(1.20, 0.55, shoreD) * smoothstep(0.42, 0.68, shoreD) * smoothstep(0.28, 0.54, n2);
    // A third set, further out still, where the swell first turns over. Slow and faint:
    // it is only a suggestion of swell on the open water.
    float ph3 = shoreD * 5.5 - uTime * 0.05 + n2 * 1.8 + n1 * 0.9;
    float rolls3 = smoothstep(0.80, 0.97, sin(ph3 * 1.4)) * smoothstep(1.60, 0.90, shoreD) * smoothstep(0.80, 1.05, shoreD) * smoothstep(0.34, 0.60, n2);
    // breaking surge: a pulsing white band right at the shore that swells and recedes with the swell
    float surge = smoothstep(0.34, 0.0, shoreD - 0.10 * sin(uTime * 1.1 + n1 * 6.0) - 0.06) * smoothstep(0.0, 0.03, shoreD) * (0.66 + 0.34 * sin(uTime * 1.1 + n1 * 6.0));
    float lace = smoothstep(0.46, 0.58, vnoise(vWorld.xz * 0.9 + uTime * 0.12)) * smoothstep(0.26, 0.48, land) * (1.0 - smoothstep(0.66, 0.84, land));
    float fleck = smoothstep(0.78, 0.93, vnoise(vWorld.xz * 2.6 + vec2(uTime * 0.6, -uTime * 0.4))) * smoothstep(0.16, 0.46, land);
    foam = clamp(foam + rolls * 1.15 + rolls2 * 0.85 + rolls3 * 0.12 + lace * 0.8 + fleck * 0.75 + surge * 0.85, 0.0, 1.0);
    // Faint whitecaps far out, only on the crests of the warped swell.
    // Streaks: noise stretched along the wind direction (x) and squeezed across it, thresholded high so few survive.
    vec2 sp = vec2(vWorld.x * 0.05 + vWorld.z * 0.12, vWorld.z * 0.5 - vWorld.x * 0.05);
    float streak = smoothstep(0.80, 0.93, vnoise(sp + vec2(uTime * 0.05, 0.0)) * 0.6 + vnoise(sp * 2.3 + 11.0) * 0.4);
    float cap = streak * smoothstep(0.52, 0.88, w) * 0.11 * (1.0 - smoothstep(0.0, 0.5, land));

    float depth = smoothstep(0.0, 0.42, sharp);
    vec3 color = mix(uShallow, uDeep, depth);
    color = mix(color, uFoam, foam * 0.80);
    color = mix(color, uFoam, cap);

    // Sun glint on the swell.
    // Surface normal from the swell gradient (strong tilt = visibly wavy), lit by the sun.
    vec3 n = normalize(vec3(-g.x * 0.46, 1.0, -g.y * 0.46));
    float spec = pow(max(dot(reflect(-uSunDir, n), normalize(cameraPosition - vWorld)), 0.0), 36.0);
    color += vec3(1.0, 0.93, 0.78) * spec * 0.85 * (1.0 - depth * 0.3) * (0.55 + 0.45 * crestPatch);
    // Crests lighter, troughs darker, so the swell reads even away from the glint.
    color *= 1.0 + w * 0.07 * crestPatch;
    color += vec3(0.02, 0.03, 0.035) * smoothstep(0.55, 1.0, w) * (0.4 + depth * 0.6) * crestPatch;

    // Subtle banding, like an old map's engraved water, but in ragged lines and not even ones.
    float band = fbm2(vWorld.xz * vec2(0.05, 0.13) + uTime * 0.02) - 0.5;
    color += vec3(0.010, 0.013, 0.016) * band * (0.25 + depth * 0.35);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

export default function Ocean({ landMask, landSharp, sunDir }: { landMask: THREE.Texture; landSharp: THREE.Texture; sunDir: THREE.Vector3 }) {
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
      uMapW: { value: MAP_W },
      uMapD: { value: MAP_D },
    }),
    [landMask, landSharp, sunDir],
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
