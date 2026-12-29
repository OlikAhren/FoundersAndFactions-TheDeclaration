// Names written flat on the map: each colony's full name sized to fit its polygon,
// a faint "British Territory" (turned to read bottom-to-top) over the western land, and "Atlantic Ocean" on the water,
// both horizontal (left to right) like the reference map. Transparent canvas textures, no external fonts.
import * as THREE from 'three'
import { useMemo } from 'react'
import { heightAtXZ, toWorld, toSheet, isLandAt, WATER_Y, GULF_OF_MEXICO_LABEL } from './terrain'
import { BRITISH_TERRITORY_LABEL, ATLANTIC_LABEL } from './mapGeometry'
import { britRibbon } from './britRibbon'
import { getLayout } from './labelLayout'
import { territoryWords } from './territory'
import { useColonyStore } from './colonyStore'
import { useUiStore } from './uiStore'

const FONT = 'Georgia, "Times New Roman", serif'

function inkTexture(text: string, px: number, spacing: number, color: string, alpha: number, italic = false) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const font = `${italic ? 'italic ' : ''}bold ${px}px ${FONT}`
  const setup = () => {
    ctx.font = font
    // letterSpacing is widely supported; harmless if absent.
    ;(ctx as unknown as { letterSpacing: string }).letterSpacing = `${spacing}px`
  }
  setup()
  const w = Math.ceil(ctx.measureText(text).width) + 40
  const h = Math.ceil(px * 1.6)
  canvas.width = w
  canvas.height = h
  setup()
  ctx.fillStyle = color
  ctx.globalAlpha = alpha
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, w / 2, h / 2)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return { tex, aspect: w / h, extraTopPx: 0, canvasW: w }
}

/**
 * Same as inkTexture but for several centred lines (the reference map stacks ATLANTIC over OCEAN).
 *
 * With topFitWidth the first line is scaled up until it spans exactly the width of the widest
 * line, so the block's left and right edges do not move; the extra room it needs is added at
 * the TOP of the canvas (the lines are drawn from the bottom up), so the lower line and the
 * bottom edge stay where they were. extraTopPx reports how much taller the canvas became, so
 * the caller can keep the block's bottom edge anchored.
 */
function inkTextureLines(lines: string[], px: number, spacing: number, color: string, alpha: number, italic = false, topFitWidth = false) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const fontFor = (p: number) => `${italic ? 'italic ' : ''}bold ${p}px ${FONT}`
  const setup = (p: number) => { ctx.font = fontFor(p); (ctx as unknown as { letterSpacing: string }).letterSpacing = `${spacing}px` }
  setup(px)
  const widths = lines.map((l) => ctx.measureText(l).width)
  const wBase = Math.ceil(Math.max(...widths))
  let topPx = px
  if (topFitWidth && lines.length > 1 && widths[0] > 0) topPx = Math.min(px * 2, px * (wBase / widths[0]))
  const lhBase = Math.ceil(px * 1.35)
  const lh = lines.map((_, i) => Math.ceil((i === 0 ? topPx : px) * 1.35))
  const w = wBase + 40
  const h = lh.reduce((a, b) => a + b, 0) + 20
  canvas.width = w; canvas.height = h
  ctx.fillStyle = color; ctx.globalAlpha = alpha; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  // Draw from the bottom up: the larger top line gets the extra room at the top of the canvas.
  let y = h - 10
  for (let i = lines.length - 1; i >= 0; i--) {
    setup(i === 0 ? topPx : px)
    ctx.fillText(lines[i], w / 2, y - lh[i] / 2)
    y -= lh[i]
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return { tex, aspect: w / h, extraTopPx: h - (lhBase * lines.length + 20), canvasW: w }
}

/**
 * Largest scale (<= 1) at which a width x height rectangle centred at world (cx, cz) lies entirely on
 * `wantLand` terrain (land for British Territory, water for the Atlantic). The mask is sampled on a
 * 9 x 5 lattice across the rectangle; if even a tiny label would straddle a shore, the anchor is
 * slid along a spiral of nearby points until one fits.
 */
