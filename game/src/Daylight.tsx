// The daylight: the scene's four lights, and the sun that travels across the map while the
// Committee's buggy rides from one colony to another.
//
// While the buggy is on the road the sun makes one full turn of the sky for every day the
// trip covers - so a four-day ride carries the light across the map four times, through
// four nights - and when the buggy arrives the sun is back exactly where it started. At rest
// the lights hold the daylight look the map is built around.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useTravelStore } from './travelStore'
import { useGameState, shiftDate } from './gameState'

/** The resting sun direction, the look the map is built around. */
export const SUN_DIR = new THREE.Vector3(-0.55, 0.72, 0.42).normalize()
/** The sun's direction right now; the ocean glint reads it every frame. */
export const LIVE_SUN_DIR = SUN_DIR.clone()
/** How much daylight there is right now: 1 in full sun, 0 in the dark of night. */
export const LIVE_DAYLIGHT = { value: 1 }

const DAY = {
  key: new THREE.Color('#ffe6bd'), keyI: 2.5,
  sky: new THREE.Color('#bcd6ea'), ground: new THREE.Color('#6b563a'), hemiI: 1.05,
  amb: new THREE.Color('#f0e2c4'), ambI: 0.28,
  rim: new THREE.Color('#a9c8e0'), rimI: 0.5,
}
// Night is moonlight, not black: the map keeps a cold blue light so the coast, the ships and
// the lettering can still be read after dark. The four lights together give about a third
// of the daylight, which is what the night should look like.
const NIGHT = {
  key: new THREE.Color('#5d76b8'), keyI: 0.9,
  sky: new THREE.Color('#3d548a'), ground: new THREE.Color('#2a2d3d'), hemiI: 0.95,
  amb: new THREE.Color('#6b7ba8'), ambI: 0.38,
  rim: new THREE.Color('#93aed9'), rimI: 0.6,
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

export default function Daylight() {
  const key = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const amb = useRef<THREE.AmbientLight>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  /** The days the sun has travelled since the ride began: one whole turn per day. */
  const phase = useRef(0)
  const lastDay = useRef(-1)

  useFrame((_state, delta) => {
    const now = Date.now()
    const moves = useTravelStore.getState().moves.filter((m) => m.kind === 'carriage')
    const ride = moves.length ? moves[moves.length - 1] : null
    const game = useGameState.getState()

    if (ride) {
      // The sun keeps step with the buggy: it advances a whole day for each day of the trip.
      const p = Math.min(1, Math.max(0, (now - ride.startedAt) / ride.durationMs))
      const days = ride.days ?? 1
      phase.current = p * days
      // The HUD date creeps one day at a time, and only then is the store touched.
      if (ride.startDate && ride.days && ride.days > 0) {
        const day = Math.round(p * ride.days)
        if (day !== lastDay.current) {
          lastDay.current = day
          game.setRideDate(shiftDate(ride.startDate, day))
        }
      }
    } else {
      // The ride is over: the sun comes gently to rest on the nearest whole day, which is
      // the same place it started from.
      if (lastDay.current !== -1 || game.rideDate !== null) {
        lastDay.current = -1
        if (game.rideDate !== null) game.setRideDate(null)
      }
      const target = Math.round(phase.current)
      phase.current += (target - phase.current) * Math.min(1, delta * 2.4)
      if (Math.abs(target - phase.current) < 0.001) phase.current = target
    }

    // The sun: one turn round the map and one rise and set for every day travelled.
    const ang = phase.current * Math.PI * 2
    const c = Math.cos(ang)
    const s = Math.sin(ang)
    const x = SUN_DIR.x * c + SUN_DIR.z * s
    const z = -SUN_DIR.x * s + SUN_DIR.z * c
    const y = SUN_DIR.y * Math.cos(ang)
    const len = Math.hypot(x, y, z) || 1
    const nx = x / len
    const ny = y / len
    const nz = z / len
    LIVE_SUN_DIR.set(nx, ny, nz)
    // How high the sun is: full daylight at the top of its arc, night at the bottom.
    const sunUp = smooth((ny - 0.02) / 0.3)
    // The sea reads this: by night the water goes dark with the land, instead of staying
    // a bright blue while the ground around it goes black.
    LIVE_DAYLIGHT.value = sunUp

    if (key.current) {
      // The key light never shines up from under the map: it stays a low glow.
      const ly = Math.max(ny, 0.18)
      const k = 160 / Math.hypot(nx, ly, nz)
      key.current.position.set(nx * k, ly * k, nz * k)
      key.current.color.lerpColors(NIGHT.key, DAY.key, sunUp)
      key.current.intensity = DAY.keyI + (NIGHT.keyI - DAY.keyI) * (1 - sunUp)
    }
    if (hemi.current) {
      hemi.current.color.lerpColors(NIGHT.sky, DAY.sky, sunUp)
      hemi.current.groundColor.lerpColors(NIGHT.ground, DAY.ground, sunUp)
      hemi.current.intensity = DAY.hemiI + (NIGHT.hemiI - DAY.hemiI) * (1 - sunUp)
    }
    if (amb.current) {
      amb.current.color.lerpColors(NIGHT.amb, DAY.amb, sunUp)
      amb.current.intensity = DAY.ambI + (NIGHT.ambI - DAY.ambI) * (1 - sunUp)
    }
    if (rim.current) {
      rim.current.color.lerpColors(NIGHT.rim, DAY.rim, sunUp)
      rim.current.intensity = DAY.rimI + (NIGHT.rimI - DAY.rimI) * (1 - sunUp)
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
