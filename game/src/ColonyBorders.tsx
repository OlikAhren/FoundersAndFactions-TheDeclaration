// Ink lines on the map: every colony outline exactly once.
//
// The owner's request: the ink that traced the shoreline is gone - the Atlantic coast, the
// Gulf of Mexico and the shores of the Great Lakes no longer carry a drawn line where the
// land meets the water. Only the colony borders inland are inked now.
//
// The lines are flat ribbons draped on the terrain. A ribbon's height is the highest terrain
// sample across its width plus a small lift, so it never z-fights and survives the cliff
// slope at the shore. Ribbons are opaque, so overlapping ends can never darken.
import * as THREE from 'three'
import { useMemo } from 'react'
import { COLONY_SHAPES, heightAtXZ, toWorld, toSheet, inlandAt, offshoreAt, isLandAt, type Pt } from './terrain'
import { usePalette } from './palette'

const LIFT = 0.75
const STEP = 1.0 // world units between border samples
/** Border segments closer than this to the coast are left to the (thicker) coastline. */
const COAST_SNAP = 3.2 // border ends stop this far short of the shore so they never pile onto the coast ribbon
/** Two colonies' segments closer than this are treated as the same shared edge. */
const SHARE_DIST = 3.0

/** Build ribbon triangles for polylines; `lines` are world-space [x,z] runs. */
function ribbon(lines: Pt[][], width: number, out: { pos: number[]; idx: number[] }) {
  const half = width / 2
  for (const line of lines) {
    const n = line.length
    if (n < 2) continue
    const base = out.pos.length / 3
    for (let i = 0; i < n; i++) {
      // Tangent from the neighbours; normal is its perpendicular. The miter is
      // approximated by averaging the two segment directions (clamped so sharp
      // corners do not spike).
      const p = line[Math.max(0, i - 1)], q = line[Math.min(n - 1, i + 1)]
      let tx = q[0] - p[0], tz = q[1] - p[1]
      const tl = Math.hypot(tx, tz) || 1
      tx /= tl; tz /= tl
      const nx = -tz, nz = tx
      const [x, z] = line[i]
      // Flat across its width, following the centre line only. Sampling the
      // edges too made the ribbon drape down the coastal cliff and smear into
      // a thick blob instead of reading as a drawn line.
      const y = heightAtXZ(x, z) + LIFT
      out.pos.push(x - nx * half, y, z - nz * half, x + nx * half, y, z + nz * half)
      if (i > 0) {
        const a = base + (i - 1) * 2
        out.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
  }
}

/** Colony outlines as world-space runs, with shared edges and coast-hugging parts removed. */
function colonyRuns(): Pt[][] {
  // Spatial hash of already-drawn segment midpoints, remembering which colony drew them.
  const cell = SHARE_DIST
  const grid = new Map<string, number[]>() // key -> [colony, x, z, colony, x, z ...]
  const key = (cx: number, cz: number) => cx + ',' + cz
  const runs: Pt[][] = []

  COLONY_SHAPES.forEach((shape, ci) => {
    for (const ring of shape.rings) {
      // Densify the ring into ~STEP-long samples, in world space.
      const pts: Pt[] = []
      for (let e = 0; e < ring.length - 1; e++) {
        const [ax, az] = toWorld(ring[e][0], ring[e][1])
        const [bx, bz] = toWorld(ring[e + 1][0], ring[e + 1][1])
        const len = Math.hypot(bx - ax, bz - az)
        const steps = Math.max(1, Math.ceil(len / STEP))
        for (let s = 0; s < steps; s++) pts.push([ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps])
      }
      if (pts.length < 3) continue
      const m = pts.length
      // Decide per segment whether to keep it.
      const keep: boolean[] = []
      const mids: Pt[] = []
      for (let i = 0; i < m; i++) {
        const a = pts[i], b = pts[(i + 1) % m]
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
        mids.push([mx, mz])
        let ok = true
        // 0. Water: if the segment's ends or middle fall on water (ocean, bay or lake, per the
        //    mask) it is dropped, so no ink crosses the sea or a lake.
        for (const q of [a, b, [mx, mz] as Pt]) { const [qu, qv] = toSheet(q[0], q[1]); if (!isLandAt(qu, qv)) ok = false }
        // 1. On the coast: the border stops short of the shore, where the water's edge is left
        //    unmarked at the owner's request.
        const [u, v] = toSheet(mx, mz)
        // inland is 0 on water and offshore is 0 on land, so their sum is the distance to the shore.
        if (inlandAt(u, v) + offshoreAt(u, v) < COAST_SNAP) ok = false
        // 2. Shared with a colony drawn earlier (same edge traced twice).
        if (ok) {
          const cx = Math.floor(mx / cell), cz = Math.floor(mz / cell)
          search: for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
            const arr = grid.get(key(cx + dx, cz + dz))
            if (!arr) continue
            for (let k = 0; k < arr.length; k += 3) {
              if (arr[k] !== ci && Math.hypot(arr[k + 1] - mx, arr[k + 2] - mz) < SHARE_DIST) { ok = false; break search }
            }
          }
        }
        keep.push(ok)
      }
      // Register this ring's kept segments (after the check, so a colony never culls itself).
      for (let i = 0; i < m; i++) {
        if (!keep[i]) continue
        const k = key(Math.floor(mids[i][0] / cell), Math.floor(mids[i][1] / cell))
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k)!.push(ci, mids[i][0], mids[i][1])
      }
      // Join consecutive kept segments into runs (starting just after a gap).
      let start = keep.findIndex((k) => !k)
      if (start < 0) { start = 0 }
      let run: Pt[] = []
      for (let s = 0; s < m; s++) {
        const i = (start + s) % m
        if (keep[i]) {
          if (run.length === 0) run.push(pts[i])
          run.push(pts[(i + 1) % m])
        } else if (run.length) { runs.push(run); run = [] }
      }
      if (run.length) runs.push(run)
    }
  })
  // Fragments shorter than ~6 world units are just stubs left between two dropped stretches; drop them.
  // Short runs (>= 6 world units) are kept: the CT/RI and NJ/DE dividers are only ~9-12 units long.
  // Explicit CT/RI divider: from the Massachusetts border down to the shore, never culled (the share
  // and coast-snap tests above chop its two ends and leave a stub).
  const ct = COLONY_SHAPES.find((s) => s.name === 'Connecticut')
  if (ct) {
    const ring = ct.rings[0]
    const sel = ring.filter(([u, v]) => v >= 0.3845 && v <= 0.4005 && u >= 0.7245 && u <= 0.746 && !(u < 0.7 ))
    const first = sel.slice(0, sel.findIndex((p, i) => i > 0 && p[1] < sel[i - 1][1]) < 0 ? sel.length : undefined)
    if (first.length > 2) {
      const line: Pt[] = []
      for (let e = 0; e < first.length - 1; e++) {
        const [ax, az] = toWorld(first[e][0], first[e][1]), [bx, bz] = toWorld(first[e + 1][0], first[e + 1][1])
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP))
        for (let s = 0; s < n; s++) line.push([ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n])
      }
      line.push(toWorld(first[first.length - 1][0], first[first.length - 1][1]))
      // Continue the last direction while still on land, so the divider reaches the shore.
      const [lx, lz] = line[line.length - 1], [px, pz] = line[line.length - 4] ?? line[0]
      const dl = Math.hypot(lx - px, lz - pz) || 1
      for (let s = 1; s <= 14; s++) {
        const x = lx + ((lx - px) / dl) * s, z = lz + ((lz - pz) / dl) * s
        const [su, sv] = toSheet(x, z)
        if (!isLandAt(su, sv) || inlandAt(su, sv) < 1.2) break
        line.push([x, z])
      }
      runs.push(line)
    }
  }
  return runs.filter((r) => r.length >= 6)
}

export default function ColonyBorders() {
  const palette = usePalette()
  const borderGeo = useMemo(() => {
    const out = { pos: [] as number[], idx: [] as number[] }
    ribbon(colonyRuns(), palette.border.width, out)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3))
    g.setIndex(out.idx)
    return g
  }, [palette])

  return (
    <group>
      <mesh geometry={borderGeo} renderOrder={2} frustumCulled={false}>
        <meshBasicMaterial color={palette.border.color} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  )
}
