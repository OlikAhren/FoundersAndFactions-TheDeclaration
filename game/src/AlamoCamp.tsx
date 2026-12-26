// The camp round the Alamo: a Native settlement on the open ground to the west, north and east
// of the mission - teepees, people, cattle and patches of maize.
//
// The camp is a side detail, not the focus of the map: it stands off to the side of the Alamo
// rather than in front of it, and the player can reach it without the view changing.
//
// The spots are fixed, so the camp lands in the same place every time. Each one is checked
// against the land, the rocky range and the fishing settlement's cabins before it is used, so
// nothing stands in the water or inside a rock.
import * as THREE from 'three'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { heightAtXZ, toWorld, mulberry32, isLandAnywhere, gulfCoastDist } from './terrain'
import { COAST_CABINS } from './Landmarks'
import { peakSpots } from './Mountains'
import { nativeGeo, teepeeGeo, longhornGeo, NAT_MATS, TEEPEE_MATS, LONGHORN_MATS } from './Props'
import { WavingFlag } from './Flags'
import { useUiStore } from './uiStore'
import { MAP_W, MAP_D } from './mapGeometry'

/** Where the Alamo stands, in sheet space. The camp is placed round it. */
export const ALAMO_SITE = { u: -0.6175, v: 0.8700 }

/** How many of each. */
const TEEPEE_COUNT = 7
const NATIVE_COUNT = 9
const CATTLE_COUNT = 26
const CORN_FIELDS = 4

/** The mission's own walls reach about 13 world units; the camp stands clear of that. */
const MISSION_CLEAR = 18
/** How far the camp keeps off the shore and the cabins, in world units. */
const SHORE_CLEAR = 12
const CABIN_CLEAR = 13
/**
 * The rocky range crowds in behind the mission, but the mountains leave a hollow round the
 * Alamo and the range itself ends south of the mission. The camp stands in that clear ground.
 */
const HOLLOW = { x: -344, z: 227, r: 56 }
/** The sheet line where the rocky range ends. */
const RIDGE_END_V = 0.87

interface Spot { x: number; z: number; yaw: number; phase: number }

/**
 * The small Spanish flag that stands beside the mission, in world units from the Alamo's
 * centre, up on the north-east shoulder of the compound. It is the mark of the Spanish Crown
 * over the settlement, and it flies higher than the mission's walls.
 */
const SPANISH_FLAG = { dx: 10, dz: -8, scale: 0.62, extra: 5.7 }

/** The cabin row of the fishing settlement, in world units. */
const CABIN_POINTS = COAST_CABINS.map(([u, v]) => toWorld(u, v))

/** Whether a world point is ground the camp can use. */
function usable(x: number, z: number): boolean {
  const [u, v] = [x / MAP_W + 0.5, z / MAP_D + 0.5]
  // West of the sheet the mask has no data, so the coast ring decides.
  if (!isLandAnywhere(u, v)) return false
  if (gulfCoastDist(u, v) < SHORE_CLEAR) return false
  if (Math.hypot(x - HOLLOW.x, z - HOLLOW.z) > HOLLOW.r && v < RIDGE_END_V) return false
  if (CABIN_POINTS.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < CABIN_CLEAR)) return false
  return true
}

/**
 * Places one kind of camp object on the open ground round the mission.
 *
 * The ground is walked in rings, from the mission outwards, and the angle is stepped round as
 * it goes, so the objects spread evenly over the whole clearing instead of filling one slice
 * of it. Each one takes the first spot that is free, so the camp always comes out the same
 * way and nothing is crowded out by anything else.
 */
function placeSpots(
  rand: () => number,
  taken: Spot[],
  count: number,
  minR: number,
  maxR: number,
  gap: number,
  radius: number,
  ringStep = 2,
): Spot[] {
  const [ax, az] = toWorld(ALAMO_SITE.u, ALAMO_SITE.v)
  const peaks = peakSpots()
  const out: Spot[] = []
  // The clearing runs from the west, round the north, to the east; the south is the Gulf.
  const angles = 120 // every three degrees, right round
  for (let r = minR; r <= maxR && out.length < count; r += ringStep) {
    for (let step = 0; step < angles && out.length < count; step++) {
      const angle = ((step * 3) * Math.PI) / 180
      const x = ax + Math.sin(angle) * r
      const z = az - Math.cos(angle) * r
      if (!usable(x, z)) continue
      if (Math.hypot(x - ax, z - az) < MISSION_CLEAR) continue
      if (peaks.some((p) => Math.hypot(x - p.x, z - p.z) < p.w * 0.5 + radius + 2)) continue
      if (taken.some((s) => Math.hypot(x - s.x, z - s.z) < gap + radius)) continue
      const spot: Spot = { x, z, yaw: rand() * Math.PI * 2, phase: rand() * Math.PI * 2 }
      out.push(spot)
      taken.push(spot)
    }
  }
  return out
}

