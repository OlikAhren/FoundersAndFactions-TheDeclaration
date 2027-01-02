// The travel scenes on the map: a postal rider carrying a letter to another colony, the
// Committee's carriage and buggy setting out for a new destination, and a column of British
// redcoats appearing where a rider was intercepted.
//
// Each move is started by the game store and played out here: the sprite walks the ground
// between the two state houses and the carriage's new home is recorded when it arrives.
// (No sound yet: the owner is bringing an mp3 to play instead.)
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { getLayout, housePosition } from './labelLayout'
import { labelDrawRect } from './MapLabels'
import { heightAtXZ } from './terrain'
import { useTravelStore, type TravelMove } from './travelStore'
import { useUiStore } from './uiStore'
import { makeHorseParts, RIDER_MATS, CARRIAGE_MATS, RIDER_SCALE, POSTAL_RIDER_SCALE, carriageHome, riderLine, landPath } from './Riders'
import { soldierGeo, BRITISH_SOLDIER_MATS } from './Props'

/** Where a colony's state house stands. */
export function housePos(colony: string): { x: number; z: number } {
  const h = housePosition(colony)
  return { x: h.x, z: h.z }
}

/** Where a colony's name is written on the map. */
export function labelPos(colony: string): { x: number; z: number } {
  const l = getLayout(() => 6).labels.find((q) => q.name === colony)
  if (!l) return housePos(colony)
  const r = labelDrawRect(l)
  return { x: r.x, z: r.z }
}

/** The rider's horse and rider, merged per material. */
const RIDER_GEOS = makeHorseParts(false)
/** The Committee's carriage: two cream horses and the buggy behind them. */
const CARRIAGE_GEOS = makeHorseParts(true)
/** A foot soldier, for the British column. */
const SOLDIER_GEOS = soldierGeo()


/**
 * The round trip a rider makes when the letter is for the colony it is already in: it rides
 * once around the state house and comes back to the line of riders.
 */
function houseLoopPath(colony: string, start: { x: number; z: number }): { x: number; z: number }[] {
  const h = housePos(colony)
  const r = Math.max(14, Math.hypot(start.x - h.x, start.z - h.z))
  const a0 = Math.atan2(start.z - h.z, start.x - h.x)
  const pts = [{ x: start.x, z: start.z }]
  const steps = 28
  for (let i = 1; i <= steps; i++) {
    const a = a0 - (i / steps) * Math.PI * 2
    pts.push({ x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r })
  }
  pts.push({ x: start.x, z: start.z })
  return pts
}

