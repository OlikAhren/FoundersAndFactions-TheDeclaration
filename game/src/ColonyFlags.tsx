// A banner flag for each of the thirteen colonies, flying that colony's current stats:
// delegate support, postal subsidy and postal riders.
//
// The numbers come from the live game store (gameStore.ts), which is seeded with the opening
// position of the original text game and updated as play changes it. Every flag reads the store,
// so a change to a colony's numbers is redrawn on its banner.
//
// Each banner is a canvas texture on a gently waving cloth, hung from a wooden pole with a gold
// finial. The wave is kept shallow so the lettering stays readable.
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
const POLE_H = 11

/**
 * Where each flag stands. `rel` picks the reference point: the state house or the colony's name
 * on the map. `dx`/`dz` are world-unit offsets from it, and `flip` hangs the cloth on the other
 * side of the pole, so the banner always spreads away from the thing it is placed next to.
 */
const FLAG_PLACE: Record<string, { rel: 'house' | 'label'; dx: number; dz: number; flip: boolean }> = {
  'New Hampshire': { rel: 'house', dx: -11, dz: 0, flip: true }, // just left of the state house
  Massachusetts: { rel: 'house', dx: 11, dz: 0, flip: false }, // just right of the state house
  'Rhode Island': { rel: 'house', dx: -8, dz: 0, flip: true }, // just left of the state house
  Connecticut: { rel: 'label', dx: -6, dz: 6, flip: true }, // just below and left of the name
  'New York': { rel: 'label', dx: -6, dz: -6, flip: true }, // just above and left of the name
  'New Jersey': { rel: 'house', dx: -2, dz: -9, flip: true }, // just above the state house
  Pennsylvania: { rel: 'house', dx: -16, dz: 0, flip: true }, // just left of the state house
  Delaware: { rel: 'label', dx: 4, dz: 6, flip: false }, // just below and right of the name
  Maryland: { rel: 'label', dx: -12, dz: 13, flip: true }, // left and below the name
  Virginia: { rel: 'house', dx: -14, dz: 0, flip: true }, // to the left of the state house
  'North Carolina': { rel: 'house', dx: -14, dz: 0, flip: true }, // to the left of the state house
  'South Carolina': { rel: 'house', dx: -13, dz: 0, flip: true }, // to the left of the state house
  Georgia: { rel: 'house', dx: -13, dz: 0, flip: true }, // to the left of the state house
}

/** The banner cloth: parchment with a dark border, the colony's name, then its three stats. */
function statsTexture(name: string, s: ColonyStats) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 330
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, 0, 330)
  grad.addColorStop(0, '#f4ead4')
  grad.addColorStop(1, '#e0cfaa')
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 330)
  g.strokeStyle = '#4a3520'
  g.lineWidth = 10
  g.strokeRect(5, 5, 502, 320)
  g.strokeStyle = 'rgba(74,53,32,0.4)'
  g.lineWidth = 3
  g.strokeRect(22, 22, 468, 286)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#2b1d12'
  g.font = `italic bold 52px ${FONT}`
  g.fillText(name, 256, 66)
  g.font = `italic 36px ${FONT}`
  g.fillText(`Delegate Support: ${s.support[0]}/${s.support[1]}`, 256, 146)
  g.fillText(`Postal Subsidy: $${s.subsidy}`, 256, 204)
  g.fillText(`Postal Riders: ${s.riders}`, 256, 262)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

const vert = /* glsl */`
  uniform float uTime; uniform float uPhase; uniform float uMirror;
  varying vec2 vUv; varying float vShade;
  void main() {
    vUv = uv;
    float k = mix(uv.x, 1.0 - uv.x, uMirror); // 0 at the pole, 1 at the free edge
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
      name: string; px: number; pz: number; y: number; mat: THREE.ShaderMaterial; geo: THREE.BufferGeometry; flip: boolean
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
        uMirror: { value: place.flip ? 1 : 0 },
        uMap: { value: statsTexture(name, stat) },
      }
      const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide })
      const geo = new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, 12, 5)
      // The pole stands at one edge of the cloth; flip hangs the banner on the other side.
      geo.translate(place.flip ? -CLOTH_W / 2 : CLOTH_W / 2, 0, 0)
      out.push({ name, px, pz, y: heightAtXZ(px, pz), mat, geo, flip: place.flip })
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
          <mesh position={[0, POLE_H / 2 - 1, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.3, POLE_H + 2, 6]} />
            <meshStandardMaterial color="#4a3422" roughness={0.9} />
          </mesh>
          <mesh position={[0, POLE_H + 1, 0]}>
            <sphereGeometry args={[0.42, 8, 6]} />
            <meshStandardMaterial color="#d9a82a" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh
            position={[it.flip ? -0.25 : 0.25, POLE_H - CLOTH_H / 2 - 0.8, 0]}
            geometry={it.geo}
            material={it.mat}
            frustumCulled={false}
          />
        </group>
      ))}
    </group>
  )
}