/**
 * The cattle, spread evenly round the mission.
 *
 * Each beast is given its own slice of the circle and then looks for open ground, from its
 * band outwards, so the herd spreads evenly about the Alamo instead of bunching up on one
 * side of it. A beast that cannot find room in its own slice takes any free ground left in
 * the clearing. The camp's other work - the maize, the teepees and the people - is
 * respected: no beast stands on top of them.
 */
function cattleSpots(rand: () => number, taken: Spot[]): Spot[] {
  const [ax, az] = toWorld(ALAMO_SITE.u, ALAMO_SITE.v)
  const peaks = peakSpots()
  const out: Spot[] = []
  /** Whether a spot is open ground for a beast to stand on. */
  const free = (x: number, z: number) => {
    if (!usable(x, z)) return false
    if (Math.hypot(x - ax, z - az) < MISSION_CLEAR) return false
    if (peaks.some((p) => Math.hypot(x - p.x, z - p.z) < p.w * 0.5 + 9)) return false
    if (taken.some((s) => Math.hypot(x - s.x, z - s.z) < 10)) return false
    return true
  }
  const put = (x: number, z: number) => {
    const spot: Spot = { x, z, yaw: rand() * Math.PI * 2, phase: rand() * Math.PI * 2 }
    out.push(spot)
    taken.push(spot)
    return spot
  }
  for (let i = 0; i < CATTLE_COUNT; i++) {
    const base = (i / CATTLE_COUNT) * Math.PI * 2
    // The herd stands in bands, so the beasts spread about the mission instead of all
    // crowding into the nearest ring.
    const r0 = 28 + (i % 4) * 9
    let placed = false
    const jitter = [0, 0.08, -0.08, 0.16, -0.16, 0.24, -0.24, 0.34, -0.34, 0.44, -0.44, 0.56, -0.56, 0.68, -0.68]
    for (const dAng of jitter) {
      const angle = base + dAng
      for (let r = r0; r <= 66 && !placed; r += 1.25) {
        const x = ax + Math.sin(angle) * r
        const z = az - Math.cos(angle) * r
        if (!free(x, z)) continue
        put(x, z)
        placed = true
      }
      if (placed) break
    }
    // The east and the shore are taken by the Spanish settlement and the Gulf, so a beast
    // with no room in its own slice takes whatever ground is left in the clearing.
    if (!placed) {
      for (let angle = 0; angle < Math.PI * 2 && !placed; angle += 0.05) {
        for (let r = r0; r <= 66 && !placed; r += 1.25) {
          const x = ax + Math.sin(angle) * r
          const z = az - Math.cos(angle) * r
          if (!free(x, z)) continue
          put(x, z)
          placed = true
        }
      }
    }
  }
  return out
}

