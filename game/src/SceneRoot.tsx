// The WebGL canvas and everything in it. This module owns three.js, so App loads it lazily:
// the first-paint bundle is the parchment background, the HUD and the map data, and the heavy
// graphics stack arrives as a second chunk while the land mask is still decoding.
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import GameScene from './GameScene'
import { COLONIES, MAP_W, MAP_D } from './mapGeometry'
import { buggySpot } from './Riders'
import { heightAtXZ } from './terrain'

// Cap the pixel ratio: fill rate scales with the square of the ratio, and a
// 3x display would shade 9x the pixels of 1x. Classroom Chromebooks are
// fill-rate bound, and iPads have a high DPR but a modest GPU.
const DPR_CAP = 1.5

// Camera geometry, north up. The ground band a camera at distance d sees along
// z is [target.z - BAND_N * d, target.z + BAND_S * d], derived from the pitch
// and the field of view. A steeper pitch foreshortens the far north less, so
// the crowded New England colonies stay legible while the southern colonies
// still read as a lit diorama.
const FOV = 44
// Camera ELEVATION above the ground plane: 42 degrees (it was 32), i.e. about 10 degrees more
// overhead, still far from top-down. OrbitControls measures its polar angle from the vertical, so
// the polar limits below are PI/2 - ALPHA. (The band maths and the start position use the elevation.)
const ALPHA = (42 * Math.PI) / 180
const BAND_N = Math.sin(ALPHA) / Math.tan(ALPHA - (FOV * Math.PI) / 360) - Math.cos(ALPHA)
const BAND_S = Math.cos(ALPHA) - Math.sin(ALPHA) / Math.tan(ALPHA + (FOV * Math.PI) / 360)

// The thirteen colonies in world units, computed at runtime from the authoritative
// outlines: the bounding box of every ring, sheet (u, v) -> world (x, z).
let cu0 = Infinity, cu1 = -Infinity, cv0 = Infinity, cv1 = -Infinity
for (const c of COLONIES) for (const ring of c.polygons) for (const [u, v] of ring) {
  if (u < cu0) cu0 = u
  if (u > cu1) cu1 = u
  if (v < cv0) cv0 = v
  if (v > cv1) cv1 = v
}
const COL_X0 = (cu0 - 0.5) * MAP_W, COL_X1 = (cu1 - 0.5) * MAP_W
const COL_Z0 = (cv0 - 0.5) * MAP_D, COL_Z1 = (cv1 - 0.5) * MAP_D

// --- Default view -----------------------------------------------------------
// The game opens on the Committee of Five's carriage and buggy, at the same zoom as before
// (a ground band of about 180 world units in view). Zoomed all the way out the band is 430
// units, so the view never shows the empty ocean, the Gulf or the far-western land: the
// thirteen colonies are reached by panning.
const DEFAULT_BAND = 340
const DEFAULT_DIST = DEFAULT_BAND / (BAND_N + BAND_S)
const MAX_BAND = 430
const MAX_DIST = MAX_BAND / (BAND_N + BAND_S)
const MIN_DIST = 35
// The ground band is [z - BAND_N d, z + BAND_S d] around the camera target's z; the target is
// the carriage, so it sits at the middle of the frame when the game opens.
const PAN_W = 290 // horizontal pan limit west of the colonies' centre, world units (wide enough to reach the western continent and the Alamo)
const PAN_E = 320 // and east of it: the open Atlantic carries the cloud groups right out to the horizon
// The view may not scroll past the Atlantic cloud groups: the easternmost cloud sits at
// u 1.52 (world x 316) and its puffs reach some 25 units further east, so the far edge of
// the screen stops there instead of running out over empty sea.
const CLOUD_EAST_X = 340
// The visible band may reach this far past the colonies: some western land and the north-east
// shore up north, and Florida and the Gulf in the south, but not acres of blank water or terrain.
const NORTH_SLACK = 55 // extra room to scroll north when fully zoomed out
const EDGE_N = 140, EDGE_S = 165 // more room above New Hampshire (scroll further north); the bottom reaches a little past Florida, down past Cuba to the names under the islands

