// Trees, scattered over the land and instanced so the whole forest costs one
// draw call. Placement is deterministic, and trees avoid the beach, the high
// peaks and the colony capitals.
import React from 'react'
import * as THREE from 'three'
import { useMemo } from 'react'
import { inBritRibbon } from './britRibbon'
import { toWorld, heightAt, isLandAt, inlandAt, distanceToPolyline, colonyIndexAt, mulberry32, BEACH_W, pacificU, MAP_W, MAP_D, inExtraLake } from './terrain'
import { COLONIES, RIDGE } from './mapGeometry'

/** No trees grow inside the colony outlines: the colonies must stay legible. */
import { getLayout } from './labelLayout'
import { labelDrawRect } from './MapLabels'
import { colonyLabelAspect } from './MapLabels'
import { territoryWords, clearOfTerritory } from './territory'
import { inMaine } from './maineRegion'

/** Total trees, and the share of each zone. */
export const TREE_COUNT = 1650
// Shares of the whole forest. There is no colony share: the colonies carry no trees, and their
// old share is spread over the remaining zones so the total count is unchanged.
const RIDGE_SHARE = 0.330 // dense band along the Appalachians (within RIDGE_BAND of the crest, sheet units)
const WEST_SHARE = 0.237 // broad scatter over British territory, on the sheet
const FAR_SHARE = 0.309 // far west: the land beyond the sheet's west edge (u < 0)
const SOUTH_SHARE = 0.124 // the southern coast by the Gulf of Mexico (the guessed coastline)
const TREE_SCALE = 2 // trees are twice their former size
const RIDGE_BAND = 0.03
/** The four new cabins in the British territory: the ground about them is kept clear of trees. */
const CABIN_CLEARINGS: [number, number][] = [
  [0.8490, 0.2510], [0.8890, 0.2290],   // along the coast, between the French flag and the wood
  [0.7685, 0.3015], [0.7835, 0.2905],   // north-east of the lighthouse
]

/** A hand-built tree: tapered trunk plus layered foliage cones. */
function makeTreeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []

  const trunk = new THREE.CylinderGeometry(0.09, 0.16, 1.15, 7, 2)
  trunk.translate(0, 0.58, 0)
  parts.push(trunk)

  const tiers = [
    { r: 0.66, h: 0.82, y: 1.12 },
    { r: 0.52, h: 0.76, y: 1.56 },
    { r: 0.34, h: 0.66, y: 1.96 },
  ]
  for (const t of tiers) {
    const cone = new THREE.ConeGeometry(t.r, t.h, 9, 2)
    cone.translate(0, t.y, 0)
    parts.push(cone)
  }

  const merged = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return merged!
}

/** Minimal geometry merge (avoids pulling in the BufferGeometryUtils addon). */
function mergeGeometries(geoms: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const attrNames = Object.keys(geoms[0].attributes)
  const out = new THREE.BufferGeometry()
  for (const name of attrNames) {
    const itemSize = geoms[0].attributes[name].itemSize
    const total = geoms.reduce((s, g) => s + g.attributes[name].array.length, 0)
    const arr = new Float32Array(total)
    let offset = 0
    for (const g of geoms) {
      arr.set(g.attributes[name].array as Float32Array, offset)
      offset += g.attributes[name].array.length
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, itemSize))
  }
  let indexTotal = 0
  for (const g of geoms) indexTotal += g.index ? g.index.count : g.attributes.position.count
  const indices = new Uint32Array(indexTotal)
  let io = 0
  let vo = 0
  for (const g of geoms) {
    const count = g.index ? g.index.count : g.attributes.position.count
    if (g.index) {
      for (let i = 0; i < count; i++) indices[io++] = g.index.array[i] + vo
    } else {
      for (let i = 0; i < count; i++) indices[io++] = i + vo
    }
    vo += g.attributes.position.count
  }
  out.setIndex(new THREE.BufferAttribute(indices, 1))
  return out
}

