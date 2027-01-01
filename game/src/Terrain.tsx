// The land itself: a heightfield mesh built from the land mask, coloured as an aged
// map. Regional colour is painted ONLY inside the colony polygons; everything else
// (British territory) stays neutral parchment/olive.
import * as THREE from 'three'
import { useColonyStore } from './colonyStore'
import { useUiStore } from './uiStore'
import { useMemo } from 'react'
import { getMapField, GX, GZ, gridU, gridV, toWorld, colonyIndexAt, COLONY_SHAPES, SHORE_H, SEA_FLOOR, BEACH_W, ridgeUAt, fbm, pacificU, MAP_W, MAP_D, shoreShift} from './terrain'
import { makeParchment } from './parchment'
import { tribalFlagSpot } from './territory'
import { inMaine } from './maineRegion'
import { usePalette } from './palette'

/** The paper texture repeats once per PAPER_TILE world units (UV = position.xz / PAPER_TILE). */
const PAPER_TILE = 90

export default function Terrain() {
  // A click on the open map closes the delegate window.
  const closePanel = useColonyStore((s) => s.closePanel)
  // The delegate panel only closes when the player clicks away from it if they asked
  // for that in the menu; otherwise it stays on top.
  const autoHidePanel = useUiStore((s) => s.autoHidePanel)
  const closeMenu = useUiStore((s) => s.closeMenu)
  const dismissPanel = () => { if (autoHidePanel) closePanel(); closeMenu() }
  const palette = usePalette()
  const groupTint = useMemo(() => ({
    newEngland: new THREE.Color(palette.groups.newEngland),
    middle: new THREE.Color(palette.groups.middle),
    southern: new THREE.Color(palette.groups.southern),
  }), [palette])
  const { geometry, snowGeometry, parchment, backdropTex } = useMemo(() => {
    const f = getMapField()
    const nx = GX + 1, nz = GZ + 1
    const positions = new Float32Array(nx * nz * 3)
    const colors = new Float32Array(nx * nz * 3)
    // How much snow lies on each vertex: the far north is covered in it. The white skin
    // of snow is drawn as its own layer over the terrain, because the parchment texture
    // itself is too tan to read as snow. The skin is a little see-through, so the ground
    // shows faintly through the snow.
    const snowAlpha = new Float32Array(nx * nz)
    const SNOW_OPACITY = 0.3024
    const uvs = new Float32Array(nx * nz * 2)
    const indices = new Uint32Array(GX * GZ * 6)

    const paper = new THREE.Color('#d9c49b')
    const olive = new THREE.Color('#a9a672') // British territory: neutral olive-parchment
    const farWest = new THREE.Color('#8f9a7c') // cooler, duller green-grey for the far west
    const dryPatch = new THREE.Color('#b7ab7c') // dry-grass patches
    const mossPatch = new THREE.Color('#7f9068') // darker meadow patches
    const sand = new THREE.Color('#ead9b0')
    const snow = new THREE.Color('#f2f7fb') // winter white in the far north
    const snowBright = new THREE.Color('#ffffff') // the top of the map is bright, clean white
    const floor = new THREE.Color('#284052') // sea floor: deep blue-grey
    const southBrown = new THREE.Color('#55391a') // the southern country: brown, dry and dark
    const c = new THREE.Color()
    // Where the Native American Reserve's feather banner stands, and how far the diagonal
    // runs from it to the southern tip of the map (the south-west corner of the land).
    const SW_FLAG = [tribalFlagSpot().x, tribalFlagSpot().z]
    const SW_SPAN = 572

    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const idx = j * nx + i
        const u = gridU(i), v = gridV(j)
        const [wx, wz] = toWorld(u, v)
        // The shore's own outline, so the coast follows the artwork and not the grid.
        const [x, z] = shoreShift(wx, wz)
        const h = f.heights[idx]
        positions[idx * 3] = x
        positions[idx * 3 + 1] = h
        positions[idx * 3 + 2] = z
        // World-space UVs: the paper tiles evenly in metres, independent of the grid
        // resolution. (Grid-space UVs stretched the texture differently per axis and
        // showed up as a visible grid over the western terrain.)
        uvs[idx * 2] = x / PAPER_TILE
        uvs[idx * 2 + 1] = z / PAPER_TILE

        // British territory colour: warm olive near the settled colonies, grading to a cooler,
        // duller green-grey in the far west. The gradient parameter is distance west of the crest
        // (sheet units), reaching full strength 0.3 sheet units (~93 world units) beyond it, plus
        // a mild northward push so the far north also cools. Two fbm octaves of different scale add
        // dry/mossy patches so the ground never reads as one flat sheet.
        const gW = Math.min(1, Math.max(0, (ridgeUAt(v) - u + 0.02) / 0.3))
        const gN = Math.min(1, Math.max(0, (0.36 - v) / 0.3)) * 0.5
        const grad = Math.min(1, gW * 0.85 + gN)
        const n1 = fbm(x * 0.035 + 200, z * 0.035, 3) // broad, ~+-0.3
        const n2 = fbm(x * 0.16 - 50, z * 0.16 + 80, 2) // fine mottling
        const n3 = fbm(x * 0.07 + 900, z * 0.07 - 400, 3) // middle scale, for the broken snow line
        // How much snow lies on this ground: the country north of the French settlements
        // flag, right across to the western edge of the map. The snow line wandens with
        // three different scales of noise, so the edge of the snow is broken and random
        // rather than a ruled line.
        const snowBand = Math.min(1, Math.max(0, (0.30 - v) / 0.18))
        const snowAmt = snowBand * Math.min(1.25, Math.max(0, 0.9 + 0.45 * n1 + 0.55 * n2 + 0.35 * n3))
        // The dry brown of the south-west: the gradient begins at the Native American
        // Reserve's banner and runs south-west at 45 degrees, deepening slowly all the way
        // to the southern tip of the map. It is measured in world units along that diagonal,
        // so the country north and east of the banner stays as it was.
        const swProj = (wx - SW_FLAG[0]) * -0.7071 + (wz - SW_FLAG[1]) * 0.7071
        const swBand = Math.min(1, Math.max(0, (swProj + 25) / SW_SPAN))
        const britain = (out: THREE.Color) => {
          out.copy(paper).lerp(olive, 0.38).lerp(farWest, 0.15 + 0.7 * grad)
          const p1 = Math.min(1, Math.max(0, n1 * 2.2))
          const p2 = Math.min(1, Math.max(0, -n1 * 2.2))
          out.lerp(dryPatch, 0.45 * p1).lerp(mossPatch, 0.4 * p2)
          // The dry brown of the south-west, its edge broken by the same noise as the rest.
          if (swBand > 0) out.lerp(southBrown, 0.58 * swBand * (0.65 + 0.55 * n1))
          out.multiplyScalar(1 + n2 * 0.22)
          if (snowAmt > 0) {
            // The further north, the brighter and cleaner the snow.
            const bright = Math.min(1, Math.max(0, (0.23 - v) / 0.11))
            out.lerp(snow.clone().lerp(snowBright, bright), Math.min(1, snowAmt))
          }
        }
        const offSheet = u < 0 || u > 1 || v < 0 || v > 1
        if (offSheet) {
          britain(c)
          // The snow lies on the land only.
          if (h > SEA_FLOOR + 0.5) snowAlpha[idx] = Math.min(1, snowAmt) * SNOW_OPACITY
          // A sandy lip along the best-guess Pacific coast in the far west.
          if (u < -1) {
            const coast = (u - pacificU(v)) * MAP_W
            if (coast >= 0 && coast < BEACH_W) c.lerp(sand, 0.85 * (1 - coast / BEACH_W))
          }
        } else if (h <= SEA_FLOOR + 0.5) {
          c.copy(floor)
        } else {
          // Regional tints only INSIDE a colony polygon; everything else is British territory.
          const k = colonyIndexAt(u, v)
          // Maine belongs to Massachusetts, so it wears Massachusetts' colour.
          const maine = k < 0 && inMaine(u, v)
          if (k >= 0) c.copy(paper).lerp(groupTint[COLONY_SHAPES[k].group as 'newEngland' | 'middle' | 'southern'], 0.72)
          else if (maine) c.copy(paper).lerp(groupTint.newEngland, 0.72)
          else {
            britain(c)
            snowAlpha[idx] = Math.min(1, snowAmt) * SNOW_OPACITY
          }
          if (maine) snowAlpha[idx] = Math.min(1, snowAmt) * SNOW_OPACITY
          // Sandy beach band along the shore (distance from the mask's shore, world units).
          // The band is measured from the point the ground actually occupies, so the sand
          // follows the smooth shoreline instead of the grid.
          const su = x / MAP_W + 0.5, sv = z / MAP_D + 0.5
          const px = Math.min(f.W - 1, Math.max(0, Math.floor(su * f.W))), py = Math.min(f.H - 1, Math.max(0, Math.floor(sv * f.H)))
          const d = f.inland[py * f.W + px]
          if (d < BEACH_W) c.lerp(sand, 0.85 * (1 - d / BEACH_W))
          // Slight darkening with height so the cliff face reads.
          if (h < SHORE_H - 0.6) c.multiplyScalar(0.8)
        }
        colors[idx * 3] = c.r; colors[idx * 3 + 1] = c.g; colors[idx * 3 + 2] = c.b
      }
    }

    let q = 0
    for (let j = 0; j < GZ; j++) {
      for (let i = 0; i < GX; i++) {
        const a = j * nx + i, b = a + 1, d = a + nx, e = d + 1
        indices[q++] = a; indices[q++] = d; indices[q++] = b
        indices[q++] = b; indices[q++] = d; indices[q++] = e
      }
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    geo.setIndex(new THREE.BufferAttribute(indices, 1))
    geo.computeVertexNormals()
    geo.computeBoundingSphere()

    // The snow skin: the same ground, a hair higher, painted white where the snow lies.
    // The colour attribute carries the snow's coverage in its alpha.
    const snowGeo = new THREE.BufferGeometry()
    snowGeo.setAttribute('position', geo.getAttribute('position'))
    snowGeo.setAttribute('normal', geo.getAttribute('normal'))
    snowGeo.setAttribute('uv', geo.getAttribute('uv'))
    const snowCols = new Float32Array(nx * nz * 4)
    for (let i = 0; i < nx * nz; i++) {
      snowCols[i * 4] = 1; snowCols[i * 4 + 1] = 1; snowCols[i * 4 + 2] = 1
      snowCols[i * 4 + 3] = snowAlpha[i]
    }
    snowGeo.setAttribute('color', new THREE.BufferAttribute(snowCols, 4))
    snowGeo.setIndex(geo.getIndex())
    snowGeo.computeBoundingSphere()

    const parchment = makeParchment({ seamless: true })
    // The huge backdrop sheet reuses the same paper, tiled so the grain stays fine.
    const backdropTex = parchment.clone()
    backdropTex.repeat.set(40, 40)
    backdropTex.needsUpdate = true
    return { geometry: geo, snowGeometry: snowGeo, parchment, backdropTex }
  }, [])

  return (
    <group>
      {/* Backdrop "sheet of paper" below the sea floor so no pan or zoom shows a void. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -3.2, 0]} receiveShadow={false}>
        <planeGeometry args={[4000, 4000]} />
        <meshStandardMaterial map={backdropTex} color="#cdb98f" roughness={1} metalness={0} />
      </mesh>
      <mesh geometry={geometry} receiveShadow castShadow onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); dismissPanel() }}>
        <meshStandardMaterial vertexColors map={parchment} roughness={0.94} metalness={0} />
      </mesh>
      {/* The snow: a white skin over the far north, where the snow falls. It is drawn
          just above the ground and takes no clicks, so the map still responds normally. */}
      <mesh geometry={snowGeometry} position={[0, 0.06, 0]} renderOrder={2} raycast={() => {}}>
        <meshStandardMaterial vertexColors transparent depthWrite={false} roughness={0.9} metalness={0} />
      </mesh>
    </group>
  )
}