/** Keeps the pan inside the colonies; re-clamps after every control change and resize. */
function PanLimiter({ controls }: { controls: React.RefObject<OrbitControlsImpl | null> }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const aspect = size.width / size.height
  const aspectRef = useRef(aspect)
  aspectRef.current = aspect

  const clamp = useRef(() => {})
  clamp.current = () => {
    const c = controls.current
    if (!c) return
    const dist = camera.position.distanceTo(c.target)
    // Z: the whole visible band [t - BAND_N d, t + BAND_S d] must stay inside the playable strip
    // [COL_Z0 - EDGE_N, COL_Z1 + EDGE_S]. Zoomed out to MAX_DIST the band exactly fits it, so the
    // allowance shrinks to nothing; if the band is ever deeper than the strip, centre on it.
    // Zoomed right out, the northern limit is relaxed: the player may scroll a little
    // further north than the strip would allow, so the land beyond the HUD strip can be
    // brought into view. The east, west and south limits are untouched.
    const zoomOut = THREE.MathUtils.clamp((dist - MAX_DIST * 0.8) / (MAX_DIST * 0.2), 0, 1)
    const zLo = COL_Z0 - EDGE_N - NORTH_SLACK * zoomOut + BAND_N * dist
    const zHi = COL_Z1 + EDGE_S - BAND_S * dist
    const tz = zLo > zHi ? (COL_Z0 - EDGE_N + COL_Z1 + EDGE_S) / 2 : THREE.MathUtils.clamp(c.target.z, zLo, zHi)
    // X: the thirteen colonies stay roughly centred: the view centre may move at most PAN_W
    // world units west of their centre, and much further east, out over the Atlantic - but the
    // east edge of the screen stops at the cloud groups, so the map cannot be scrolled into
    // empty ocean.
    const cx = (COL_X0 + COL_X1) / 2
    const halfW = dist * Math.tan((FOV * Math.PI) / 360) * aspect
    const tx = THREE.MathUtils.clamp(c.target.x, cx - PAN_W, Math.min(cx + PAN_E, CLOUD_EAST_X - halfW))
    const dx = tx - c.target.x, dz = tz - c.target.z
    if (dx !== 0 || dz !== 0) {
      c.target.x = tx; c.target.z = tz
      camera.position.x += dx; camera.position.z += dz
    }
  }

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const f = () => clamp.current()
    c.addEventListener('change', f)
    f()
    return () => c.removeEventListener('change', f)
  }, [controls])
  useEffect(() => { clamp.current() }, [aspect])
  return null
}

export default function SceneRoot() {
  const controls = useRef<OrbitControlsImpl>(null)
  // The opening view centres on the Committee of Five's buggy.
  const start = useMemo(() => {
    const cs = buggySpot()
    // A ?cam=x,z query parameter moves the opening view, and ?zoom=n sets the ground band in
    // world units, so a screenshot can look at any part of the map at any size without a
    // special build. Players never pass them.
    const params = new URLSearchParams(window.location.search)
    const q = params.get('cam')
    const m = q ? q.split(',').map(Number) : null
    const zoom = Number(params.get('zoom'))
    const dist = Number.isFinite(zoom) && zoom > 20 ? zoom / (BAND_N + BAND_S) : DEFAULT_DIST
    const pos = m && m.length === 2 && Number.isFinite(m[0]) && Number.isFinite(m[1])
      ? { x: m[0], y: heightAtXZ(m[0], m[1]), z: m[1] }
      : { x: cs.x, y: heightAtXZ(cs.x, cs.z), z: cs.z }
    return { ...pos, dist }
  }, [])
  const startDist = start.dist
  return (
    <Canvas
      shadows
      dpr={[1, DPR_CAP]}
      // Start part-way in at a locked pitch, looking at the carriage.
      camera={{
        position: [start.x, start.y + startDist * Math.sin(ALPHA), start.z + startDist * Math.cos(ALPHA)],
        fov: FOV, near: 1, far: 3000,
      }}
      gl={{
        antialias: false,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      onCreated={({ gl }) => {
        gl.setClearColor('#101a24')
      }}
    >
      <GameScene />
      <OrbitControls
        ref={controls}
        // Look down the coastline from the Atlantic, with north up.
        target={[start.x, start.y, start.z]}
        enableRotate={false}
        enablePan
        enableZoom
        screenSpacePanning={false}
        minDistance={MIN_DIST}
        maxDistance={MAX_DIST}
        minPolarAngle={Math.PI / 2 - ALPHA}
        maxPolarAngle={Math.PI / 2 - ALPHA}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.5}
        zoomSpeed={0.9}
        panSpeed={0.9}
        touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }}
        mouseButtons={{
          LEFT: THREE.MOUSE.PAN,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.ROTATE,
        }}
      />
      <PanLimiter controls={controls} />
    </Canvas>
  )
}
