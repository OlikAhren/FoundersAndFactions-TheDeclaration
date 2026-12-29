// Three waving flags planted in the ground: British (beside the "British Territory" lettering), French (on the
// Gulf coast above the "Gulf of Mexico" label) and Spanish (in Florida). The poles are plain cylinders sunk into
// the terrain; the cloth is a small subdivided plane whose vertices are waved in the vertex shader (free on the CPU).
import * as THREE from 'three'
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useUiStore } from './uiStore'
import { flagAnchors, tribalFlagSpot } from './territory'
import { toSheet, heightAtXZ } from './terrain'

const POLE_H = 11, CLOTH_W = 8, CLOTH_H = 5

/** The owner's own Gadsden artwork, painted onto the cloth instead of the drawn snake.
 *  The path goes through BASE_URL: the site lives under a Pages sub-path, so a root-relative
 *  '/flags/gadsden.png' would 404 on the live site and quietly leave the drawn snake up. */
const GADSDEN_ART = import.meta.env.BASE_URL + 'flags/gadsden.png'

/**
 * The owner's own flag artwork, which replaces the drawing on the cloth once it has
 * loaded: the British flag of 1776 and the Grand Union flag of 1775.
 */
const FLAG_ART: Record<string, string> = {
  gadsen: GADSDEN_ART,
  gb: import.meta.env.BASE_URL + 'flags/britishflag1776.png',
  grandunion: import.meta.env.BASE_URL + 'flags/grandunion1776.gif',
}

/**
 * The British Union flag of 1707, as it was before Ireland's red saltire was added in 1801:
 * Saint George's red cross on a white field, with Saint Andrew's blue saltires behind it.
 * This is the flag that flies over Britain in 1776, and the one in the canton of the
 * Grand Union flag.
 */
function drawUnion1707(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const m = Math.min(w, h)
  g.save()
  g.beginPath(); g.rect(x, y, w, h); g.clip()
  g.fillStyle = '#f4f1e8'; g.fillRect(x, y, w, h)
  // Saint Andrew's saltires, in blue
  g.strokeStyle = '#1b2f6e'; g.lineWidth = m * 0.17
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.moveTo(x + w, y); g.lineTo(x, y + h); g.stroke()
  // Saint George's cross, in red, laid over them
  g.fillStyle = '#c8202c'
  g.fillRect(x + w / 2 - m * 0.1, y, m * 0.2, h)
  g.fillRect(x, y + h / 2 - m * 0.1, w, m * 0.2)
  g.restore()
}

