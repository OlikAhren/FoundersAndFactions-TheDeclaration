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
import { housePosition } from './labelLayout'
import { heightAtXZ } from './terrain'
import { useTravelStore, type TravelMove } from './travelStore'
import { makeHorseParts, RIDER_MATS, CARRIAGE_MATS, RIDER_SCALE, POSTAL_RIDER_SCALE, carriageHome, riderLine } from './Riders'
import { soldierGeo, BRITISH_SOLDIER_MATS } from './Props'

/** Where a colony's state house stands. */
export function housePos(colony: string): { x: number; z: number } {
  const h = housePosition(colony)
  return { x: h.x, z: h.z }
}

/** The rider's horse and rider, merged per material. */
const RIDER_GEOS = makeHorseParts(false)
/** The Committee's carriage: two cream horses and the buggy behind them. */
const CARRIAGE_GEOS = makeHorseParts(true)
/** A foot soldier, for the British column. */
const SOLDIER_GEOS = soldierGeo()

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

  useFrame(() => {
    const g = group.current
    if (!g) return
    const t = Math.min(1, (Date.now() - move.startedAt) / move.durationMs)
    const x = from.x + (to.x - from.x) * t
    const z = from.z + (to.z - from.z) * t
    // The horse faces +x, so this turns it to look along the road.
    const yaw = Math.atan2(-(to.z - from.z), to.x - from.x)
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
    <group ref={group}>
      {geos.map((g, m) => (
        <mesh key={m} geometry={g} material={mats[m]} castShadow scale={isCarriage ? RIDER_SCALE : POSTAL_RIDER_SCALE} />
      ))}
    </group>
  )
}

/** The British column that intercepts a rider: redcoats in a line with a gun. */
function BritishParty({ move }: { move: TravelMove }) {
  const group = useRef<THREE.Group>(null)
  const removeMove = useTravelStore((s) => s.removeMove)
  const gone = useRef(false)
  const at = useMemo(() => housePos(move.toColony), [move.toColony])

  useFrame(() => {
    // The column stands on the map for a while, then marches off.
    if (Date.now() - move.startedAt > 22000 && !gone.current) {
      gone.current = true
      removeMove(move.id)
    }
  })

  const men = 7
  return (
    <group ref={group} position={[at.x, heightAtXZ(at.x, at.z), at.z]}>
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