function fitOnSurface(cx: number, cz: number, w: number, h: number, wantLand: boolean): { x: number; z: number; scale: number } {
  const fits = (x: number, z: number, sc: number) => {
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) {
      const [u, v] = toSheet(x + (i / 4 - 1) * (w * sc) / 2, z + (j / 2 - 1) * (h * sc) / 2)
      if (isLandAt(u, v) !== wantLand) return false
    }
    return true
  }
  for (let ring = 0; ring < 40; ring++) {
    // ring 0 is the anchor itself; later rings sit on circles of growing radius (4 world units per step)
    const n = ring === 0 ? 1 : 12
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      const x = cx + Math.cos(a) * ring * 4, z = cz + Math.sin(a) * ring * 4
      for (let sc = 1; sc >= 0.5; sc -= 0.05) if (fits(x, z, sc)) return { x, z, scale: sc }
    }
  }
  return { x: cx, z: cz, scale: 0.5 }
}

/** Colony names drawn on two centred lines, at a larger font than the one-line names (Rhode Island's wedge is tiny).
 *  Rhode Island's top line is scaled up to the width of the lower one, so both lines are justified
 *  to the same left and right edges while the lower line and the block's bottom edge stay put. */
const TWO_LINE: Record<string, { lines: string[]; px: number; topFitWidth?: boolean }> = {
  'Rhode Island': { lines: ['RHODE', 'ISLAND'], px: 66, topFitWidth: true },
  'New Jersey': { lines: ['NEW', 'JERSEY'], px: 60 },
}
// One texture per colony name, shared by the layout (aspect) and the drawn labels (also used by the forest clearance).
const colonyTextures = new Map<string, ReturnType<typeof inkTexture>>()
function colonyTexture(name: string) {
  if (!colonyTextures.has(name)) {
    const two = TWO_LINE[name]
    colonyTextures.set(name, two ? inkTextureLines(two.lines, two.px, 3, '#2b1d12', 0.85, false, two.topFitWidth) : inkTexture(name.toUpperCase(), 52, 3, '#2b1d12', 0.85))
  }
  return colonyTextures.get(name)!
}
/** Text aspect of a colony name; pass to getLayout() so every caller shares the same label rectangles. */
export const colonyLabelAspect = (name: string) => colonyTexture(name).aspect

/**
 * The drawn rectangle of a colony name.
 *
 * The shared layout uses a flat aspect for every name, but Rhode Island's name is set on two
 * lines, so its texture is far taller than that flat aspect. Drawing it with the flat aspect
 * squeezed the letters flat, so this one name is drawn with its own texture aspect instead.
 * Its bottom edge stays exactly where it was, so only the block grows upwards.
 */
export function labelDrawRect(l: { name: string; x: number; z: number; width: number; height: number }) {
  const t = colonyTexture(l.name)
  const bottomShift = (l.width * t.extraTopPx) / (2 * t.canvasW)
  const h = TWO_LINE[l.name] ? l.width / t.aspect : l.height
  const z = l.z - bottomShift + l.height / 2 - h / 2
  return { x: l.x, z, w: l.width, h }
}