function flagTexture(kind: 'gb' | 'fr' | 'es' | 'tribal' | 'gadsen' | 'moultrie' | 'taunton' | 'grandunion') {
  const c = document.createElement('canvas'); c.width = 240; c.height = 150
  const g = c.getContext('2d')!
  if (kind === 'fr') {
    g.fillStyle = '#1f3f9a'; g.fillRect(0, 0, 80, 150); g.fillStyle = '#f4f1e8'; g.fillRect(80, 0, 80, 150); g.fillStyle = '#c8202c'; g.fillRect(160, 0, 80, 150)
  } else if (kind === 'es') {
    g.fillStyle = '#c8202c'; g.fillRect(0, 0, 240, 150); g.fillStyle = '#f2c21a'; g.fillRect(0, 38, 240, 74)
    g.fillStyle = '#8a3a2a'; g.fillRect(40, 56, 24, 38)
  } else if (kind === 'grandunion') {
    // The Grand Union flag of 1775: the Union in the canton, thirteen stripes below it.
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, 240, 150)
    g.fillStyle = '#c8202c'
    for (let i = 0; i < 13; i += 2) g.fillRect(0, Math.round((i * 150) / 13), 240, Math.ceil(150 / 13) + 1)
    // The Union, drawn small in the canton: the blue field with the white saltires,
    // as in the owner's own picture of the flag.
    g.save()
    g.beginPath(); g.rect(0, 0, 118, 74); g.clip()
    g.fillStyle = '#1b2f6e'; g.fillRect(0, 0, 118, 74)
    g.strokeStyle = '#f4f1e8'; g.lineWidth = 15
    g.beginPath(); g.moveTo(0, 0); g.lineTo(118, 74); g.moveTo(118, 0); g.lineTo(0, 74); g.stroke()
    g.strokeStyle = '#c8202c'; g.lineWidth = 7
    g.beginPath(); g.moveTo(0, 0); g.lineTo(118, 74); g.moveTo(118, 0); g.lineTo(0, 74); g.stroke()
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 30, 118, 12); g.fillRect(53, 0, 12, 74)
    g.fillStyle = '#c8202c'; g.fillRect(0, 35, 118, 5); g.fillRect(56, 0, 5, 74)
    g.restore()
  } else if (kind === 'moultrie') {
    // The Moultrie colours of South Carolina: a blue field, a white crescent at the hoist
    // and the word LIBERTY across the foot.
    g.fillStyle = '#22357e'; g.fillRect(0, 0, 240, 150)
    g.fillStyle = '#f2ede0'
    g.beginPath(); g.arc(62, 52, 36, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#22357e'
    g.beginPath(); g.arc(80, 46, 32, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#f2ede0'
    g.font = 'bold 54px Helvetica, Arial, sans-serif'
    g.textAlign = 'center'
    g.fillText('LIBERTY', 120, 122)
  } else if (kind === 'taunton') {
    // The Taunton flag of 1775: red, with the Union in the canton and LIBERTY AND UNION below.
    g.fillStyle = '#c8202c'; g.fillRect(0, 0, 240, 150)
    // The Union of 1707, drawn small in the canton.
    drawUnion1707(g, 0, 0, 116, 116)
    g.fillStyle = '#f4f1e8'
    g.textAlign = 'center'
    let tsize = 25
    g.font = `bold ${tsize}px Helvetica, Arial, sans-serif`
    const tw = g.measureText('LIBERTY AND UNION').width
    if (tw > 214) { tsize = Math.max(12, Math.floor(tsize * 214 / tw)); g.font = `bold ${tsize}px Helvetica, Arial, sans-serif` }
    g.fillText('LIBERTY AND UNION', 120, 140)
  } else if (kind === 'gadsen') {
    // The Gadsden colours: a yellow field, a coiled rattlesnake, grass, and the warning.
    g.fillStyle = '#f2c512'; g.fillRect(0, 0, 240, 150)
    g.strokeStyle = '#141414'; g.lineCap = 'round'; g.lineJoin = 'round'
    // the coil
    g.lineWidth = 9
    g.beginPath(); g.ellipse(122, 76, 44, 27, 0, 0, Math.PI * 2); g.stroke()
    g.lineWidth = 8
    g.beginPath(); g.ellipse(122, 74, 21, 12, 0, 0, Math.PI * 2); g.stroke()
    // the body rising to the head
    g.lineWidth = 9
    g.beginPath(); g.moveTo(84, 70); g.quadraticCurveTo(64, 48, 86, 32); g.stroke()
    g.fillStyle = '#141414'
    g.beginPath(); g.ellipse(88, 27, 14, 9, -0.25, 0, Math.PI * 2); g.fill()
    // the forked tongue
    g.strokeStyle = '#a12b22'; g.lineWidth = 2.5
    g.beginPath(); g.moveTo(76, 22); g.lineTo(63, 16); g.moveTo(76, 22); g.lineTo(63, 27); g.stroke()
    // the tail out to the right
    g.strokeStyle = '#141414'; g.lineWidth = 7
    g.beginPath(); g.moveTo(162, 84); g.quadraticCurveTo(188, 94, 208, 84); g.stroke()
    // the rattlesnake's blotches
    g.fillStyle = '#141414'
    for (const [bx, by, br] of [[100, 62, 3], [132, 60, 3.2], [102, 92, 3], [142, 90, 3], [78, 80, 2.6], [164, 74, 2.6]]) {
      g.beginPath(); g.ellipse(bx, by, br, br * 0.8, 0, 0, Math.PI * 2); g.fill()
    }
    // grass along the bottom
    g.strokeStyle = '#1d2a17'; g.lineWidth = 3
    for (let i = 0; i < 10; i++) {
      const gx = 38 + i * 19
      g.beginPath(); g.moveTo(gx, 116); g.quadraticCurveTo(gx + 3, 106, gx + 9, 102); g.stroke()
    }
    // the warning, fitted to the width of the cloth
    g.fillStyle = '#141414'
    g.textAlign = 'center'
    let size = 23
    g.font = `bold ${size}px Georgia, "Times New Roman", serif`
    const w = g.measureText("DON'T TREAD ON ME").width
    if (w > 216) { size = Math.max(12, Math.floor(size * 216 / w)); g.font = `bold ${size}px Georgia, "Times New Roman", serif` }
    g.fillText("DON'T TREAD ON ME", 120, 140)
  } else if (kind === 'tribal') {
    // A tribal banner, not an empire's colours: dressed hide with painted bands and a feather.
    const grad = g.createLinearGradient(0, 0, 0, 150)
    grad.addColorStop(0, '#cfae7c'); grad.addColorStop(0.5, '#bd9461'); grad.addColorStop(1, '#a87c4b')
    g.fillStyle = grad; g.fillRect(0, 0, 240, 150)
    // Dark bands top and bottom, the way a painted hide is finished.
    g.fillStyle = '#4a3520'; g.fillRect(0, 0, 240, 13); g.fillRect(0, 137, 240, 13)
    // Small painted triangles along the bands.
    g.fillStyle = '#e6d6b4'
    for (let x = 10; x < 240; x += 28) {
      g.beginPath(); g.moveTo(x, 13); g.lineTo(x + 9, 13); g.lineTo(x + 4.5, 24); g.closePath(); g.fill()
      g.beginPath(); g.moveTo(x, 137); g.lineTo(x + 9, 137); g.lineTo(x + 4.5, 126); g.closePath(); g.fill()
    }
    // The feather, painted on the cloth: a dark plume with pale barbs and a pale shaft.
    g.save(); g.translate(120, 76); g.rotate(-0.5)
    g.fillStyle = '#3c2a18'
    g.beginPath(); g.moveTo(0, 62); g.quadraticCurveTo(-30, 0, 0, -62); g.quadraticCurveTo(30, 0, 0, 62); g.closePath(); g.fill()
    g.strokeStyle = '#d8c39c'; g.lineWidth = 2.5
    for (let i = -50; i <= 50; i += 12) {
      g.beginPath(); g.moveTo(0, i); g.lineTo(-14, i - 8); g.stroke()
      g.beginPath(); g.moveTo(0, i); g.lineTo(14, i - 8); g.stroke()
    }
    g.strokeStyle = '#f4ead2'; g.lineWidth = 5
    g.beginPath(); g.moveTo(0, 64); g.quadraticCurveTo(-7, 0, 0, -64); g.stroke()
    g.restore()
    // Two painted dots at the hoist, the way the banner is marked.
    g.fillStyle = '#4a3520'
    g.beginPath(); g.arc(26, 60, 7, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(26, 92, 7, 0, Math.PI * 2); g.fill()
  } else {
    // The British flag of 1776: the Union of 1707, before Ireland's red saltire was added.
    drawUnion1707(g, 0, 0, 240, 150)
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  // The owner's own artwork replaces the drawing as soon as it has loaded: the British
  // flag of 1776 and the Grand Union flag of 1775. This is done here, in the texture
  // itself, so that every flag gets it — the ones planted on the map as well as the
  // ones flown from a ship's mast.
  const art = FLAG_ART[kind]
  if (art) {
    const img = new Image()
    img.onload = () => {
      const edge = g.getImageData(1, 1, 1, 1).data
      g.fillStyle = `rgb(${edge[0]},${edge[1]},${edge[2]})`
      g.fillRect(0, 0, c.width, c.height)
      // The artwork fills the whole cloth, edge to edge.
      g.drawImage(img, 0, 0, c.width, c.height)
      t.needsUpdate = true
    }
    img.src = art
  }
  return t
}

const vert = /* glsl */`
  uniform float uTime; uniform float uPhase;
  varying vec2 vUv; varying float vShade;
  void main() {
    vUv = uv;
    float k = uv.x; // 0 at the pole, 1 at the fly end
    float w = sin(uv.x * 7.0 - uTime * 3.2 + uPhase) * 0.55 * k + sin(uv.x * 3.0 + uv.y * 2.0 - uTime * 2.1 + uPhase) * 0.3 * k;
    vec3 p = position;
    p.z += w;
    p.y += sin(uv.x * 5.0 - uTime * 2.6 + uPhase) * 0.12 * k;
    vShade = 0.86 + 0.28 * cos(uv.x * 7.0 - uTime * 3.2 + uPhase) * k;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`
const frag = /* glsl */`
  uniform sampler2D uMap; varying vec2 vUv; varying float vShade;
  void main() { vec4 c = texture2D(uMap, vUv); gl_FragColor = vec4(c.rgb * vShade, 1.0);
    #include <colorspace_fragment>
  }`


/**
 * The Spanish flag cloth as a self-contained waving component: the same shader, texture and
 * size as the flags planted in the ground, so a flag flown anywhere matches them exactly.
 */
export function WavingFlag({
  kind = 'es', x, y, z, scale = 1, phase = 0, pole = true, extra = 0, clothOffX = 0, clothOffY = 0, poleScale = 1,
  onClick, onPointerOver, onPointerOut,
}: {
  kind?: 'gb' | 'fr' | 'es' | 'gadsen' | 'moultrie' | 'taunton' | 'grandunion'
  x: number; y: number; z: number; scale?: number; phase?: number; pole?: boolean; extra?: number
  clothOffX?: number; clothOffY?: number; poleScale?: number
  /** Optional click handler, so a flag on the map can open a sheet. */
  onClick?: (e: { stopPropagation: () => void }) => void
  onPointerOver?: (e: { stopPropagation: () => void }) => void
  onPointerOut?: () => void
}) {
  const { mat, geo } = useMemo(() => {
    const uniforms = { uTime: { value: 0 }, uPhase: { value: phase }, uMap: { value: flagTexture(kind) } }
    const m = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide })
    const g = new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, 16, 6)
    g.translate(CLOTH_W / 2, 0, 0)
    return { mat: m, geo: g }
  }, [kind, phase])
  useFrame((s) => { (mat.uniforms.uTime.value as number) = s.clock.elapsedTime })
  // `poleScale` shortens the pole without shrinking the cloth (the flag can stay big while
  // its pole comes down).
  const POLE = 11 * scale * poleScale
  // `extra` lengthens the pole (in world units) so a flag can fly higher without growing.
  const lift = extra / Math.max(scale, 0.0001)
  // With no pole (a flag flown from a ship's mast) the cloth hangs from the group's own origin.
  const clothX = (pole ? 0.18 : 0) + clothOffX
  const clothY = (pole ? POLE + lift - CLOTH_H / 2 - 0.4 : 0) + clothOffY
  return (
    <group position={[x, y, z]} scale={scale}>
      {/* pole sunk into the ground */}
      {pole && (
        <>
          <mesh position={[0, (POLE + lift) / 2 - 1.2, 0]} castShadow onClick={onClick} onPointerOver={onPointerOver} onPointerOut={onPointerOut}>
            <cylinderGeometry args={[0.18, 0.24, POLE + lift + 2.4, 6]} />
            <meshStandardMaterial color="#4a3422" roughness={0.9} />
          </mesh>
          <mesh position={[0, POLE + lift + 1.2, 0]}>
            <sphereGeometry args={[0.35, 8, 6]} />
            <meshStandardMaterial color="#d9a82a" metalness={0.6} roughness={0.35} />
          </mesh>
        </>
      )}
      <mesh position={[clothX, clothY, 0]} geometry={geo} material={mat} frustumCulled={false} onClick={onClick} onPointerOver={onPointerOver} onPointerOut={onPointerOut} />
    </group>
  )
}


