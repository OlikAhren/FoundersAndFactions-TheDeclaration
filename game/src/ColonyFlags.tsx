// A banner flag for each of the thirteen colonies, flying that colony's current stats:
// delegate support, postal subsidy and postal riders.
//
// The numbers come from the live game store (gameStore.ts), which is seeded with the opening
// position of the original text game and updated as play changes it. Every flag reads the store,
// so a change to a colony's numbers is redrawn on its banner.
//
// The cloth colour is the text game's colony voting colour, from ColonyMap.tsx: the share of a
// colony's delegates that are fully supportive is green from 51%, orange from 25%, red below.
//
// Every banner flies the same way - away from the pole towards the east, so the cloth always
// spreads to the right of its pole and the wave travels with the wind.
import * as THREE from 'three'
import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { heightAtXZ } from './terrain'
import { getLayout } from './labelLayout'
import { colonyLabelAspect } from './MapLabels'
import { useGameStore, type ColonyStats } from './gameStore'

const FONT = 'Georgia, "Times New Roman", serif'
const CLOTH_W = 14
const CLOTH_H = 9

/** The cloth colours, taken from the text game's colony map. */
const SUPPORT_GREEN = '#2E7D32'
const SUPPORT_ORANGE = '#FA8010'
const SUPPORT_RED = '#EF5350'

/**
 * The text game's colony voting colour: delegates fully supporting independence, as a share of
 * the colony's delegates.
 */
function supportColor(support: [number, number]) {
  const pct = support[1] > 0 ? Math.round((support[0] / support[1]) * 100) : 0
  if (pct >= 51) return SUPPORT_GREEN
  if (pct >= 25) return SUPPORT_ORANGE
  return SUPPORT_RED
}

/**
 * Where each flag stands. `rel` picks the reference point: the state house or the colony's name
 * on the map. `dx`/`dz` are world-unit offsets from it, and `pole` is how tall the pole stands.
 * The cloth always hangs to the right of the pole and flies to the right in the wind.
 */
const FLAG_PLACE: Record<string, { rel: 'house' | 'label'; dx: number; dz: number; pole: number }> = {
  'New Hampshire': { rel: 'house', dx: -28, dz: 2, pole: 16 }, // well to the left of the house, on a taller pole
  Massachusetts: { rel: 'house', dx: -1, dz: -5, pole: 13 }, // right and up of the house, a little taller
  'Rhode Island': { rel: 'house', dx: 0, dz: 0, pole: 15 }, // higher, clear of the house top
  Connecticut: { rel: 'label', dx: -18, dz: -3, pole: 10 }, // up and to the right of the name, on a shorter pole
  'New York': { rel: 'house', dx: 14, dz: 0, pole: 11 }, // just to the right of the state house, clear of it
  'New Jersey': { rel: 'house', dx: 4, dz: -9, pole: 11 }, // the wind carries the cloth clear
  Pennsylvania: { rel: 'house', dx: -14, dz: 0, pole: 19 }, // higher, seen over the house, left
  Delaware: { rel: 'label', dx: 12, dz: -4, pole: 11 }, // down and to the left of the name, nearer the coast
  Maryland: { rel: 'house', dx: -17, dz: 6, pole: 11 }, // up and to the right, nearer the state house
  Virginia: { rel: 'house', dx: -20, dz: 2, pole: 11 }, // back a little towards the top of the colony
  'North Carolina': { rel: 'house', dx: -18, dz: 0, pole: 11 }, // further left, clear of the state house
  'South Carolina': { rel: 'house', dx: -20, dz: 0, pole: 11 }, // further left, clear of the state house
  Georgia: { rel: 'house', dx: -20, dz: 5, pole: 11 }, // a little left and back
}

