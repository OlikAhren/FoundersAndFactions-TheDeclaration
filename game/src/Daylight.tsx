// The daylight: the scene's four lights, and the sun that travels across the map while the
// Committee's buggy rides from one colony to another. At rest the lights hold the daylight look;
// during a ride the sun swings round the map and sinks into night, spread evenly over the ride,
// and the HUD date creeps forward in step. Afterwards the night is held a moment, then fades back.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useTravelStore } from './travelStore'
import { useGameState, shiftDate } from './gameState'

/** The resting sun direction, the look the map is built around. */
export const SUN_DIR = new THREE.Vector3(-0.55, 0.72, 0.42).normalize()
/** The sun's direction right now; the ocean glint reads it every frame. */
export const LIVE_SUN_DIR = SUN_DIR.clone()

const HOLD_MS = 1000
const FADE_MS = 3000

const DAY = {
  key: new THREE.Color('#ffe6bd'), keyI: 2.5,
  sky: new THREE.Color('#bcd6ea'), ground: new THREE.Color('#6b563a'), hemiI: 1.05,
  amb: new THREE.Color('#f0e2c4'), ambI: 0.28,
  rim: new THREE.Color('#a9c8e0'), rimI: 0.5,
}
const NIGHT = {
  key: new THREE.Color('#3b4f8f'), keyI: 0.25,
  sky: new THREE.Color('#2a3f6a'), ground: new THREE.Color('#1c1d2a'), hemiI: 0.35,
  amb: new THREE.Color('#4a5a8a'), ambI: 0.1,
  rim: new THREE.Color('#6a88c0'), rimI: 0.25,
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

/** How far round the map the sun carries over a ride of this many days. */
function sweepAngle(days: number): number {
  const deg = Math.min(200, 70 + 35 * (Math.max(1, days) - 1))
  return (deg * Math.PI) / 180
}

export default function Daylight() {
  const key = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const amb = useRef<THREE.AmbientLight>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  const held = useRef(0)
  const endedAt = useRef<number | null>(null)
  const lastDay = useRef(-1)
  const lastRideDays = useRef(1)

  useFrame(() => {
    const now = Date.now()
    const moves = useTravelStore.getState().moves.filter((m) => m.kind === 'carriage')
    const ride = moves.length ? moves[moves.length - 1] : null
    const game = useGameState.getState()
    let night = 0
    let days = 1

    if (ride) {
      const p = Math.min(1, Math.max(0, (now - ride.startedAt) / ride.durationMs))
      night = smooth(p)
      days = ride.days ?? 1
      held.current = night
      endedAt.current = null
      // The HUD date creeps one day at a time, and only then is the store touched.
      if (ride.startDate && ride.days && ride.days > 0) {
        const day = Math.round(p * ride.days)
        if (day !== lastDay.current) {
          lastDay.current = day
          game.setRideDate(shiftDate(ride.startDate, day))
        }
      }
    } else {
      if (lastDay.current !== -1 || game.rideDate !== null) {
        lastDay.current = -1
        if (game.rideDate !== null) game.setRideDate(null)
      }
      if (held.current > 0) {
        if (endedAt.current === null) endedAt.current = now
        const e = now - endedAt.current
        if (e < HOLD_MS) night = held.current
        else {
          const f = (e - HOLD_MS) / FADE_MS
          if (f >= 1) { held.current = 0; endedAt.current = null }
          else night = held.current * (1 - smooth(f))
        }
      }
    }
    if (ride) lastRideDays.current = days

    // The sun: the resting direction turned round the map, sinking below the horizon.
    if (night <= 0) LIVE_SUN_DIR.copy(SUN_DIR)
    else {
      const a = sweepAngle(ride ? days : lastRideDays.current) * night
      const c = Math.cos(a)
      const s = Math.sin(a)
      const x = SUN_DIR.x * c + SUN_DIR.z * s
      const z = -SUN_DIR.x * s + SUN_DIR.z * c
      const y = SUN_DIR.y + (-0.3 - SUN_DIR.y) * night
      LIVE_SUN_DIR.set(x, y, z).normalize()
    }

    if (key.current) {
      // The key light never shines up from under the map: it stays a low moon-like glow.
      const d = LIVE_SUN_DIR
      const ly = Math.max(d.y, 0.18)
      const k = night <= 0 ? 160 : 160 / Math.hypot(d.x, ly, d.z)
      key.current.position.set(d.x * k, ly * k, d.z * k)
      key.current.color.lerpColors(DAY.key, NIGHT.key, night)
      key.current.intensity = DAY.keyI + (NIGHT.keyI - DAY.keyI) * night
    }
    if (hemi.current) {
      hemi.current.color.lerpColors(DAY.sky, NIGHT.sky, night)
      hemi.current.groundColor.lerpColors(DAY.ground, NIGHT.ground, night)
      hemi.current.intensity = DAY.hemiI + (NIGHT.hemiI - DAY.hemiI) * night
    }
    if (amb.current) {
      amb.current.color.lerpColors(DAY.amb, NIGHT.amb, night)
      amb.current.intensity = DAY.ambI + (NIGHT.ambI - DAY.ambI) * night
    }
    if (rim.current) {
      rim.current.color.lerpColors(DAY.rim, NIGHT.rim, night)
      rim.current.intensity = DAY.rimI + (NIGHT.rimI - DAY.rimI) * night
    }
  })

  return (
    <>
      {/* Warm key light with soft shadows - the "lit model on a table" look. */}
      <directionalLight
        ref={key}
        position={[SUN_DIR.x * 160, SUN_DIR.y * 160, SUN_DIR.z * 160]}
        intensity={2.5}
        color="#ffe6bd"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={20}
        shadow-camera-far={1100}
        shadow-camera-left={-320}
        shadow-camera-right={320}
        shadow-camera-top={620}
        shadow-camera-bottom={-620}
        shadow-bias={-0.0006}
        shadow-normalBias={0.06}
      />
      {/* Cool sky fill, so shadows are blue rather than black. */}
      <hemisphereLight ref={hemi} args={['#bcd6ea', '#6b563a', 1.05]} />
      <ambientLight ref={amb} intensity={0.28} color="#f0e2c4" />
      {/* A soft rim from the Atlantic. */}
      <directionalLight ref={rim} position={[120, 60, 140]} intensity={0.5} color="#a9c8e0" />
    </>
  )
}