export default function Flags() {
  const openSpanishTerritory = useUiStore((s) => s.openSpanishTerritory)
  const openSettlements = useUiStore((s) => s.openSettlements)
  const openFrenchSettlements = useUiStore((s) => s.openFrenchSettlements)
  const openBritishAppalachian = useUiStore((s) => s.openBritishAppalachian)
  const openNativeTribes = useUiStore((s) => s.openNativeTribes)
  const openFourteenthColony = useUiStore((s) => s.openFourteenthColony)
  const openFloridaBritish = useUiStore((s) => s.openFloridaBritish)
  const { flags, timeU } = useMemo(() => {
    const A = flagAnchors()
    const { x: bx, z: bz } = A.british, { x: fx, z: fz } = A.french, { x: sx, z: sz } = A.spanish
    const { x: gx, z: gz } = A.spanishSettlements
    const { x: wx, z: wz } = A.spanishWest
    const { x: nx, z: nz } = A.north
    const { x: fnx, z: fnz } = A.frenchNorth
    const timeU = { value: 0 }
    const mk = (kind: 'gb' | 'fr' | 'es' | 'tribal', x: number, z: number, phase: number, scale = 1, opens?: () => void) => {
      const mat = new THREE.ShaderMaterial({ uniforms: { uTime: timeU, uPhase: { value: phase }, uMap: { value: flagTexture(kind) } }, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide })
      const geo = new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, 16, 6); geo.translate(CLOTH_W / 2, 0, 0)
      return { x, z, y: heightAtXZ(x, z), mat, geo, scale, opens }
    }
    // The fourth flag stands with the "French and Spanish Settlements" lettering: a Spanish
    // flag, waving like the one in Florida, at the west end of those words.
    // Six flags: British along the Appalachians, British over Florida, British at the northern
    // outpost, French on the Gulf coast, and the two Spanish flags.
    // The tribal banner: a painted hide banner with a feather on the cloth, not an empire's
    // colours. It stands well down and to the left of the British flag, out in the open country
    // west of the "British Territory" lettering, and is half again as big as the other flags.
    const T = tribalFlagSpot()
    const featherFlag = mk('tribal', T.x, T.z, 1.6, 1.5, openNativeTribes)
    return {
      flags: [mk('gb', bx, bz, 0, 1.5, openBritishAppalachian), mk('fr', fx, fz, 2, 1, openSettlements), mk('gb', sx, sz, 4, 1, openFloridaBritish), mk('es', gx, gz, 5.5, 1, openSettlements), mk('es', wx, wz, 1.2, 1, openSpanishTerritory), mk('gb', nx, nz, 3.3, 1, openFourteenthColony), mk('fr', fnx, fnz, 2.7, 1, openFrenchSettlements), featherFlag],
      timeU,
    }
  }, [])
  useFrame((s) => { timeU.value = s.clock.elapsedTime })
  void toSheet
  return (
    <group>
      {flags.map((f, i) => (
        <group
          key={i}
          position={[f.x, f.y, f.z]}
          scale={f.scale}
          onClick={(e: { stopPropagation: () => void }) => {
            if (!f.opens) return
            e.stopPropagation()
            f.opens()
          }}
          onPointerOver={() => { if (f.opens) document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        >
          {/* pole sunk 1.2 units into the ground */}
          <mesh position={[0, POLE_H / 2 - 1.2, 0]} castShadow><cylinderGeometry args={[0.18, 0.24, POLE_H + 2.4, 6]} /><meshStandardMaterial color="#4a3422" roughness={0.9} /></mesh>
          <mesh position={[0, POLE_H + 1.2, 0]}><sphereGeometry args={[0.35, 8, 6]} /><meshStandardMaterial color="#d9a82a" metalness={0.6} roughness={0.35} /></mesh>
          <mesh position={[0.18, POLE_H - CLOTH_H / 2 - 0.4, 0]} geometry={f.geo} material={f.mat} frustumCulled={false} />
        </group>
      ))}
    </group>
  )
}