export default function Forest({ count = TREE_COUNT }: { count?: number }) {
  const { geometry, matrices } = useMemo(() => {
    const rand = mulberry32(424242)
    const treeGeo = makeTreeGeometry()
    const matrices: THREE.Matrix4[] = []
    const dummy = new THREE.Object3D()
    // Colony-name rectangles (shared layout): no tree may stand on or within 2 units of a name.
    const nameBoxes = getLayout(colonyLabelAspect).labels
    // ...and the big "French Territory" / "Spanish Territory" lettering is just as clear.
    const territory = territoryWords()
    const capitals = COLONIES.map((c) => toWorld(c.capital.u, c.capital.v))
    // No colony zone: trees inside the colony outlines are skipped entirely, so the other
    // zones keep their own shares and the rest of the map is left exactly as it was.
    const quota = { ridge: Math.round(count * RIDGE_SHARE), west: Math.round(count * WEST_SHARE), far: Math.round(count * FAR_SHARE), south: Math.round(count * SOUTH_SHARE) }
    const got = { ridge: 0, west: 0, far: 0, south: 0 }
    // The trees of the ordinary scatter over the middle of the map, kept so their density
    // can be measured and compared with the woodland in the far west.
    const middleTrees: number[] = []

    let tries = 0
    while (matrices.length < count && tries < count * 400) {
      tries++
      // Candidates over the whole sheet and the land west of it; the zone tests decide what is kept.
      const u = -1.35 + rand() * 2.35, v = rand()
      // West of the western range the country is open: only a sparse scatter of trees, well
      // inland from the Pacific shore.
      if (u < -0.66) {
        const fromCoast = (u - pacificU(v)) * MAP_W
        if (fromCoast < 32 || rand() > 0.22) continue
      }
      if (!isLandAt(u, v)) continue
      // No trees in the western lakes.
      if (inExtraLake(u, v)) continue // also excludes the lakes and the sea
      if (u > 1 || (u < 0 && v > 0.8)) continue
      { const [bx, bz] = toWorld(u, v); if (inBritRibbon(bx, bz)) continue } // keep the BRITISH TERRITORY lettering clear
      if (inlandAt(u, v) < BEACH_W + 2) continue // not on the beach / cliff lip
      // No trees anywhere inside a colony outline: the colonies stay clear.
      if (colonyIndexAt(u, v) >= 0) continue
      // Maine is open country too: the ground north of Massachusetts wears Massachusetts'
      // colour, and nothing grows on it.
      if (inMaine(u, v)) continue
      const nearRidge = distanceToPolyline(u, v, RIDGE) < RIDGE_BAND
      let zone: 'ridge' | 'west' | 'far' | 'south'
      if (nearRidge) zone = 'ridge'
      // The southern coast along the Gulf of Mexico: a hand-guessed coastline that was bare.
      else if (u >= 0 && u < 0.36 && v > 0.78) zone = 'south'
      else zone = u < 0 ? 'far' : 'west'
      if (got[zone] >= quota[zone]) continue
      const [wx, wz] = toWorld(u, v)
      let tooClose = false
      for (const [cx, cz] of capitals) if (Math.hypot(cx - wx, cz - wz) < 9) { tooClose = true; break }
      if (tooClose) continue
      if (nameBoxes.some((l) => {
        // The cleared patch matches the drawn name (Rhode Island's is taller than the flat one).
        const r = labelDrawRect(l)
        return Math.abs(wx - r.x) < r.w / 2 + 2 && Math.abs(wz - r.z) < r.h / 2 + 2
      })) continue
      if (!clearOfTerritory(wx, wz, territory, 5)) continue
      // No trees inside North Carolina's livestock pen.
      if (Math.abs(u - 0.385) < 0.020 && Math.abs(v - 0.638) < 0.012) continue
      // No trees in the middle of Georgia's cotton fields.
      if (Math.abs(u - 0.365) < 0.030 && Math.abs(v - 0.775) < 0.014) continue
      // No trees beside the four new cabins in the British territory.
      if (CABIN_CLEARINGS.some(([cu, cv]) => Math.abs(u - cu) < 0.016 && Math.abs(v - cv) < 0.012)) continue
      // No tree growing right beside the horse and buggy in Pennsylvania.
      if (Math.hypot(u - 0.559, v - 0.442) < 0.012) continue
      // No trees on the northern British fort, its cannon or its lettering. The clearing
      // around the fort is a shade wider, so the trees stand back from the flag.
      if (u > 0.766 && u < 0.902 && v > 0.152 && v < 0.252) continue
      // No trees over the battlefield in the northern field, so nothing covers the lines.
      if (u > 0.735 && u < 0.835 && v > 0.225 && v < 0.288) continue
      // The lone tree at the bottom of New Hampshire is gone.
      {
        const [tu, tv] = [u, v]
        if (Math.abs(tu - 0.6765) < 0.012 && Math.abs(tv - 0.3635) < 0.006) continue
      }
      got[zone]++
      if (zone === 'west') middleTrees.push(u, v)

      const h = heightAt(u, v)
      const scale = (0.8 + rand() * 0.7) * TREE_SCALE
      dummy.position.set(wx, h - 0.15, wz)
      dummy.rotation.y = rand() * Math.PI * 2
      dummy.scale.set(scale * (0.85 + rand() * 0.3), scale, scale * (0.85 + rand() * 0.3))
      dummy.updateMatrix()
      matrices.push(dummy.matrix.clone())
    }

    // A belt of woodland along the north-east of the map. The old chart the map was traced
    // from runs in a dead straight line along that coast, and a straight line of cliff
    // reads as an error; a wood along the top of it reads as country.
    {
      const belt = mulberry32(90210)
      let placed = 0
      let tries = 0
      while (placed < 190 && tries < 20000) {
        tries++
        const u = 0.76 + belt() * 0.17
        const v = 0.02 + belt() * 0.19
        if (!isLandAt(u, v)) continue
        // Off the sand, but close enough to the shore to belong to that coast.
        const inland = inlandAt(u, v)
        if (inland < 3.9 || inland > 30) continue
        // Keep the outpost, its flag and its lettering in the open. The clearing is a
        // little wider now, so the trees stand back from the flag and the fort's base.
        if (Math.abs(u - 0.820) < 0.050 && Math.abs(v - 0.190) < 0.038) continue
        // No trees over the battlefield in the northern field.
        if (u > 0.735 && u < 0.835 && v > 0.225 && v < 0.288) continue
        // Nothing grows in Maine.
        if (inMaine(u, v)) continue
        const [wx, wz] = toWorld(u, v)
        const h = heightAt(u, v)
        const scale = (0.65 + belt() * 0.8) * TREE_SCALE
        dummy.position.set(wx, h - 0.15, wz)
        dummy.rotation.y = belt() * Math.PI * 2
        dummy.scale.set(scale * (0.85 + belt() * 0.3), scale, scale * (0.85 + belt() * 0.3))
        dummy.updateMatrix()
        matrices.push(dummy.matrix.clone())
        placed++
      }
    }
    // A second fringe, right on the edges of the sheet itself, where the land is cut off
    // square. Without it the map ends in a ruled line; with it, the country carries on
    // out of sight past the edge of the paper.
    {
      const edge = mulberry32(31415)
      let placed = 0
      let tries = 0
      while (placed < 150 && tries < 16000) {
        tries++
        const u = 0.9 + edge() * 0.1
        const v = edge() * 0.3
        if (!isLandAt(u, v)) continue
        if (inlandAt(u, v) < 1.5) continue
        const fromNorth = v * MAP_D
        const fromEast = (1 - u) * MAP_W
        if (Math.min(fromNorth, fromEast) > 16) continue
        if (Math.abs(u - 0.820) < 0.050 && Math.abs(v - 0.190) < 0.038) continue
        const [wx, wz] = toWorld(u, v)
        const h = heightAt(u, v)
        const scale = (0.6 + edge() * 0.8) * TREE_SCALE
        dummy.position.set(wx, h - 0.15, wz)
        dummy.rotation.y = edge() * Math.PI * 2
        dummy.scale.set(scale * (0.85 + edge() * 0.3), scale, scale * (0.85 + edge() * 0.3))
        dummy.updateMatrix()
        matrices.push(dummy.matrix.clone())
        placed++
      }
    }
    // The woodland in the far west: the country between the western range and the Pacific
    // coast, from the north of the map down towards the Gulf, but stopping well clear of
    // the Alamo. It runs right out to the coast, and it is a quarter denser than the
    // ordinary scatter over the middle of the map.
    {
      // The Alamo's own ground: no tree may stand near it, and the Texas country around it
      // is kept clear as well.
      const ALAMO_U = -0.6175
      const ALAMO_V = 0.8700
      const ALAMO_RU = 0.30
      const ALAMO_RV = 0.22
      // How far south the woodland reaches, in sheet units: the whole map.
      const FAR_WEST_V1 = 1.0
      // How the middle of the map is measured: the same grid over both places.
      const GRID = 90
      const middleArea = { cells: 0, unit: (0.96 / GRID) * (0.96 / GRID) }
      let midCells = 0
      for (let j = 0; j < GRID; j++) {
        for (let i = 0; i < GRID; i++) {
          const u = 0.02 + (i / GRID) * 0.96
          const v = 0.02 + (j / GRID) * 0.96
          if (!isLandAt(u, v)) continue
          if (inExtraLake(u, v)) continue
          if (colonyIndexAt(u, v) >= 0) continue
          if (distanceToPolyline(u, v, RIDGE) < RIDGE_BAND) continue
          if (u >= 0 && u < 0.36 && v > 0.78) continue
          midCells++
        }
      }
      const middleDensity = midCells > 0 ? middleTrees.length / 2 / (midCells * middleArea.unit) : 0
      // The land the far-west woodland covers, measured in sheet units.
      let farArea = 0
      for (let j = 0; j < GRID; j++) {
        const v = 0.02 + (j / GRID) * (FAR_WEST_V1 - 0.02)
        const coast = pacificU(v)
        const cellW = (-0.66 - coast) / GRID
        const cellH = (FAR_WEST_V1 - 0.02) / GRID
        for (let i = 0; i < GRID; i++) {
          const u = coast + (i / GRID) * (-0.66 - coast)
          if (!isLandAt(u, v)) continue
          if (inExtraLake(u, v)) continue
          farArea += cellW * cellH
        }
      }
      const target = Math.round(middleDensity * farArea * 1.25)
      const wood = mulberry32(97531)
      let placed = 0
      let tries = 0
      while (placed < target && tries < target * 600 && tries < 400000) {
        tries++
        const v = 0.02 + wood() * (FAR_WEST_V1 - 0.02)
        const coast = pacificU(v)
        // From just inland of the Pacific shore out to the eastern edge of the woodland.
        const u = coast + 0.02 + wood() * (-0.66 - coast - 0.02)
        if (!isLandAt(u, v)) continue
        if (inExtraLake(u, v)) continue
        // Off the sand, but close enough to the shore that the wood reaches the coast.
        if (inlandAt(u, v) < 4) continue
        // Nothing near the Alamo at all: the Texas country around the mission is left bare.
        const du = (u - ALAMO_U) / ALAMO_RU
        const dv = (v - ALAMO_V) / ALAMO_RV
        if (du * du + dv * dv < 1) continue
        const [wx, wz] = toWorld(u, v)
        // The "British Territory" lettering lies in this country: no tree may stand on it.
        if (inBritRibbon(wx, wz)) continue
        if (!clearOfTerritory(wx, wz, territory, 5)) continue
        const h = heightAt(u, v)
        const scale = (0.7 + wood() * 0.75) * TREE_SCALE
        dummy.position.set(wx, h - 0.15, wz)
        dummy.rotation.y = wood() * Math.PI * 2
        dummy.scale.set(scale * (0.85 + wood() * 0.3), scale, scale * (0.85 + wood() * 0.3))
        dummy.updateMatrix()
        matrices.push(dummy.matrix.clone())
        placed++
      }
    }
    return { geometry: treeGeo, matrices }
  }, [count])

  const ref = React.useRef<THREE.InstancedMesh>(null)
  React.useEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [matrices])

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, matrices.length]} castShadow receiveShadow>
      <meshStandardMaterial color="#4f6b3c" roughness={0.92} metalness={0} flatShading />
    </instancedMesh>
  )
}