export default function AlamoCamp() {
  const openAlamo = useUiStore((s) => s.openAlamo)
  const spots = useMemo(() => {
    const rand = mulberry32(20251214)
    const taken: Spot[] = []
    // The cattle graze furthest out, then the maize, then the teepees, and the people last,
    // filling in around them.
    // The teepees stand first, on the open ground north and north-west of the mission, so
    // they are never crowded out by the cattle or the people.
    // The maize fields go down first: they are the ground the teepees stand around.
    const fields = placeSpots(rand, taken, CORN_FIELDS, 22, 34, 16, 6)
    const teepees = placeSpots(rand, taken, TEEPEE_COUNT, 20, 38, 16, 4)
    const natives = placeSpots(rand, taken, NATIVE_COUNT, 19, 36, 7, 2.5, 1.5)
    const cattle = cattleSpots(rand, taken)
    return { cattle, fields, teepees, natives }
  }, [])

  const geo = useMemo(() => ({
    teepee: teepeeGeo(),
    native: nativeGeo(),
    cow: longhornGeo(),
  }), [])

  // The Spanish flag stands beside the mission, so it moves with it.
  const [flagX, flagZ] = useMemo(() => {
    const [ax, az] = toWorld(ALAMO_SITE.u, ALAMO_SITE.v)
    return [ax + SPANISH_FLAG.dx, az + SPANISH_FLAG.dz]
  }, [])

  const tmp = useMemo(() => ({ o: new THREE.Object3D() }), [])
  const teepeeRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const nativeRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const cowRefs = useRef<(THREE.InstancedMesh | null)[]>([])

  // The teepees stand for good; the people and the cattle drift about their ground.
  useEffect(() => {
    const set = (refs: (THREE.InstancedMesh | null)[], list: Spot[], scale: number, lift: number) => {
      list.forEach((s, i) => {
        tmp.o.position.set(s.x, heightAtXZ(s.x, s.z) + lift, s.z)
        tmp.o.rotation.set(0, s.yaw, 0)
        tmp.o.scale.setScalar(scale)
        tmp.o.updateMatrix()
        for (const mesh of refs) if (mesh) mesh.setMatrixAt(i, tmp.o.matrix)
      })
      for (const mesh of refs) if (mesh) mesh.instanceMatrix.needsUpdate = true
    }
    set(teepeeRefs.current, spots.teepees, 1.2, -0.1)
  }, [spots, tmp])

  useFrame((st) => {
    const t = st.clock.elapsedTime
    const wander = (refs: (THREE.InstancedMesh | null)[], list: Spot[], scale: number, speed: number, reach: number) => {
      list.forEach((s, i) => {
        const a = t * speed + s.phase
        const rad = reach * (0.7 + (Math.abs(s.x * 13.7) % 4) * 0.3)
        const px = s.x + Math.cos(a) * rad
        const pz = s.z + Math.sin(a * 0.8) * rad * 0.6
        const vx = -Math.sin(a) * rad
        const vz = Math.cos(a * 0.8) * rad * 0.48
        tmp.o.position.set(px, heightAtXZ(px, pz) - 0.05, pz)
        tmp.o.rotation.set(0, Math.atan2(vx, vz) + Math.PI, 0)
        tmp.o.scale.setScalar(scale)
        tmp.o.updateMatrix()
        for (const mesh of refs) if (mesh) mesh.setMatrixAt(i, tmp.o.matrix)
      })
      for (const mesh of refs) if (mesh) mesh.instanceMatrix.needsUpdate = true
    }
    wander(nativeRefs.current, spots.natives, 1.5, 0.07, 5)
    wander(cowRefs.current, spots.cattle, 1.4, 0.05, 4)
  })

  const instances = (geos: THREE.BufferGeometry[], mats: THREE.Material[], refs: React.MutableRefObject<(THREE.InstancedMesh | null)[]>, count: number) =>
    geos.map((g, m) => (
      <instancedMesh
        key={m}
        ref={(mesh) => { refs.current[m] = mesh }}
        args={[g, mats[m], count]}
        castShadow
        frustumCulled={false}
      />
    ))

  return (
    <group>
      {instances(geo.teepee, TEEPEE_MATS, teepeeRefs, spots.teepees.length)}
      {instances(geo.native, NAT_MATS, nativeRefs, spots.natives.length)}
      {instances(geo.cow, LONGHORN_MATS, cowRefs, spots.cattle.length)}
      {spots.fields.map((f, i) => (
        <CampCorn key={i} x={f.x} z={f.z} />
      ))}
      {/* The small Spanish flag beside the mission: it opens the Alamo's own story. */}
      <WavingFlag
        kind="es"
        x={flagX}
        y={heightAtXZ(flagX, flagZ)}
        z={flagZ}
        scale={SPANISH_FLAG.scale}
        extra={SPANISH_FLAG.extra}
        phase={0.9}
        onClick={openAlamo}
      />
    </group>
  )
}

/** A small patch of maize in the camp's fields. */
function CampCorn({ x, z }: { x: number; z: number }) {
  const items = useMemo(() => {
    const out: { x: number; z: number }[] = []
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        out.push({ x: x + (c - 1) * 3.4, z: z + (r - 0.5) * 3.0 })
      }
    }
    return out
  }, [x, z])
  return (
    <group>
      {items.map((it, i) => (
        <group key={i} position={[it.x, heightAtXZ(it.x, it.z), it.z]}>
          <mesh position={[0, 1.4, 0]} castShadow>
            <boxGeometry args={[0.22, 2.8, 0.22]} />
            <meshStandardMaterial color="#3f6b34" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.9, 0]} castShadow>
            <boxGeometry args={[0.3, 0.55, 0.3]} />
            <meshStandardMaterial color="#c9a53a" roughness={0.85} />
          </mesh>
          <mesh position={[0.45, 1.5, 0]} rotation={[0, 0, -0.5]}>
            <planeGeometry args={[1.1, 0.6]} />
            <meshStandardMaterial color="#6f9a3f" side={THREE.DoubleSide} roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