/** A travelling sprite: a postal rider, or the carriage and buggy. */
function Traveller({ move }: { move: TravelMove }) {
  const group = useRef<THREE.Group>(null)
  const finished = useRef(false)
  const removeMove = useTravelStore((s) => s.removeMove)
  const setCarriageColony = useTravelStore((s) => s.setCarriageColony)
  const isCarriage = move.kind === 'carriage'
  // A rider sets out from the line in front of its state house.
  const from = useMemo(
    () =>
      isCarriage
        ? carriageHome(move.fromColony)
        : (riderLine(move.fromColony, 1)[0] ?? housePos(move.fromColony)),
    [isCarriage, move.fromColony],
  )
  // It rides into the line in front of the colony it is bound for.
  const to = useMemo(
    () =>
      isCarriage
        ? carriageHome(move.toColony)
        : (riderLine(move.toColony, 1)[0] ?? housePos(move.toColony)),
    [isCarriage, move.toColony],
  )
  const geos = isCarriage ? CARRIAGE_GEOS : RIDER_GEOS
  const mats = isCarriage ? CARRIAGE_MATS : RIDER_MATS
  // Clicking the Committee's carriage on the road opens the Committee of Five's story.
  const openCommitteeOfFive = useUiStore((s) => s.openCommitteeOfFive)
  // A postal rider on the road opens the story of Franklin's post.
  const openPostRiders = useUiStore((s) => s.openPostRiders)

  // A letter sent to the colony the Committee is already in: the rider rides all the way
  // round the state house once and then comes back to join the other riders.
  const loops = !isCarriage && move.fromColony === move.toColony
  // Everything on the road keeps to the land: the route bends around any water.
  const path = useMemo(
    () => (loops ? houseLoopPath(move.toColony, from) : landPath(from, to)),
    [loops, from, to, move.toColony],
  )
  const lengths = useMemo(() => {
    const out: number[] = [0]
    for (let i = 1; i < path.length; i++) {
      out.push(out[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z))
    }
    return out
  }, [path])
  const total = lengths[lengths.length - 1] || 1

  useFrame(() => {
    const g = group.current
    if (!g) return
    const t = Math.min(1, (Date.now() - move.startedAt) / move.durationMs)
    // Walk the path by its length, so the rider keeps its pace over the bends.
    let want = t * total
    let i = 1
    while (i < lengths.length - 1 && lengths[i] < want) i++
    const segLen = lengths[i] - lengths[i - 1] || 1
    const f = Math.min(1, Math.max(0, (want - lengths[i - 1]) / segLen))
    const a = path[i - 1], b = path[i]
    const x = a.x + (b.x - a.x) * f
    const z = a.z + (b.z - a.z) * f
    // The horse faces +x, so this turns it to look along the road it is on.
    const dirX = b.x - a.x
    const dirZ = b.z - a.z
    const yaw = Math.atan2(-dirZ, dirX)
    // A rider on the road bounces with the horse's stride.
    const stride = Math.sin(t * Math.PI * 2 * 9) * (isCarriage ? 0.12 : 0.3)
    g.position.set(x, heightAtXZ(x, z) + Math.abs(stride), z)
    g.rotation.set(isCarriage ? 0 : Math.sin(t * Math.PI * 2 * 9) * 0.05, yaw, 0)
    if (t >= 1 && !finished.current) {
      finished.current = true
      if (isCarriage) setCarriageColony(move.toColony)
      removeMove(move.id)
    }
  })

  return (
    <group
      ref={group}
      onClick={isCarriage ? (e: { stopPropagation: () => void }) => { e.stopPropagation(); openCommitteeOfFive() } : undefined}
      onPointerOver={isCarriage ? () => { document.body.style.cursor = 'pointer' } : undefined}
      onPointerOut={isCarriage ? () => { document.body.style.cursor = '' } : undefined}
    >
      {geos.map((g, m) => (
        <mesh key={m} geometry={g} material={mats[m]} castShadow scale={isCarriage ? RIDER_SCALE : POSTAL_RIDER_SCALE} />
      ))}
      {/* A rider on the road carries his story with him: an invisible target that rides
          along with the horse, so a click beside him still finds him. */}
      {!isCarriage && (
        <mesh
          position={[0, 2.2, 0]}
          onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openPostRiders() }}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        >
          <sphereGeometry args={[3.2, 8, 6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

/** The British column that intercepts a rider: redcoats in a line with a gun. */
function BritishParty({ move }: { move: TravelMove }) {
  const group = useRef<THREE.Group>(null)
  const finished = useRef(false)

  // The column marches from wherever it is standing to the name of the colony the rider
  // was bound for, and stays there.
  const from = useMemo(() => move.fromPos ?? housePos(move.fromColony), [move.fromPos, move.fromColony])
  const to = useMemo(() => move.toPos ?? labelPos(move.toColony), [move.toPos, move.toColony])
  // Everything on the road keeps to the land: the column bends around any water.
  const path = useMemo(() => landPath(from, to), [from, to])
  const lengths = useMemo(() => {
    const out: number[] = [0]
    for (let i = 1; i < path.length; i++) {
      out.push(out[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z))
    }
    return out
  }, [path])
  const total = lengths[lengths.length - 1] || 1

  const setBritishPost = useTravelStore((s) => s.setBritishPost)

  useFrame(() => {
    const g = group.current
    if (!g) return
    // The column marches in and stands over the colony's name.
    const elapsed = Date.now() - move.startedAt
    const marchMs = move.durationMs
    if (elapsed < marchMs) {
      const t = Math.min(1, elapsed / marchMs)
      // Walk the path by its length, so the column keeps its pace over the bends.
      let want = t * total
      let i = 1
      while (i < lengths.length - 1 && lengths[i] < want) i++
      const segLen = lengths[i] - lengths[i - 1] || 1
      const f = Math.min(1, Math.max(0, (want - lengths[i - 1]) / segLen))
      const a = path[i - 1], b = path[i]
      const x = a.x + (b.x - a.x) * f
      const z = a.z + (b.z - a.z) * f
      g.position.set(x, heightAtXZ(x, z), z)
      // The line of men faces along the road it is on.
      g.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x)
      return
    }
    if (!finished.current) {
      finished.current = true
      // The troops have come to rest here, and will march from here next time.
      g.position.set(to.x, heightAtXZ(to.x, to.z), to.z)
      setBritishPost(to)
    }
  })

  const men = 7
  return (
    <group ref={group} position={[from.x, heightAtXZ(from.x, from.z), from.z]}>
      {SOLDIER_GEOS.map((g, m) => (
        <group key={m}>
          {Array.from({ length: men }, (_, i) => (
            <mesh
              key={i}
              geometry={g}
              material={BRITISH_SOLDIER_MATS[m]}
              castShadow
              position={[(i - (men - 1) / 2) * 2.6, 0, 0]}
            />
          ))}
        </group>
      ))}
      {/* The gun at the end of the line. */}
      <mesh castShadow position={[(men / 2) * 2.6 + 2, 0.9, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.28, 0.34, 2.6, 10]} />
        <meshStandardMaterial color="#2a2a2e" roughness={0.8} />
      </mesh>
      <mesh castShadow position={[(men / 2) * 2.6 + 2, 0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.7, 0.12, 6, 12]} />
        <meshStandardMaterial color="#3a2a1c" roughness={0.9} />
      </mesh>
    </group>
  )
}

/** Plays out every travel order on the map. */
export default function Travel() {
  const moves = useTravelStore((s) => s.moves)
  const addMove = useTravelStore((s) => s.addMove)

  // A ?travel=rider:Pennsylvania:New%20York query parameter sends a sprite across the map,
  // so a screenshot can catch the travel scenes without playing the game to that point.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const q = params.get('travel')
    if (!q) return
    const [kind, from, to] = q.split(':')
    if (!kind || !from || !to) return
    addMove({
      kind: kind === 'carriage' ? 'carriage' : kind === 'british' ? 'british' : 'rider',
      fromColony: from,
      toColony: to,
      startedAt: Date.now(),
      durationMs: Number(params.get('travelms')) || 6000,
    })
  }, [addMove])

  return (
    <>
      {moves.map((m) =>
        m.kind === 'british' ? (
          <BritishParty key={m.id} move={m} />
        ) : (
          <Traveller key={m.id} move={m} />
        ),
      )}
    </>
  )
}
