// A hurricane spinning over the Gulf of Mexico, south of Louisiana: two spiralling arms of cloud
// with a bright eye in the middle, drifting slowly.
//
// A second storm stands off the Atlantic coast. It is drawn from the same numbers as the Gulf
// one, so it is the same storm in the same paint, and it opens the same window: the hurricanes
// of the war changed as much in the Atlantic as they did in the Gulf.
import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { toWorld, WATER_Y } from './terrain'
import { useUiStore } from './uiStore'

const CENTRE_U = -0.075, CENTRE_V = 0.970
const R0 = 7.5, R1 = 42.5    // arm radius in world units (25% bigger)
const HOVER = 13            // world units above the water, so the storm clears the shoreline
// The storm wanders a little about the Gulf of Mexico, very slowly, on a long flat oval.
const DRIFT_RX = 30         // world units east and west of its home
const DRIFT_RZ = 16         // world units north and south of its home
const DRIFT_SPEED = 0.018   // radians a second: a full circuit takes some seven minutes
const ARMS = 2
const TURNS = 1.35            // how far each arm winds around the eye
const THICK = 2.6

/** One spiral arm as a flat ribbon lying just above the water. */
function armGeometry(): THREE.BufferGeometry {
  const pos: number[] = []
  const idx: number[] = []
  const STEPS = 64
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS
    const a = t * TURNS * Math.PI * 2
    const r = R0 + (R1 - R0) * t
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    const w = THICK * (1 - 0.45 * t)
    pos.push(x, 0, z - w / 2, x, 0, z + w / 2)
    if (i > 0) {
      const b = (i - 1) * 2
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export default function Hurricane({
  u = CENTRE_U,
  v = CENTRE_V,
}: {
  /** Where the storm sits on the sheet. The Gulf storm is the default. */
  u?: number
  v?: number
} = {}) {
  const openHurricane = useUiStore((s) => s.openHurricane)
  const ref = useRef<THREE.Group>(null)
  const drift = useRef<THREE.Group>(null)
  const [cx, cz] = useMemo(() => toWorld(u, v) as [number, number], [u, v])
  const geos = useMemo(() => Array.from({ length: ARMS }, () => armGeometry()), [])

  useFrame((s) => {
    const t = s.clock.elapsedTime
    if (ref.current) ref.current.rotation.y = t * 0.12
    if (drift.current) {
      // The storm creeps round its slow oval, wherever it sits.
      const a = t * DRIFT_SPEED
      drift.current.position.set(Math.cos(a) * DRIFT_RX, 0, Math.sin(a) * DRIFT_RZ)
      // It faces the way it is drifting, so its spin carries with it.
      drift.current.rotation.y = -Math.atan2(Math.cos(a) * DRIFT_RZ, -Math.sin(a) * DRIFT_RX)
    }
  })

  return (
    <group position={[cx, WATER_Y + HOVER, cz]}>
      <group ref={drift}>
        <group ref={ref}>
          {geos.map((g, i) => (
            <mesh
              key={i}
              geometry={g}
              rotation={[0, (i / ARMS) * Math.PI * 2, 0]}
              renderOrder={3}
              onClick={(e: { stopPropagation: () => void }) => {
                e.stopPropagation()
                openHurricane()
              }}
              onPointerOver={() => { document.body.style.cursor = 'pointer' }}
              onPointerOut={() => { document.body.style.cursor = '' }}
            >
              <meshBasicMaterial color="#e9f0f4" transparent opacity={0.0651} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>
        {/* The eye: a dark calm centre with a bright ring round it. */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={4}
          onClick={(e: { stopPropagation: () => void }) => {
            e.stopPropagation()
            openHurricane()
          }}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        >
          <circleGeometry args={[R0 * 0.55, 24]} />
          <meshBasicMaterial color="#24506e" transparent opacity={0.07875} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={4}
          onClick={(e: { stopPropagation: () => void }) => {
            e.stopPropagation()
            openHurricane()
          }}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        >
          <ringGeometry args={[R0 * 0.55, R0 * 0.95, 24]} />
          <meshBasicMaterial color="#f2f7fa" transparent opacity={0.0735} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}