/** The banner cloth: the colony's colour, its name, then its three stats. */
function statsTexture(name: string, s: ColonyStats) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 330
  const g = c.getContext('2d')!
  const base = supportColor(s.support)
  const grad = g.createLinearGradient(0, 0, 0, 330)
  grad.addColorStop(0, base)
  grad.addColorStop(1, shade(base, -0.22))
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 330)
  g.strokeStyle = '#3b2a1a'
  g.lineWidth = 10
  g.strokeRect(5, 5, 502, 320)
  g.strokeStyle = 'rgba(255,248,231,0.45)'
  g.lineWidth = 3
  g.strokeRect(22, 22, 468, 286)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#fff8e7'
  g.strokeStyle = 'rgba(40,25,12,0.85)'
  g.lineWidth = 4
  g.font = `italic bold 52px ${FONT}`
  g.strokeText(name, 256, 66)
  g.fillText(name, 256, 66)
  g.font = `italic 36px ${FONT}`
  for (const [text, y] of [
    [`Delegate Support: ${s.support[0]}/${s.support[1]}`, 146],
    [`Postal Subsidy: $${s.subsidy}`, 204],
    [`Postal Riders: ${s.riders}`, 262],
  ] as [string, number][]) {
    g.strokeText(text, 256, y)
    g.fillText(text, 256, y)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Darken (negative) or lighten (positive) a hex colour. */
function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    Math.max(0, Math.min(255, Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount))),
  )
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

const vert = /* glsl */`
  uniform float uTime; uniform float uPhase;
  varying vec2 vUv; varying float vShade;
  void main() {
    vUv = uv;
    float k = uv.x; // 0 at the pole, 1 at the free edge, so the cloth always flies to the right
    float w = (sin(uv.x * 7.0 - uTime * 3.0 + uPhase) * 0.5 + sin(uv.x * 3.0 + uv.y * 2.0 - uTime * 1.9 + uPhase) * 0.26) * 0.34 * k;
    vec3 p = position;
    p.z += w;
    p.y += sin(uv.x * 5.0 - uTime * 2.4 + uPhase) * 0.08 * k;
    vShade = 0.9 + 0.2 * cos(uv.x * 7.0 - uTime * 3.0 + uPhase) * k;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`
const frag = /* glsl */`
  uniform sampler2D uMap; varying vec2 vUv; varying float vShade;
  void main() { vec4 c = texture2D(uMap, vUv); gl_FragColor = vec4(c.rgb * vShade, 1.0);
    #include <colorspace_fragment>
  }`

export default function ColonyFlags() {
  // The live stats: when a colony's numbers change, its banner is redrawn with them.
  const stats = useGameStore((s) => s.colonyStats)

  const items = useMemo(() => {
    const layout = getLayout(colonyLabelAspect)
    const out: {
      name: string; px: number; pz: number; y: number; pole: number
      mat: THREE.ShaderMaterial; geo: THREE.BufferGeometry
    }[] = []
    for (const [name, place] of Object.entries(FLAG_PLACE)) {
      const stat = stats[name]
      if (!stat) continue
      const house = layout.houses.find((h) => h.name === name)
      const label = layout.labels.find((l) => l.name === name)
      const ref = place.rel === 'house' ? house : label
      if (!ref) continue
      const px = ref.x + place.dx
      const pz = ref.z + place.dz
      const uniforms = {
        uTime: { value: 0 },
        uPhase: { value: (name.length * 1.37) % 6 },
        uMap: { value: statsTexture(name, stat) },
      }
      const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide })
      // The pole stands at the left edge of the cloth; the cloth streams away to the right.
      const geo = new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, 12, 5)
      geo.translate(CLOTH_W / 2, 0, 0)
      out.push({ name, px, pz, y: heightAtXZ(px, pz), pole: place.pole, mat, geo })
    }
    return out
  }, [stats])

  // Release the old textures and materials whenever the banners are rebuilt.
  useEffect(() => () => {
    for (const it of items) {
      const tex = it.mat.uniforms.uMap.value as THREE.Texture
      tex.dispose()
      it.mat.dispose()
      it.geo.dispose()
    }
  }, [items])

  useFrame((s) => {
    for (const it of items) it.mat.uniforms.uTime.value = s.clock.elapsedTime
  })

  return (
    <group>
      {items.map((it) => (
        <group key={it.name} position={[it.px, it.y, it.pz]}>
          {/* pole, sunk into the ground */}
          <mesh position={[0, it.pole / 2 - 1, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.3, it.pole + 2, 6]} />
            <meshStandardMaterial color="#4a3422" roughness={0.9} />
          </mesh>
          <mesh position={[0, it.pole + 0.4, 0]}>
            <sphereGeometry args={[0.42, 8, 6]} />
            <meshStandardMaterial color="#d9a82a" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh
            position={[0.25, it.pole - CLOTH_H / 2 - 0.8, 0]}
            geometry={it.geo}
            material={it.mat}
            frustumCulled={false}
          />
        </group>
      ))}
    </group>
  )
}