export default function MapLabels() {
  const selectColonyByName = useColonyStore((s) => s.selectColonyByName)
  const openSettlements = useUiStore((s) => s.openSettlements)
  const openBritishAppalachian = useUiStore((s) => s.openBritishAppalachian)
  const openFrenchSettlements = useUiStore((s) => s.openFrenchSettlements)
  const openNativeTribes = useUiStore((s) => s.openNativeTribes)
  const openFloridaBritish = useUiStore((s) => s.openFloridaBritish)
  const openFourteenthColony = useUiStore((s) => s.openFourteenthColony)
  const items = useMemo(() => {
    const textures = colonyTextures
    const layout = getLayout(colonyLabelAspect)
    for (const l of layout.labels) colonyTexture(l.name)
    return layout.labels.map((l) => {
      const t = textures.get(l.name)!
      const r = labelDrawRect(l)
      return {
        key: l.name,
        name: l.name,
        tex: t.tex,
        width: r.w,
        height: r.h,
        pos: [r.x, heightAtXZ(l.x, l.z) + 0.5, r.z] as [number, number, number],
      }
    })
  }, [])

  const extra = useMemo(() => {
    // Big letters running along the Appalachian crest (south -> north), set just west of the crest
    // on the open land. The strip is shared with the forest and the peaks so nothing grows or
    // pokes through the lettering, and every edge vertex follows the ground it covers.
    const brit = inkTexture('British Territory', 64, 6, '#2b1d12', 0.7, true)
    void BRITISH_TERRITORY_LABEL
    const R = britRibbon()
    const bh = Math.min(R.half * 2, R.len / brit.aspect)
    const bw = bh * brit.aspect
    const NS = 64
    const bpos: number[] = [], buv: number[] = [], bidx: number[] = []
    for (let i = 0; i <= NS; i++) {
      const s = i / NS - 0.5
      const px = R.cx + R.dx * s * bw, pz = R.cz + R.dz * s * bw
      // baseline on the east side, tops on the west side; each edge follows the ground
      const bx = px - R.nx * bh / 2, bz = pz - R.nz * bh / 2
      const tx = px + R.nx * bh / 2, tz = pz + R.nz * bh / 2
      bpos.push(bx, heightAtXZ(bx, bz) + 0.8, bz, tx, heightAtXZ(tx, tz) + 0.8, tz)
      buv.push(i / NS, 0, i / NS, 1)
      if (i > 0) { const a = (i - 1) * 2; bidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    }
    const bgeo = new THREE.BufferGeometry()
    bgeo.setAttribute('position', new THREE.Float32BufferAttribute(bpos, 3))
    bgeo.setAttribute('uv', new THREE.Float32BufferAttribute(buv, 2))
    bgeo.setIndex(bidx)
    const bf = { x: 0, z: 0, scale: 1 }; void bf; void fitOnSurface
    // "ATLANTIC" over "OCEAN", left to right, faint and flat on the water.
    const atl = inkTextureLines(['ATLANTIC', 'OCEAN'], 72, 14, '#e6eef2', 0.4, true)
    const aw = ATLANTIC_LABEL.width
    const ah = aw / atl.aspect
    const [ax0, az0] = toWorld(ATLANTIC_LABEL.u, ATLANTIC_LABEL.v)
    const af = fitOnSurface(ax0, az0, aw, ah, false)
    // "GULF OF MEXICO": same style as the Atlantic, on the water south-west of Florida.
    const gulf = inkTextureLines(['GULF OF', 'MEXICO'], 72, 14, '#e6eef2', 0.4, true)
    const gw = GULF_OF_MEXICO_LABEL.width
    const gh = gw / gulf.aspect
    const [gx0, gz0] = toWorld(GULF_OF_MEXICO_LABEL.u, GULF_OF_MEXICO_LABEL.v)
    const gf = fitOnSurface(gx0, gz0, gw, gh, false)
    // "Maine" over "(Massachusetts)": small ink on the purple country in the north-east,
    // just below the battlefield.
    const maine = inkTextureLines(['Maine', '(Massachusetts)'], 56, 6, '#2b1d12', 0.72, true)
    const mw = 21
    const mh = mw / maine.aspect
    const [mx0, mz0] = toWorld(0.801, 0.2760)
    const mf = fitOnSurface(mx0, mz0, mw, mh, true)
    // "French Territory" / "Spanish Territory": larger, darker ink flat on the land, each with its
    // flag standing just above it (the shared territory module owns both positions).
    const terr = territoryWords().map((w) => {
      const t = inkTextureLines(w.lines, w.px, 4, '#2b1d12', 0.7, true)
      return { key: w.key, tex: t.tex, width: w.width, height: w.height, pos: [w.x, heightAtXZ(w.x, w.z) + 0.5, w.z] as [number, number, number] }
    })
    return {
      maine: { tex: maine.tex, width: mw * mf.scale, height: mh * mf.scale, pos: [mf.x, heightAtXZ(mf.x, mf.z) + 0.5, mf.z] as [number, number, number] },
      terr,
      gulf: { tex: gulf.tex, width: gw * gf.scale, height: gh * gf.scale, pos: [gf.x, WATER_Y + 0.08, gf.z] as [number, number, number] },
      brit: { tex: brit.tex, geo: bgeo },
      atl: { tex: atl.tex, width: aw * af.scale, height: ah * af.scale, pos: [af.x, WATER_Y + 0.08, af.z] as [number, number, number] },
    }
  }, [])

  return (
    <group>
      {items.map((it) => (
        <mesh
          key={it.key}
          position={it.pos}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={4}
          onClick={(e: { stopPropagation: () => void }) => {
            // Clicking a colony's name brings up its delegates, like clicking its flag does.
            e.stopPropagation()
            selectColonyByName(it.name)
          }}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        >
          <planeGeometry args={[it.width, it.height]} />
          <meshBasicMaterial map={it.tex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      {/* British Territory: rotated 90 deg counter-clockwise seen from above, so it reads
          bottom-to-top (south -> north). Clicking the lettering opens the story of the
          British territory west of the colonies. */}
      <mesh
        geometry={extra.brit.geo}
        renderOrder={4}
        frustumCulled={false}
        onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openBritishAppalachian() }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <meshBasicMaterial map={extra.brit.tex} transparent depthWrite={false} depthTest={false} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {extra.terr.map((t, i) => (
        <mesh
          key={'terr' + i}
          position={t.pos}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={4}
          onClick={(e: { stopPropagation: () => void }) => {
            // The Gulf coast lettering opens the French and Spanish settlements' story; the
            // northern "French Settlements" lettering opens the French-Canadian one.
            if (t.key === 'french') { e.stopPropagation(); openSettlements(); return }
            if (t.key === 'frenchNorth') { e.stopPropagation(); openFrenchSettlements(); return }
            // The "Native American Reserve" lettering opens the story of the tribes.
            if (t.key === 'native') { e.stopPropagation(); openNativeTribes(); return }
            // The "British Territory" lettering on the Florida peninsula opens the story
            // of the British Floridas.
            if (t.key === 'british') { e.stopPropagation(); openFloridaBritish(); return }
            // The "BRITISH TERRITORY" lettering at the northern outpost, north of the
            // Maine purple, opens the story of the northern territories.
            if (t.key === 'north') { e.stopPropagation(); openFourteenthColony(); return }
          }}
          onPointerOver={() => { if (t.key === 'french' || t.key === 'frenchNorth' || t.key === 'native' || t.key === 'british' || t.key === 'north') document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        >
          <planeGeometry args={[t.width, t.height]} />
          <meshBasicMaterial map={t.tex} transparent depthWrite={false} depthTest={false} toneMapped={false} />
        </mesh>
      ))}
      {/* "Maine" over "(Massachusetts)", on the purple country below the battlefield. */}
      <mesh position={extra.maine.pos} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <planeGeometry args={[extra.maine.width, extra.maine.height]} />
        <meshBasicMaterial map={extra.maine.tex} transparent depthWrite={false} depthTest={false} toneMapped={false} />
      </mesh>
      <mesh position={extra.gulf.pos} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <planeGeometry args={[extra.gulf.width, extra.gulf.height]} />
        <meshBasicMaterial map={extra.gulf.tex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Flat on the water, text running west -> east (rotation.x = -PI/2 only). */}
      <mesh position={extra.atl.pos} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <planeGeometry args={[extra.atl.width, extra.atl.height]} />
        <meshBasicMaterial map={extra.atl.tex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
