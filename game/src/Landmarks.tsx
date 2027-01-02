// The working country: fields, mills, a lighthouse and a fishing boat.
//
// Each place is a small group of meshes placed by sheet coordinates, so the owner can ask for a
// mill in "the upper part of New York" and it lands where New York is on the map.
import * as THREE from 'three'
import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { heightAtXZ, toWorld, WATER_Y, mulberry32 } from './terrain'
import { WavingFlag } from './Flags'
import { useUiStore } from './uiStore'
import { soldierGeo, BRITISH_SOLDIER_MATS, LoosePirateShip } from './Props'

const GREEN = '#6f9a3f'
const GOLD = '#c9a53a'
const DARK_GREEN = '#3f6b34'
const BROWN = '#6b4a2c'
const DARK = '#3a2a22'
const BRICK = '#8a4b38'
const STONE = '#b9b2a2'
const WHITE = '#efe4c8'
const RED = '#9a2f2a'
const METAL = '#3a3a42'

/** A field of crops: rows of stalks, each a stem with a head.
 *  anchor="se" treats the given point as the field's south-east corner, so the field grows north
 *  and west from it; the default keeps the field centred on the point. */
function CropField({ u, v, rows, cols, kind, anchor = 'center', rot = 0, center, groundY, scale = 1, spacing = 1, opens }: { u: number; v: number; rows: number; cols: number; kind: 'corn' | 'tobacco' | 'cotton' | 'indigo' | 'rice' | 'wheat' | 'barley'; anchor?: 'center' | 'se'; rot?: number; center?: [number, number]; groundY?: number; scale?: number; /** How tightly the plants stand together; 1 is the usual spacing. */ spacing?: number; /** A story to open when the field is clicked. */ opens?: () => void }) {
  const items = useMemo(() => {
    const out: { x: number; z: number; h: number; yaw: number; r: number }[] = []
    const [cx, cz] = center ?? toWorld(u, v)
    const stepX = (3.4 * scale) / spacing, stepZ = (3.0 * scale) / spacing
    const ox = anchor === 'se' ? cols - 1 : (cols - 1) / 2
    const oz = anchor === 'se' ? rows - 1 : (rows - 1) / 2
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = cx + (c - ox) * stepX
        const z = cz + (r - oz) * stepZ
        out.push({ x, z, h: groundY ?? heightAtXZ(x, z), yaw: (r % 2 ? 0.12 : -0.12), r: kind === 'cotton' ? 0.55 : 0.45 })
      }
    }
    return out
  }, [u, v, rows, cols, kind, anchor, center, groundY, scale, spacing])
  return (
    <group
      rotation={[0, rot, 0]}
      onClick={opens ? (e: { stopPropagation: () => void }) => { e.stopPropagation(); opens() } : undefined}
      onPointerOver={opens ? () => { document.body.style.cursor = 'pointer' } : undefined}
      onPointerOut={opens ? () => { document.body.style.cursor = '' } : undefined}
    >
      {items.map((it, i) => (
        <group key={i} position={[it.x, it.h, it.z]} rotation={[0, it.yaw, 0]} scale={scale}>
          {kind === 'corn' && (
            <>
              <mesh position={[0, 1.4, 0]} castShadow><boxGeometry args={[0.22, 2.8, 0.22]} /><meshStandardMaterial color={DARK_GREEN} roughness={0.9} /></mesh>
              <mesh position={[0, 2.9, 0]} castShadow><boxGeometry args={[0.3, 0.55, 0.3]} /><meshStandardMaterial color={GOLD} roughness={0.85} /></mesh>
              <mesh position={[0.45, 1.5, 0]} rotation={[0, 0, -0.5]}><planeGeometry args={[1.1, 0.6]} /><meshStandardMaterial color={GREEN} side={THREE.DoubleSide} roughness={0.9} /></mesh>
            </>
          )}
          {kind === 'tobacco' && (
            <>
              <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[0.22, 1.8, 0.22]} /><meshStandardMaterial color={DARK_GREEN} roughness={0.9} /></mesh>
              <mesh position={[0, 1.4, 0.35]} rotation={[0.6, 0, 0]}><planeGeometry args={[1.3, 0.8]} /><meshStandardMaterial color={GREEN} side={THREE.DoubleSide} roughness={0.9} /></mesh>
              <mesh position={[0, 1.1, -0.35]} rotation={[-0.6, 0, 0]}><planeGeometry args={[1.3, 0.8]} /><meshStandardMaterial color={DARK_GREEN} side={THREE.DoubleSide} roughness={0.9} /></mesh>
            </>
          )}
          {kind === 'indigo' && (
            <>
              <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[0.22, 1.8, 0.22]} /><meshStandardMaterial color={DARK_GREEN} roughness={0.9} /></mesh>
              <mesh position={[0, 1.5, 0.28]} rotation={[0.5, 0, 0]}><planeGeometry args={[1.2, 0.7]} /><meshStandardMaterial color="#3f5f7a" side={THREE.DoubleSide} roughness={0.9} /></mesh>
              <mesh position={[0, 1.2, -0.28]} rotation={[-0.5, 0, 0]}><planeGeometry args={[1.2, 0.7]} /><meshStandardMaterial color="#33506b" side={THREE.DoubleSide} roughness={0.9} /></mesh>
            </>
          )}
          {kind === 'rice' && (
            <>
              <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[0.18, 1.8, 0.18]} /><meshStandardMaterial color={DARK_GREEN} roughness={0.9} /></mesh>
              <mesh position={[0.18, 1.75, 0]} rotation={[0.25, 0, 0.35]} castShadow><boxGeometry args={[0.7, 0.35, 0.18]} /><meshStandardMaterial color="#c9b25e" roughness={0.9} /></mesh>
              <mesh position={[-0.18, 1.6, 0]} rotation={[-0.25, 0, -0.35]} castShadow><boxGeometry args={[0.6, 0.3, 0.16]} /><meshStandardMaterial color="#b8a24f" roughness={0.9} /></mesh>
              <mesh position={[0, 0.08, 0]}><boxGeometry args={[0.9, 0.08, 0.7]} /><meshStandardMaterial color="#5d7f92" roughness={0.35} metalness={0.05} /></mesh>
            </>
          )}
          {kind === 'wheat' && (
            <>
              <mesh position={[0, 1.0, 0]} castShadow><boxGeometry args={[0.16, 2.0, 0.16]} /><meshStandardMaterial color="#c8b878" roughness={0.95} /></mesh>
              <mesh position={[0, 2.0, 0]} rotation={[0, 0, 0]} castShadow><boxGeometry args={[0.5, 0.75, 0.16]} /><meshStandardMaterial color={GOLD} roughness={0.9} /></mesh>
            </>
          )}
          {kind === 'barley' && (
            <>
              <mesh position={[0, 1.1, 0]} castShadow><boxGeometry args={[0.14, 2.2, 0.14]} /><meshStandardMaterial color="#c8b878" roughness={0.95} /></mesh>
              {/* The barley ear: a heavy head that nods over at the tip, with long awns. */}
              <mesh position={[0, 2.3, 0]} rotation={[0.22, 0, 0]} castShadow><boxGeometry args={[0.42, 0.9, 0.2]} /><meshStandardMaterial color="#d8bd6e" roughness={0.9} /></mesh>
              {[-1, 1].map((sd) => (
                <mesh key={sd} position={[sd * 0.26, 2.9, sd * 0.1]} rotation={[sd * 0.2, 0, sd * 0.5]}><boxGeometry args={[0.05, 1.3, 0.05]} /><meshStandardMaterial color="#e2cd88" roughness={0.9} /></mesh>
              ))}
            </>
          )}
          {kind === 'cotton' && (
            <>
              <mesh position={[0, 0.8, 0]} castShadow><boxGeometry args={[0.24, 1.6, 0.24]} /><meshStandardMaterial color={DARK_GREEN} roughness={0.9} /></mesh>
              <mesh position={[0, 1.8, 0]} castShadow><sphereGeometry args={[it.r, 7, 6]} /><meshStandardMaterial color={WHITE} roughness={0.95} /></mesh>
            </>
          )}
        </group>
      ))}
    </group>
  )
}


/** A slow column of smoke drifting up from a chimney. */
/** A small lumber yard: a stack of cut logs, boards on trestles and a sawhorse. */
/** The cabins of the fishing settlement west of the Spanish fort, in sheet space:
 *  each is [u, v, rotation]. The camp round the Alamo keeps clear of them. */
export const COAST_CABINS: [number, number, number][] = [
  [-0.330, 0.855, 0.35], [-0.351, 0.845, -0.2], [-0.370, 0.855, 0.55],
  [-0.390, 0.845, -0.4], [-0.405, 0.865, 0.15], [-0.425, 0.855, 0.45],
  [-0.445, 0.865, -0.3], [-0.470, 0.855, 0.25], [-0.490, 0.865, -0.5],
  [-0.510, 0.855, 0.4],
]

/** A longhorn: the lean Texas breed, with the great wide horns. */
export function Longhorn({ x, z, yaw = 0, scale = 1, y }: { x: number; z: number; yaw?: number; scale?: number; y?: number }) {
  return (
    <group position={[x, y ?? heightAtXZ(x, z), z]} rotation={[0, yaw, 0]} scale={scale}>
      <mesh position={[0, 1.35, 0]} castShadow>
        <boxGeometry args={[3.4, 1.6, 1.6]} />
        <meshStandardMaterial color="#5a3a24" roughness={0.95} />
      </mesh>
      <mesh position={[1.9, 1.55, 0]} castShadow>
        <boxGeometry args={[1.1, 1.1, 1.0]} />
        <meshStandardMaterial color="#4c3020" roughness={0.95} />
      </mesh>
      {/* The horns: long, spread wide and curving up. */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[2.4, 2.2, sd * 0.75]} rotation={[sd * 0.5, 0, -0.5]} castShadow>
          <coneGeometry args={[0.16, 2.6, 6]} />
          <meshStandardMaterial color="#d8cba8" roughness={0.85} />
        </mesh>
      ))}
      {[[-1.2, 0.55], [-1.2, -0.55], [1.2, 0.55], [1.2, -0.55]].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.45, lz]} castShadow>
          <boxGeometry args={[0.3, 0.9, 0.3]} />
          <meshStandardMaterial color="#3c2617" roughness={0.95} />
        </mesh>
      ))}
    </group>
  )
}

/** A Spanish missionary in a dark robe; he can walk a slow round about the mission. */
function Missionary({ x, z, yaw = 0, scale = 1, walk = 0, y, walkR = 16, walkRz = 9, walkCx = 0, walkCz = 0, walkY = 0 }: { x: number; z: number; yaw?: number; scale?: number; walk?: number; y?: number; walkR?: number; walkRz?: number; walkCx?: number; walkCz?: number; walkY?: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((s) => {
    const g = ref.current
    if (!g) return
    if (walk > 0) {
      // A slow circuit of the mission yard, with a gentle step to the walk.
      const t = s.clock.elapsedTime * walk + x
      g.position.set(walkCx + Math.cos(t) * walkR, walkY + Math.abs(Math.sin(t * 3)) * 0.12, walkCz + Math.sin(t) * walkRz)
      g.rotation.y = -t + Math.PI / 2
    }
  })
  const ground = y ?? heightAtXZ(x, z)
  return (
    <group ref={ref} position={[x, ground, z]} rotation={[0, yaw, 0]} scale={scale}>
      <mesh position={[0, 0.9, 0]} castShadow>
        <coneGeometry args={[0.62, 1.8, 8]} />
        <meshStandardMaterial color="#2b2620" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.95, 0]} castShadow>
        <sphereGeometry args={[0.32, 8, 6]} />
        <meshStandardMaterial color="#c9a184" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.18, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.42, 0.16, 8]} />
        <meshStandardMaterial color="#1f1b16" roughness={0.9} />
      </mesh>
    </group>
  )
}


/** The Alamo: the long, curved whitewashed front with its scalloped hump, the square bell
 *  tower at the left-hand end and the low chapel roof behind the wall. */
function Alamo({
  u, v, rot = 0, ground, scale = 1, onClick,
}: {
  u: number; v: number; rot?: number; ground?: number; scale?: number
  onClick?: () => void
}) {
  const [x, z] = toWorld(u, v)
  // It stands on the ground under it, whatever the land there happens to be.
  const y = ground ?? heightAtXZ(x, z)
  const R = 26          // the radius of the curved front wall
  const ARC = 2.15      // the sweep of that wall
  const a0 = -ARC / 2
  const longhorns: [number, number, number][] = [
    [-6.5, 2.0, 0.4], [6.0, 3.5, 2.1], [4.0, 10.0, 0.9],
  ]
  const bumps = Array.from({ length: 13 }, (_, i) => a0 + (i / 12) * ARC)
  return (
    <group
      position={[x, y, z]}
      rotation={[0, rot, 0]}
      scale={scale}
      onClick={(e: { stopPropagation: () => void }) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
      onPointerOver={() => { if (onClick) document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {/* The curved front wall of the mission. */}
      <mesh position={[0, 2.6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[R, R, 5.2, 40, 1, true, a0, ARC]} />
        <meshStandardMaterial color="#efe6d2" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {/* The famous hump: a row of arches along the top of the wall. */}
      {bumps.map((a, i) => (
        <mesh key={'b' + i} position={[Math.sin(a) * R, 5.9, Math.cos(a) * R]} rotation={[0, a, 0]} castShadow>
          <cylinderGeometry args={[1.5, 1.5, 2.6, 10, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#f4ecda" roughness={0.95} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* The square bell tower at the left-hand end of the wall. */}
      <group position={[Math.sin(a0) * R, 0, Math.cos(a0) * R]} rotation={[0, a0, 0]}>
        <mesh position={[0, 9.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.6, 19, 5.6]} />
          <meshStandardMaterial color="#efe6d2" roughness={0.95} />
        </mesh>
        <mesh position={[0, 17.4, 0]} castShadow>
          <boxGeometry args={[6.2, 3.0, 6.2]} />
          <meshStandardMaterial color="#d9cbae" roughness={0.95} />
        </mesh>
        <mesh position={[0, 20.2, 0]} castShadow>
          <coneGeometry args={[3.4, 2.6, 4]} />
          <meshStandardMaterial color="#7d5b3a" roughness={0.9} />
        </mesh>
        <mesh position={[0, 18.9, 0]}>
          <sphereGeometry args={[0.55, 8, 6]} />
          <meshStandardMaterial color="#c9a84a" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.8, 3.3]}>
          <boxGeometry args={[2.6, 3.6, 0.3]} />
          <meshStandardMaterial color="#2a2118" roughness={0.95} />
        </mesh>
      </group>
      {/* The great stone facade of the Alamo, with its stepped gable, the carved portal and
          the shuttered windows - the view every Texan knows. */}
      <group position={[0, 0, -12.0]}>
        {/* the long pale limestone wall */}
        <mesh position={[0, 6.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[30, 12, 3]} />
          <meshStandardMaterial color="#e7ddc6" roughness={0.95} />
        </mesh>
        {/* the stepped gable rising over the door */}
        <mesh position={[0, 13.4, 0]} castShadow>
          <boxGeometry args={[20, 2.8, 3]} />
          <meshStandardMaterial color="#e7ddc6" roughness={0.95} />
        </mesh>
        <mesh position={[0, 15.6, 0]} castShadow>
          <boxGeometry args={[12, 1.6, 3]} />
          <meshStandardMaterial color="#e7ddc6" roughness={0.95} />
        </mesh>
        <mesh position={[0, 17.2, 0]} castShadow>
          <boxGeometry args={[6, 1.6, 3]} />
          <meshStandardMaterial color="#e7ddc6" roughness={0.95} />
        </mesh>
        <mesh position={[0, 18.6, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[1.9, 1.9, 3, 14, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#e7ddc6" roughness={0.95} side={THREE.DoubleSide} />
        </mesh>
        {/* the small turrets that flank the gable */}
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 8.5, 15.0, 0]} castShadow>
            <boxGeometry args={[2.4, 3.4, 3]} />
            <meshStandardMaterial color="#e0d5bc" roughness={0.95} />
          </mesh>
        ))}
        {/* the carved stone portal: the arched door, its columns and its niches */}
        <group position={[0, 0, 1.6]}>
          <mesh position={[0, 2.4, 0]}>
            <boxGeometry args={[4.2, 4.8, 0.5]} />
            <meshStandardMaterial color="#4a2f22" roughness={0.9} />
          </mesh>
          <mesh position={[0, 5.0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[2.1, 2.1, 4.2, 14, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#4a2f22" roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
          {[-1, 1].map((sd) => (
            <group key={'col' + sd}>
              <mesh position={[sd * 3.4, 2.6, 0.3]} castShadow>
                <cylinderGeometry args={[0.5, 0.6, 5.2, 8]} />
                <meshStandardMaterial color="#ded2b8" roughness={0.95} />
              </mesh>
              <mesh position={[sd * 5.6, 2.6, 0.1]}>
                <boxGeometry args={[1.8, 5.0, 0.4]} />
                <meshStandardMaterial color="#cfc3a6" roughness={0.95} />
              </mesh>
              <mesh position={[sd * 5.6, 5.2, 0.35]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.9, 0.9, 1.8, 12, 1, false, 0, Math.PI]} />
                <meshStandardMaterial color="#cfc3a6" roughness={0.95} side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))}
          {/* the crest over the door */}
          <mesh position={[0, 6.4, 0.3]} castShadow>
            <boxGeometry args={[1.5, 1.7, 0.5]} />
            <meshStandardMaterial color="#d9cdb2" roughness={0.95} />
          </mesh>
        </group>
        {/* the shuttered windows */}
        {[[-11, 3.4], [-11, 8.2], [11, 3.4], [11, 8.2], [-6.4, 13.0], [6.4, 13.0]].map(([wx, wy], i) => (
          <mesh key={'w' + i} position={[wx, wy, 1.55]}>
            <boxGeometry args={[1.5, 2.1, 0.3]} />
            <meshStandardMaterial color="#6b2f24" roughness={0.9} />
          </mesh>
        ))}
      </group>
      {/* The courtyard walls that run back from the front. */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 15.5, 2.0, 2.0]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 4.0, 26]} />
          <meshStandardMaterial color="#ded3b8" roughness={0.95} />
        </mesh>
      ))}
      {/* A cannon on the wall, as the old mission had. */}
      <group position={[Math.sin(a0 + 0.55) * (R - 1.2), 5.4, Math.cos(a0 + 0.55) * (R - 1.2)]} rotation={[0, a0 + 0.55, 0]} scale={0.75}>
        <mesh position={[0, 0.9, 0]} rotation={[Math.PI / 2 - 0.12, 0, 0]} castShadow>
          <cylinderGeometry args={[0.5, 0.8, 5.0, 10]} />
          <meshStandardMaterial color="#3a3e46" roughness={0.6} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.45, 0.2]} castShadow>
          <boxGeometry args={[1.4, 0.5, 3.2]} />
          <meshStandardMaterial color="#6b4a2c" roughness={0.95} />
        </mesh>
      </group>
      {/* Longhorn cattle and Spanish missionaries about the place. */}
      {longhorns.map(([lx, lz, yaw], i) => (
        <Longhorn key={'lh' + i} x={lx} z={lz} yaw={yaw + rot} scale={1.45} y={0.2} />
      ))}
      {[0, 1, 2].map((i) => (
        <Missionary key={'ms' + i} x={i * 3} z={0} yaw={rot} scale={2.3} walk={0.24 + i * 0.05} y={0.2} walkR={5.0} walkRz={2.6} walkCx={0} walkCz={-8} walkY={0.2} />
      ))}
      {/* The mission's own patch of maize, inside the yard. */}
      <CropField u={0} v={0} rows={2} cols={4} kind="corn" center={[-1, 2]} groundY={0.15} scale={1.8} />
    </group>
  )
}

function LumberYard({ u, v, rot = 0 }: { u: number; v: number; rot?: number }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  // Clicking the saw or the stack of logs opens the story of the colony's economy.
  const openNewHampshire = useUiStore((s) => s.openNewHampshire)
  const onClick = (e: { stopPropagation: () => void }) => { e.stopPropagation(); openNewHampshire() }
  const onOver = () => { document.body.style.cursor = 'pointer' }
  const onOut = () => { document.body.style.cursor = '' }
  const logs: [number, number, number][] = []
  // A pyramid of big, long timbers: five on the bottom, then four, three, two and one.
  const rows = [5, 4, 3, 2, 1]
  for (let row = 0; row < rows.length; row++) {
    const n = rows[row]
    for (let i = 0; i < n; i++) {
      logs.push([-3.2 + row * 0.78, 0.72 + row * 1.18, (-(n - 1) / 2 + i) * 1.5])
    }
  }
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      {/* The stack of logs. */}
      <group onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        {logs.map(([lx, ly, lz], i) => (
          <mesh key={i} position={[lx, ly, lz]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.68, 0.68, 5.4, 10]} />
            <meshStandardMaterial color="#8a6a44" roughness={0.95} />
          </mesh>
        ))}
        {/* The pale cut end of the pile, so it reads as timber and not stones. */}
        <mesh position={[-0.3, 4.65, -0.85]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.68, 0.68, 0.08, 10]} />
          <meshStandardMaterial color="#e2d3ae" roughness={0.9} />
        </mesh>
      </group>
      {/* Boards on trestles. */}
      {[[4.2, 0.55, -0.4], [4.2, 0.62, -0.2], [4.2, 0.69, 0.0]].map(([bx, by, bz], i) => (
        <mesh key={'b' + i} position={[bx, by, bz]} castShadow>
          <boxGeometry args={[3.4, 0.14, 0.9]} />
          <meshStandardMaterial color="#c9a276" roughness={0.95} />
        </mesh>
      ))}
      {[[2.8, 0.3, -0.6], [5.6, 0.3, -0.6], [2.8, 0.3, 0.2], [5.6, 0.3, 0.2]].map(([tx, ty, tz], i) => (
        <mesh key={'t' + i} position={[tx, ty, tz]} castShadow>
          <boxGeometry args={[0.22, 0.6, 0.22]} />
          <meshStandardMaterial color={BROWN} roughness={0.95} />
        </mesh>
      ))}
      {/* A circular saw blade on its stand, beside the timber. */}
      <group
        position={[1.44 + 0.406, 0, 3.49 + 1.444]}
        rotation={[0, -0.4 - Math.PI / 12, 0]}
        scale={2}
        onClick={onClick}
        onPointerOver={onOver}
        onPointerOut={onOut}
      >
        <mesh position={[0, 1.5, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[1.35, 1.35, 0.12, 24]} />
          <meshStandardMaterial color="#b9bfc4" metalness={0.85} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.5, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.34, 0.34, 0.2, 12]} />
          <meshStandardMaterial color="#5d4a33" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[0.3, 0.8, 0.3]} />
          <meshStandardMaterial color={BROWN} roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.95, 0]} castShadow>
          <boxGeometry args={[1.1, 0.2, 1.1]} />
          <meshStandardMaterial color={BROWN} roughness={0.95} />
        </mesh>
      </group>
      {/* A sawhorse. */}
      <group position={[-4.2, 0, 1.8]} rotation={[0, 0.3, 0]}>
        <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[2.0, 0.18, 0.24]} /><meshStandardMaterial color={BROWN} roughness={0.95} /></mesh>
        <mesh position={[-0.7, 0.45, 0]} rotation={[0, 0, 0.35]} castShadow><boxGeometry args={[0.18, 1.1, 0.18]} /><meshStandardMaterial color={BROWN} roughness={0.95} /></mesh>
        <mesh position={[0.7, 0.45, 0]} rotation={[0, 0, -0.35]} castShadow><boxGeometry args={[0.18, 1.1, 0.18]} /><meshStandardMaterial color={BROWN} roughness={0.95} /></mesh>
      </group>
    </group>
  )
}

/**
 * One anchor, lying on its side with the flukes up, so its shape reads from above:
 * a long shank, a crossbar stock at the top, a ring at the crown, and two arms
 * sweeping out to broad, pointed flukes.
 */
function AnchorShape({ scale = 1, rot = 0, color = '#4a3a2c' }: { scale?: number; rot?: number; color?: string }) {
  return (
    <group rotation={[0, rot, 0]} scale={scale}>
      {/* The shank, running the length of the anchor. */}
      <mesh position={[0, 0.15, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.17, 3.2, 8]} />
        <meshStandardMaterial color={color} roughness={0.8} metalness={0.35} />
      </mesh>
      {/* The stock: a crossbar across the top of the shank. */}
      <mesh position={[0, 1.5, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 1.9, 8]} />
        <meshStandardMaterial color={color} roughness={0.8} metalness={0.35} />
      </mesh>
      {/* The ring at the crown, where the cable is shackled. */}
      <mesh position={[0, 1.85, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.3, 0.09, 7, 14]} />
        <meshStandardMaterial color="#6b5340" roughness={0.75} metalness={0.4} />
      </mesh>
      {/* The crown of the arms: a heavy collar where the shank meets the curve. */}
      <mesh position={[0, -1.35, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.2, 0.7, 8]} />
        <meshStandardMaterial color={color} roughness={0.8} metalness={0.35} />
      </mesh>
      {/* The two arms, sweeping out and up from the crown. */}
      {[-1, 1].map((sd) => (
        <group key={sd} rotation={[0, 0, sd * 0.85]}>
          <mesh position={[sd * 0.85, -1.15, 0]} rotation={[0, 0, sd * -0.85]} castShadow>
            <boxGeometry args={[0.22, 1.5, 0.34]} />
            <meshStandardMaterial color={color} roughness={0.8} metalness={0.35} />
          </mesh>
          {/* The fluke: a broad triangular palm. */}
          <mesh position={[sd * 1.5, -0.62, 0]} rotation={[0, 0, sd * -0.6]} castShadow>
            <boxGeometry args={[1.5, 0.22, 0.72]} />
            <meshStandardMaterial color={color} roughness={0.8} metalness={0.35} />
          </mesh>
          {/* The bill: the point that bites the ground. */}
          <mesh position={[sd * 2.25, -0.34, 0]} rotation={[0, 0, sd * -0.9]} castShadow>
            <coneGeometry args={[0.3, 0.95, 7]} />
            <meshStandardMaterial color={color} roughness={0.8} metalness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** A big coil of rope with anchors beside it: the cordage and shipfitting of a port town. */
function RopePile({ u, v, rot = 0, onClick }: { u: number; v: number; rot?: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  // The coil sits inside this group; the anchors are placed by how far they stand from
  // the coil on the map (west, east, and lying on top of it), which keeps the whole
  // pile of anchors together whatever way the group is turned.
  const COIL = { x: -2.2, z: 0.4 }
  const cos = Math.cos(rot)
  const sin = Math.sin(rot)
  /** A point on the map, given as an offset from the coil, in this group's own frame. */
  const near = (dx: number, dz: number): [number, number] =>
    [COIL.x + dx * cos - dz * sin, COIL.z + dx * sin + dz * cos]
  // The whole pile has slipped a little to the west, so the anchor on the right keeps its
  // room and the one on the left stays where it was.
  const west = near(-2.8, 0.3)
  const east = near(3.6, -0.2)
  const onTop = near(0.2, 0.6)
  return (
    <group
      position={[x, y, z]}
      rotation={[0, rot, 0]}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {/* The coil of rope: three fat coils, one on another, with the loose end
          trailing off over the ground. */}
      <group position={[-2.2, 0, 0.4]}>
        <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[1.4, 0.3, 8, 18]} />
          <meshStandardMaterial color="#a8853f" roughness={0.95} />
        </mesh>
        <mesh position={[0.14, 0.62, -0.08]} rotation={[Math.PI / 2, 0, 0.5]} castShadow>
          <torusGeometry args={[1.16, 0.27, 8, 18]} />
          <meshStandardMaterial color="#b8974a" roughness={0.95} />
        </mesh>
        <mesh position={[-0.1, 0.98, 0.1]} rotation={[Math.PI / 2, 0, -0.35]} castShadow>
          <torusGeometry args={[0.86, 0.24, 8, 16]} />
          <meshStandardMaterial color="#c2a055" roughness={0.95} />
        </mesh>
        {/* The loose end, running out over the ground. */}
        <mesh position={[1.4, 0.16, 1.25]} rotation={[0, 0.7, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 2.2, 8]} />
          <meshStandardMaterial color="#a8853f" roughness={0.95} />
        </mesh>
        <mesh position={[2.3, 0.14, 2.1]} rotation={[0, 1.2, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 1.9, 8]} />
          <meshStandardMaterial color="#a8853f" roughness={0.95} />
        </mesh>
      </group>
      {/* Three anchors, all of them on the rope or right round it: the great one
          standing on the west side of the coil, one leaning on the east side, and the
          small one lying across the top of the rope. They are placed by their offset
          from the coil on the map, so they hug the pile instead of standing off in
          the field, and none of them reaches the lettering to the north. */}
      <group position={[west[0], 1.25, west[1]]} rotation={[0, -rot, 0.12]}>
        <AnchorShape scale={0.95} rot={0} />
      </group>
      <group position={[east[0], 1.1, east[1]]} rotation={[0, -rot, -0.22]}>
        <AnchorShape scale={0.8} rot={0.3} />
      </group>
      <group position={[onTop[0], 1.35, onTop[1]]} rotation={[Math.PI / 2, 0, 0.2]}>
        <AnchorShape scale={0.65} rot={-0.4} color="#584636" />
      </group>
    </group>
  )
}

/** A couple of rum barrels standing on the shore: the colony's trade, ready to ship. */
function RumBarrels({ u, v, rot = 0, onClick }: { u: number; v: number; rot?: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  return (
    <group
      position={[x, y, z]}
      rotation={[0, rot, 0]}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {/* The barrel standing upright. */}
      <group position={[-1.3, 0, 0]}>
        <mesh position={[0, 1.45, 0]} castShadow>
          <cylinderGeometry args={[1.15, 1.05, 2.9, 12]} />
          <meshStandardMaterial color="#7a5633" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.6, 0]} castShadow>
          <cylinderGeometry args={[1.2, 1.2, 0.3, 12]} />
          <meshStandardMaterial color="#3a2f28" roughness={0.6} metalness={0.4} />
        </mesh>
        <mesh position={[0, 2.3, 0]} castShadow>
          <cylinderGeometry args={[1.2, 1.2, 0.3, 12]} />
          <meshStandardMaterial color="#3a2f28" roughness={0.6} metalness={0.4} />
        </mesh>
        <mesh position={[0, 2.95, 0]}>
          <cylinderGeometry args={[1.0, 1.0, 0.14, 12]} />
          <meshStandardMaterial color="#8a6a3f" roughness={0.9} />
        </mesh>
      </group>
      {/* The third one, standing behind the pair, a shade darker. */}
      <group position={[0.95, 0, -1.85]}>
        <mesh position={[0, 1.35, 0]} castShadow>
          <cylinderGeometry args={[1.05, 0.95, 2.7, 12]} />
          <meshStandardMaterial color="#6f4e2f" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[1.1, 1.1, 0.3, 12]} />
          <meshStandardMaterial color="#3a2f28" roughness={0.6} metalness={0.4} />
        </mesh>
        <mesh position={[0, 2.15, 0]} castShadow>
          <cylinderGeometry args={[1.1, 1.1, 0.3, 12]} />
          <meshStandardMaterial color="#3a2f28" roughness={0.6} metalness={0.4} />
        </mesh>
        <mesh position={[0, 2.75, 0]}>
          <cylinderGeometry args={[0.92, 0.92, 0.14, 12]} />
          <meshStandardMaterial color="#8a6a3f" roughness={0.9} />
        </mesh>
      </group>
      {/* The other one, rolled over on its side. */}
      <group position={[1.4, 1.15, 0.7]} rotation={[Math.PI / 2, 0, 0.3]}>
        <mesh castShadow>
          <cylinderGeometry args={[1.1, 1.0, 2.8, 12]} />
          <meshStandardMaterial color="#7a5633" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.6, 0]} castShadow>
          <cylinderGeometry args={[1.16, 1.16, 0.3, 12]} />
          <meshStandardMaterial color="#3a2f28" roughness={0.6} metalness={0.4} />
        </mesh>
        <mesh position={[0, -0.6, 0]} castShadow>
          <cylinderGeometry args={[1.16, 1.16, 0.3, 12]} />
          <meshStandardMaterial color="#3a2f28" roughness={0.6} metalness={0.4} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * A magazine yard: a stack of muskets piled on a low trestle, with a stack of cast field
 * guns beside it - the stores a colony's army draws on.
 */
function ArmsStore({ u, v, rot = 0, scale = 0.8, onClick }: { u: number; v: number; rot?: number; scale?: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  return (
    <group
      position={[x, y, z]}
      rotation={[0, rot, 0]}
      scale={scale}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {/* The stack of rifles, on a low timber trestle: three courses of long brown barrels
          with steel bayonets, laid end to end so the stack reads from above. */}
      <group position={[-2.4, 0, 0]}>
        <mesh position={[0, 0.32, -1.9]} castShadow><boxGeometry args={[3.4, 0.5, 0.5]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        <mesh position={[0, 0.32, 1.9]} castShadow><boxGeometry args={[3.4, 0.5, 0.5]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        {[[0, 0], [-0.7, 0], [0.7, 0], [-0.35, 1], [0.35, 1], [0, 2]].map(([rx, row], i) => (
          <group key={i} position={[rx, 0.62 + row * 0.34, 0]}>
            <mesh position={[0, 0, -0.9]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.13, 0.15, 4.2, 6]} />
              <meshStandardMaterial color={BROWN} roughness={0.85} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0, 1.55]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <coneGeometry args={[0.13, 0.9, 6]} />
              <meshStandardMaterial color="#9aa0a6" roughness={0.5} metalness={0.55} />
            </mesh>
          </group>
        ))}
      </group>
      {/* The stack of cannon: three barrels piled on a timber cradle, muzzles to the north. */}
      <group position={[1.4, 0, 0]}>
        <mesh position={[0, 0.3, -1.7]} castShadow><boxGeometry args={[3.0, 0.45, 0.6]} /><meshStandardMaterial color={BROWN} roughness={0.95} /></mesh>
        <mesh position={[0, 0.3, 1.7]} castShadow><boxGeometry args={[3.0, 0.45, 0.6]} /><meshStandardMaterial color={BROWN} roughness={0.95} /></mesh>
        {[[-0.7, 0], [0.7, 0], [0, 1]].map(([rx, row], i) => (
          <group key={i} position={[rx, 0.75 + row * 1.0, 0]}>
            <mesh position={[0, 0, -0.6]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.42, 0.62, 4.6, 10]} />
              <meshStandardMaterial color="#2f2a26" roughness={0.7} metalness={0.45} />
            </mesh>
            <mesh position={[0, 0, 1.75]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.46, 0.5, 0.5, 10]} />
              <meshStandardMaterial color="#241f1c" roughness={0.7} metalness={0.5} />
            </mesh>
          </group>
        ))}
        {/* A few round shot lying by the guns. */}
        {[[-1.5, 2.6], [-0.9, 2.9], [-1.2, 3.3]].map(([bx, bz], i) => (
          <mesh key={i} position={[bx, 0.34, bz]} castShadow>
            <sphereGeometry args={[0.38, 8, 6]} />
            <meshStandardMaterial color="#241f1c" roughness={0.7} metalness={0.5} />
          </mesh>
        ))}
        {/* A pyramid of round shot stacked up in front of the muzzles. */}
        {[4, 3, 2, 1].map((count, row) =>
          Array.from({ length: count }, (_, i) => {
            const bx = (i - (count - 1) / 2) * 0.76
            return (
              <mesh key={`${row}-${i}`} position={[bx, 0.36 + row * 0.68, -3.9]} castShadow>
                <sphereGeometry args={[0.38, 8, 6]} />
                <meshStandardMaterial color="#241f1c" roughness={0.7} metalness={0.5} />
              </mesh>
            )
          }),
        )}
      </group>
    </group>
  )
}

/**
 * A small ironworks: a charcoal furnace with its chimney, a crucible on a stone stand
 * throwing off a few faint sparks, and two freshly cast cannon lying on the sand.
 *
 * This is Salisbury in miniature: the place where Connecticut cast the guns the Continental
 * Army fired. Clicking it opens the story of the colony's economy.
 */
function IronWorks({ u, v, rot = 0, scale = 0.8, onClick }: { u: number; v: number; rot?: number; scale?: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  const sparks = useRef<THREE.Group>(null)
  // A handful of embers, each on its own little arc out of the crucible.
  const bits = useMemo(() => {
    const r = mulberry32(21)
    return Array.from({ length: 9 }, () => ({
      dx: (r() - 0.5) * 1.5,
      dz: (r() - 0.5) * 1.5,
      speed: 0.5 + r() * 0.7,
      phase: r(),
      size: 0.06 + r() * 0.07,
    }))
  }, [])
  useFrame((st) => {
    const t = st.clock.elapsedTime
    if (!sparks.current) return
    sparks.current.children.forEach((child, i) => {
      const b = bits[i]
      const age = (t * b.speed + b.phase) % 1
      const m = child as THREE.Mesh
      m.position.set(b.dx * age * 2.2, age * 2.6, b.dz * age * 2.2)
      const mat = m.material as THREE.MeshBasicMaterial
      // Very faint: a warm flicker, not a firework.
      mat.opacity = 0.5 * (1 - age) * (1 - age)
      m.scale.setScalar(1 - age * 0.5)
    })
  })
  return (
    <group
      position={[x, y, z]}
      rotation={[0, rot, 0]}
      scale={scale}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {/* The furnace house: a low stone building with a dark roof. */}
      <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.4, 4.4, 5.8]} />
        <meshStandardMaterial color={STONE} roughness={0.92} />
      </mesh>
      <mesh position={[0, 4.6, 0]} castShadow>
        <boxGeometry args={[7.9, 0.45, 6.3]} />
        <meshStandardMaterial color={DARK} roughness={0.9} />
      </mesh>
      {/* The stack, tapering as it rises. */}
      <mesh position={[-2.0, 6.0, -1.4]} castShadow>
        <cylinderGeometry args={[0.62, 0.92, 3.4, 10]} />
        <meshStandardMaterial color={BRICK} roughness={0.95} />
      </mesh>
      <mesh position={[-2.0, 7.9, -1.4]} castShadow>
        <cylinderGeometry args={[0.72, 0.62, 0.5, 10]} />
        <meshStandardMaterial color={DARK} roughness={0.9} />
      </mesh>
      {/* The open mouth of the furnace, glowing faintly. */}
      <mesh position={[3.75, 1.4, 0]}>
        <boxGeometry args={[0.35, 1.6, 2.2]} />
        <meshBasicMaterial color="#c25a1c" />
      </mesh>
      {/* A heap of charcoal and ore beside the door. */}
      <mesh position={[4.5, 0.42, 2.0]} castShadow>
        <coneGeometry args={[1.1, 0.85, 7]} />
        <meshStandardMaterial color="#2b2622" roughness={0.98} />
      </mesh>
      {/* The crucible on its stone stand, and the sparks coming off it. */}
      <mesh position={[-4.0, 0.45, 2.2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.85, 0.98, 0.9, 8]} />
        <meshStandardMaterial color={STONE} roughness={0.95} />
      </mesh>
      <mesh position={[-4.0, 1.25, 2.2]} castShadow>
        <cylinderGeometry args={[0.72, 0.52, 0.9, 10]} />
        <meshStandardMaterial color="#8a7a68" roughness={0.9} />
      </mesh>
      {/* The hot metal inside the crucible. */}
      <mesh position={[-4.0, 1.66, 2.2]}>
        <cylinderGeometry args={[0.62, 0.62, 0.08, 10]} />
        <meshBasicMaterial color="#ffb03a" />
      </mesh>
      <group ref={sparks} position={[-4.0, 1.7, 2.2]}>
        {bits.map((b) => (
          <mesh key={b.phase}>
            <sphereGeometry args={[b.size, 5, 4]} />
            <meshBasicMaterial color="#ffd27a" transparent opacity={0.4} depthWrite={false} />
          </mesh>
        ))}
      </group>
      {/* A pair of freshly cast cannon on the sand, still on their small beds. */}
      {[[5.6, -3.0, 0.5], [7.4, -0.6, -0.35]].map(([cx, cz, yaw], i) => (
        <group key={i} position={[cx, 0.62, cz]} rotation={[0, yaw, 0]}>
          {/* The barrel, tapering to the muzzle. */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.38, 0.56, 3.5, 10]} />
            <meshStandardMaterial color="#3d4149" roughness={0.55} metalness={0.5} />
          </mesh>
          {/* The knob at the breech. */}
          <mesh position={[0, 0, -1.8]} castShadow>
            <sphereGeometry args={[0.4, 8, 6]} />
            <meshStandardMaterial color="#3d4149" roughness={0.55} metalness={0.5} />
          </mesh>
          {/* The small bed of timber it rests on. */}
          <mesh position={[0, -0.4, 0]} castShadow>
            <boxGeometry args={[1.1, 0.26, 3.2]} />
            <meshStandardMaterial color={BROWN} roughness={0.95} />
          </mesh>
        </group>
      ))}
      {/* An iron bar and a tool left on the ground. */}
      <mesh position={[2.0, 0.12, 3.4]} rotation={[0, 0.5, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 2.6, 7]} />
        <meshStandardMaterial color="#464a52" roughness={0.6} metalness={0.4} />
      </mesh>
    </group>
  )
}

/** A humpback whale, swimming slowly in a small circle in the open sea. */
/** How far the whale's tail is kicked up out of the water, in radians. */
const TAIL_UP = 0.72
/** Where the blowhole sits on the whale, in its own frame. */
const BLOWHOLE_X = 6.4
const BLOWHOLE_Y = 2.9
/** The fountain that leaps from a whale's blowhole. Every drop has its own arc, its own
 *  speed and its own bearing, so the water rises in a spreading plume instead of sitting
 *  on the head like a horn. */
const SPOUT_DROPS: { rate: number; phase: number; bearing: number; reach: number; size: number }[] =
  Array.from({ length: 34 }, (_, i) => ({
    rate: 0.5 + (i % 7) * 0.05,
    phase: (i * 0.618) % 1,
    bearing: i * 2.399963,
    reach: 1.6 + (i % 6) * 0.55,
    size: 0.75 - (i % 5) * 0.11,
  }))
/** How high the fountain throws, and how far it spreads, in world units. */
const SPOUT_HEIGHT = 10
const SPOUT_SPREAD = 6
/** The fountain comes in bursts, not as a constant stream: how often it bursts, and how
 *  long one burst lasts. */
const SPOUT_PERIOD = 6
const SPOUT_BURST = 3.2
/** The whale dives now and then: how often, how long the dive lasts, and how deep it goes. */
const DIVE_PERIOD = 16
const DIVE_AT = 10.5
const DIVE_LENGTH = 3.4
const DIVE_DEPTH = 4.6

/** How far under the water the whale is at time t: nothing, then a smooth dive and back. */
function diveAt(t: number, phase: number) {
  const p = (t + phase * 5) % DIVE_PERIOD
  if (p < DIVE_AT || p > DIVE_AT + DIVE_LENGTH) return 0
  return Math.sin(((p - DIVE_AT) / DIVE_LENGTH) * Math.PI)
}

/** How strong the fountain is at time t: a short burst every few seconds, then nothing. */
function spoutAt(t: number, phase: number) {
  const p = (t + phase * 3) % SPOUT_PERIOD
  if (p > SPOUT_BURST) return 0
  return Math.sin((p / SPOUT_BURST) * Math.PI)
}

function HumpbackWhale({
  u, v, scale = 1, yaw = 0, radius = 13, speed = 0.05, phase = 0,
}: { u: number; v: number; scale?: number; yaw?: number; radius?: number; speed?: number; phase?: number }) {
  const openWhaling = useUiStore((s) => s.openWhaling)
  const [cx, cz] = toWorld(u, v)
  const drops = useRef<(THREE.Mesh | null)[]>([])
  const body = useRef<THREE.Group>(null)
  const tail = useRef<THREE.Group>(null)
  useFrame((s) => {
    const t = s.clock.elapsedTime
    // The dive: the whale sinks under the water for a short while, then comes back up.
    const dive = diveAt(t, phase)
    // The whale swims a slow, small circle about its patch of sea, and rolls a little
    // as it turns, so it never sits still and never runs away.
    const g = body.current
    if (g) {
      // The angle of the circle, chosen so that the whale starts off heading `yaw`.
      const a = t * speed - yaw - Math.PI / 2
      g.position.set(cx + Math.cos(a) * radius, WATER_Y - 0.2 + Math.sin(t * 0.5 + phase) * 0.12 - dive * DIVE_DEPTH, cz + Math.sin(a) * radius)
      // It faces the way it is going: the tangent of the circle.
      g.rotation.y = -a - Math.PI / 2
      g.rotation.z = Math.sin(t * 0.35 + phase) * 0.05
    }
    // The tail is kicked up out of the water, and slowly rises and falls as it swims.
    // It comes down as the whale dives, so the whole animal goes under together.
    const tailG = tail.current
    if (tailG) {
      const swing = Math.sin(t * 0.55 + phase) * 0.26 * (1 - dive)
      tailG.rotation.z = -TAIL_UP * (1 - 0.8 * dive) + swing
    }
    // The fountain: a burst of spray every few seconds, and nothing in between. It
    // stops while the whale is under the water.
    const burst = spoutAt(t, phase) * (1 - dive)
    SPOUT_DROPS.forEach((d, i) => {
      const m = drops.current[i]
      if (!m) return
      // The drops climb their own parabola out of the blowhole and fall back, spreading
      // as they go, and they climb more slowly than they used to.
      const p = (t * d.rate * 0.45 + d.phase) % 1
      // Up and out on a parabola: quick out of the blowhole, slow at the top, down at the end.
      const rise = 4 * SPOUT_HEIGHT * p * (1 - p)
      const out = SPOUT_SPREAD * d.reach * 0.3 * p
      const g = d.size * Math.min(1, p * 8) * (1 - 0.4 * p) * burst
      m.visible = burst > 0.01
      m.scale.set(g, g * 1.15, g)
      m.position.set(Math.cos(d.bearing) * out, rise, Math.sin(d.bearing) * out)
    })
  })
  return (
    <group
      ref={body}
      position={[cx, WATER_Y - 0.2, cz]}
      onClick={(e: { stopPropagation: () => void }) => {
        e.stopPropagation()
        openWhaling()
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <group scale={scale}>
        <group>
          {/* The body is a plain straight tube, and there is no head on the front of it.
              A ball capping the end of a tube reads as something else entirely, and this
              game is played by children. The tube is the same length and radius as the
              rounded body it replaces, so the tail, the fins and the fountain all stay
              exactly where they were. */}
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[2.6, 2.6, 12.7, 12]} />
            <meshStandardMaterial color="#3d4a55" roughness={0.75} />
          </mesh>
          <mesh position={[0, -1.5, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[1.7, 1.7, 9.8, 10]} />
            <meshStandardMaterial color="#8d9298" roughness={0.8} />
          </mesh>
          <mesh position={[3.2, -0.6, 4.0]} rotation={[0.2, 0, -0.15]} castShadow>
            <boxGeometry args={[4.6, 0.3, 1.0]} />
            <meshStandardMaterial color="#3d4a55" roughness={0.75} />
          </mesh>
          <mesh position={[3.2, -0.6, -4.0]} rotation={[-0.2, 0, -0.15]} castShadow>
            <boxGeometry args={[4.6, 0.3, 1.0]} />
            <meshStandardMaterial color="#3d4a55" roughness={0.75} />
          </mesh>
          {/* The tail is kicked up out of the water. The joint sits inside the body, so
              the tail never breaks away from it, and the flukes stay level, as a
              whale's do, however far the tail is raised. */}
          <group ref={tail} position={[-6.2, 0, 0]} rotation={[0, 0, -TAIL_UP]}>
            <mesh position={[-2.75, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <coneGeometry args={[1.5, 5.5, 8]} />
              <meshStandardMaterial color="#3d4a55" roughness={0.75} />
            </mesh>
            {/* Two lobes, the way a whale's flukes are: a notch in the middle and a
                swept point on each side. */}
            <group position={[-5.3, 0.7, 0]} rotation={[0, 0, TAIL_UP]}>
              <mesh position={[0, 0, 1.9]} rotation={[0.05, 0, 0]} castShadow>
                <boxGeometry args={[2.6, 0.3, 3.4]} />
                <meshStandardMaterial color="#3d4a55" roughness={0.75} />
              </mesh>
              <mesh position={[0, 0, -1.9]} rotation={[-0.05, 0, 0]} castShadow>
                <boxGeometry args={[2.6, 0.3, 3.4]} />
                <meshStandardMaterial color="#3d4a55" roughness={0.75} />
              </mesh>
              <mesh position={[-1.1, 0, 0]} rotation={[0, 0, 0]} castShadow>
                <boxGeometry args={[1.6, 0.28, 1.4]} />
                <meshStandardMaterial color="#3d4a55" roughness={0.75} />
              </mesh>
            </group>
          </group>
        </group>
        {/* The fountain: a plume of spray standing up out of the blowhole. */}
        <group position={[BLOWHOLE_X * scale, BLOWHOLE_Y * scale, 0]}>
          {SPOUT_DROPS.map((_, i) => (
            <mesh key={'sp' + i} ref={(el) => { drops.current[i] = el }}>
              <sphereGeometry args={[1, 8, 6]} />
              <meshStandardMaterial color="#eef6f9" transparent opacity={0.125} depthWrite={false} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  )
}

/** A little pen with a couple of dairy cows in it. */
function DairyPen({ u, v, rot = 0, scale = 1, chickens = 0, pigs = 0, spotted = true, onClick }: { u: number; v: number; rot?: number; scale?: number; chickens?: number; pigs?: number; spotted?: boolean; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  const posts: [number, number][] = []
  const W = 6.5, D = 5
  for (let i = 0; i <= 5; i++) {
    const t = i / 5
    posts.push([-W + 2 * W * t, -D], [-W + 2 * W * t, D], [-W, -D + 2 * D * t], [W, -D + 2 * D * t])
  }
  return (
    <group
      position={[x, y, z]}
      rotation={[0, rot, 0]}
      scale={scale}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {posts.map(([px, pz], i) => (
        <mesh key={i} position={[px, 0.9, pz]} castShadow>
          <boxGeometry args={[0.3, 1.8, 0.3]} />
          <meshStandardMaterial color={BROWN} roughness={0.95} />
        </mesh>
      ))}
      {/* Chickens scratching about in the pen. */}
      {Array.from({ length: chickens }, (_, i) => {
        const spots: [number, number][] = [[-4.2, -2.2], [3.4, 2.4], [-0.4, 3.2], [4.8, -3.0], [-5.2, 1.2]]
        const [px, pz] = spots[i % spots.length]
        return (
          <group key={'ch' + i} position={[px, 0, pz]} rotation={[0, i * 1.7, 0]}>
            <mesh position={[0, 0.55, 0]} castShadow><boxGeometry args={[0.9, 0.75, 0.7]} /><meshStandardMaterial color="#f3efe4" roughness={0.95} /></mesh>
            <mesh position={[0.45, 0.72, 0]} castShadow><sphereGeometry args={[0.26, 7, 6]} /><meshStandardMaterial color="#f3efe4" roughness={0.95} /></mesh>
            <mesh position={[0.45, 0.98, 0]} castShadow><boxGeometry args={[0.1, 0.24, 0.1]} /><meshStandardMaterial color="#b4392f" roughness={0.9} /></mesh>
            <mesh position={[0.66, 0.72, 0]} castShadow><boxGeometry args={[0.26, 0.1, 0.1]} /><meshStandardMaterial color="#d8a13a" roughness={0.9} /></mesh>
          </group>
        )
      })}
      {/* Pigs in the pen. */}
      {Array.from({ length: pigs }, (_, i) => {
        const spots: [number, number][] = [[-5.0, 2.6], [4.4, 1.2], [-2.2, -3.2]]
        const [px, pz] = spots[i % spots.length]
        return (
          <group key={'pg' + i} position={[px, 0, pz]} rotation={[0, i * 2.1, 0]}>
            <mesh position={[0, 0.6, 0]} castShadow><boxGeometry args={[1.7, 1.0, 0.95]} /><meshStandardMaterial color="#e8a3a8" roughness={0.95} /></mesh>
            <mesh position={[0.95, 0.62, 0]} castShadow><boxGeometry args={[0.7, 0.7, 0.7]} /><meshStandardMaterial color="#e8a3a8" roughness={0.95} /></mesh>
            <mesh position={[1.3, 0.55, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.16, 0.2, 0.3, 8]} /><meshStandardMaterial color="#d98c93" roughness={0.95} /></mesh>
            {[[-0.6, 0.3], [-0.6, -0.3], [0.6, 0.3], [0.6, -0.3]].map(([lx, lz], j) => (
              <mesh key={j} position={[lx, 0.2, lz]} castShadow><boxGeometry args={[0.22, 0.45, 0.22]} /><meshStandardMaterial color="#d98c93" roughness={0.95} /></mesh>
            ))}
          </group>
        )
      })}
      {[[-2.6, 1.4, 0.5], [2.4, -1.6, 2.3]].map(([px, pz, yaw], i) => (
        <group key={i} position={[px, 0, pz]} rotation={[0, yaw, 0]}>
          <mesh position={[0, 1.15, 0]} castShadow>
            <boxGeometry args={[3.0, 1.4, 1.5]} />
            <meshStandardMaterial color="#f4f1e8" roughness={0.95} />
          </mesh>
          {spotted && (
            <mesh position={[0.7, 1.15, 0.4]} castShadow>
              <boxGeometry args={[1.1, 1.0, 0.7]} />
              <meshStandardMaterial color="#2f3138" roughness={0.95} />
            </mesh>
          )}
          <mesh position={[1.6, 1.45, 0]} castShadow>
            <boxGeometry args={[0.9, 0.85, 0.85]} />
            <meshStandardMaterial color="#f4f1e8" roughness={0.95} />
          </mesh>
          <mesh position={[2.1, 1.6, 0]} castShadow>
            <boxGeometry args={[0.5, 0.45, 0.6]} />
            <meshStandardMaterial color="#3a3a42" roughness={0.95} />
          </mesh>
          {[[-1.1, 0.55], [-1.1, -0.55], [1.0, 0.55], [1.0, -0.55]].map(([lx, lz], j) => (
            <mesh key={j} position={[lx, 0.35, lz]} castShadow>
              <boxGeometry args={[0.32, 0.75, 0.32]} />
              <meshStandardMaterial color="#2f3138" roughness={0.95} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Smoke({ x, y, z }: { x: number; y: number; z: number }) {
  const ref = useRef<THREE.Group>(null)
  const puffs = useMemo(() => Array.from({ length: 7 }, (_, i) => i), [])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    if (!ref.current) return
    ref.current.children.forEach((child, i) => {
      const age = (t * 0.35 + i / puffs.length) % 1
      child.position.set(Math.sin(age * 4 + i) * age * 3.5, age * 11, Math.cos(age * 3 + i) * age * 2)
      const m = child as THREE.Mesh
      const mat = m.material as THREE.MeshBasicMaterial
      mat.opacity = 0.17 * (1 - age)
      const sc = 1 + age * 2.6
      m.scale.setScalar(sc)
    })
  })
  return (
    <group ref={ref} position={[x, y, z]}>
      {puffs.map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[1.1, 7, 6]} />
          <meshBasicMaterial color="#cfc9bd" transparent opacity={0.15} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}



/** A small white clapboard church with a steeple, at the south-west corner of Pennsylvania. */
function Church({ u, v, onClick }: { u: number; v: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  const WHITE = "#f2ede0"
  const ROOF_C = "#6d4a33"
  return (
    // Turned a quarter turn so the front door faces south, towards the player.
    <group
      position={[x, y, z]}
      rotation={[0, Math.PI / 2, 0]}
      scale={0.85}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {/* nave */}
      <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.5, 3.4, 4.4]} />
        <meshStandardMaterial color={WHITE} roughness={0.92} />
      </mesh>
      {/* gable roof */}
      <mesh position={[0, 3.4, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <coneGeometry args={[3.1, 2.4, 4]} />
        <meshStandardMaterial color={ROOF_C} roughness={0.9} />
      </mesh>
      {/* steeple tower at the front */}
      <mesh position={[-3.6, 4.6, 0]} castShadow>
        <boxGeometry args={[2.2, 9.2, 2.2]} />
        <meshStandardMaterial color={WHITE} roughness={0.92} />
      </mesh>
      {/* belfry openings, dark */}
      <mesh position={[-3.6, 7.4, 1.15]} castShadow>
        <boxGeometry args={[1.1, 1.4, 0.2]} />
        <meshStandardMaterial color="#2f2a24" roughness={0.95} />
      </mesh>
      <mesh position={[-3.6, 7.4, -1.15]} castShadow>
        <boxGeometry args={[1.1, 1.4, 0.2]} />
        <meshStandardMaterial color="#2f2a24" roughness={0.95} />
      </mesh>
      {/* steeple spire */}
      <mesh position={[-3.6, 10.6, 0]} castShadow>
        <coneGeometry args={[1.75, 4.2, 4]} />
        <meshStandardMaterial color={ROOF_C} roughness={0.9} />
      </mesh>
      {/* weathervane: a larger gold cross on top of the steeple */}
      <mesh position={[-3.6, 13.1, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.09, 1.8, 5]} />
        <meshStandardMaterial color="#c9a23a" metalness={0.5} roughness={0.45} />
      </mesh>
      <mesh position={[-3.6, 13.9, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
        <boxGeometry args={[1.25, 1.25, 0.12]} />
        <meshStandardMaterial color="#c9a23a" metalness={0.5} roughness={0.45} />
      </mesh>
      {/* front door and windows */}
      <mesh position={[-4.72, 1.1, 0]} castShadow>
        <boxGeometry args={[0.2, 2.2, 1.3]} />
        <meshStandardMaterial color="#5a3a28" roughness={0.9} />
      </mesh>
      {[-1.6, 1.6].map((pz) => (
        <group key={pz}>
          <mesh position={[0, 2.1, pz]} castShadow>
            <boxGeometry args={[1.1, 1.5, 0.2]} />
            <meshStandardMaterial color="#3d4a5c" roughness={0.6} metalness={0.1} />
          </mesh>
          <mesh position={[0, 2.1, pz]} castShadow>
            <boxGeometry args={[1.4, 0.16, 0.24]} />
            <meshStandardMaterial color={WHITE} roughness={0.92} />
          </mesh>
        </group>
      ))}
      {/* a small churchyard fence along the front */}
      {[-2.4, -0.8, 0.8, 2.4].map((px) => (
        <mesh key={px} position={[-3.9, 0.6, px]} castShadow>
          <boxGeometry args={[0.16, 1.2, 0.16]} />
          <meshStandardMaterial color="#7a6a55" roughness={0.95} />
        </mesh>
      ))}
    </group>
  )
}

/** A small cattle pen: a low fence with a couple of beasts inside. */
function CattlePen({ u, v }: { u: number; v: number }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  const posts: [number, number][] = []
  const W = 9, D = 7
  for (let i = 0; i <= 6; i++) {
    const t = i / 6
    posts.push([-W + 2 * W * t, -D], [-W + 2 * W * t, D], [-W, -D + 2 * D * t], [W, -D + 2 * D * t])
  }
  return (
    <group position={[x, y, z]}>
      {posts.map(([px, pz], i) => (
        <mesh key={i} position={[px, 1.0, pz]} castShadow><boxGeometry args={[0.32, 2.0, 0.32]} /><meshStandardMaterial color={BROWN} roughness={0.95} /></mesh>
      ))}
      {[[-5.4, 2.4], [4.6, -2.6], [-1.2, -3.9], [6.2, 2.2]].map(([px, pz], i) => (
        <group key={i} position={[px, 0, pz]} rotation={[0, i * 1.2, 0]}>
          <mesh position={[0, 1.2, 0]} castShadow><boxGeometry args={[3.2, 1.5, 1.4]} /><meshStandardMaterial color="#6b4a32" roughness={0.9} /></mesh>
          <mesh position={[1.7, 1.6, 0]} castShadow><boxGeometry args={[1.0, 0.9, 0.9]} /><meshStandardMaterial color="#5c3f2b" roughness={0.9} /></mesh>
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[1.9, 2.2, sd * 0.45]} rotation={[0, 0, sd * 0.5]} castShadow><boxGeometry args={[0.9, 0.16, 0.16]} /><meshStandardMaterial color="#d9c9a8" roughness={0.9} /></mesh>
          ))}
        </group>
      ))}
      {[[-4.0, -0.6], [-0.5, 2.4], [2.6, 1.6], [-2.8, -1.2], [1.4, -2.2], [3.4, -0.6], [-1.6, 0.4], [5.8, -0.8]].map(([px, pz], i) => (
        <group key={'s' + i} position={[px, 0, pz]} rotation={[0, i * 2.1 + 0.6, 0]}>
          <mesh position={[0, 0.85, 0]} castShadow><boxGeometry args={[1.7, 1.1, 0.9]} /><meshStandardMaterial color="#efe7d6" roughness={0.95} /></mesh>
          <mesh position={[0.95, 1.05, 0]} castShadow><boxGeometry args={[0.6, 0.6, 0.55]} /><meshStandardMaterial color="#3a3a42" roughness={0.95} /></mesh>
        </group>
      ))}
      {[[-1.2, -2.2], [3.2, -2.4], [-2.6, 1.0], [1.2, 2.6], [-6.6, -1.4], [0.2, -1.0], [4.8, 1.0], [-3.4, 3.4]].map(([px, pz], i) => (
        <group key={'ch' + i} position={[px, 0, pz]} rotation={[0, i * 2.4, 0]}>
          <mesh position={[0, 0.65, 0]} castShadow><boxGeometry args={[1.1, 0.9, 0.8]} /><meshStandardMaterial color="#f3efe4" roughness={0.95} /></mesh>
          <mesh position={[0.55, 1.0, 0]} castShadow><sphereGeometry args={[0.3, 7, 6]} /><meshStandardMaterial color="#f3efe4" roughness={0.95} /></mesh>
          <mesh position={[0.55, 1.32, 0]} castShadow><boxGeometry args={[0.12, 0.28, 0.12]} /><meshStandardMaterial color="#b4392f" roughness={0.9} /></mesh>
          <mesh position={[0.8, 1.0, 0]} castShadow><boxGeometry args={[0.3, 0.12, 0.12]} /><meshStandardMaterial color="#d8a13a" roughness={0.9} /></mesh>
        </group>
      ))}
    </group>
  )
}




/**
 * A tiny log cabin: a low box of stacked logs with a pitched shingle roof and a stone chimney.
 * Used for the small fishing settlement on the Gulf coast beside the hurricane.
 */
function LogCabin({
  u, v, rot = 0, onClick,
}: {
  u: number; v: number; rot?: number
  onClick?: () => void
}) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  return (
    <group
      position={[x, y, z]}
      rotation={[0, rot, 0]}
      onClick={(e: { stopPropagation: () => void }) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
      onPointerOver={() => { if (onClick) document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {/* log walls: three courses of cylinders */}
      {[-1.2, 0, 1.2].map((cy) => (
        <mesh key={cy} position={[0, 0.7 + cy * 0.001, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.55, 0.55, 4.4, 7]} />
          <meshStandardMaterial color="#6b4a2c" roughness={0.95} />
        </mesh>
      ))}
      {/* the courses themselves */}
      <mesh position={[0, 1.5, 0]} castShadow>
        <boxGeometry args={[4.2, 2.0, 2.6]} />
        <meshStandardMaterial color="#7a5636" roughness={0.95} />
      </mesh>
      <mesh position={[0, 2.45, 0]} castShadow>
        <boxGeometry args={[4.4, 0.22, 2.8]} />
        <meshStandardMaterial color="#5a4028" roughness={0.95} />
      </mesh>
      {/* pitched roof */}
      <mesh position={[0, 3.1, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <coneGeometry args={[2.1, 1.5, 4]} />
        <meshStandardMaterial color="#4a3520" roughness={0.95} />
      </mesh>
      {/* chimney */}
      <mesh position={[1.4, 3.4, 0.4]} castShadow>
        <boxGeometry args={[0.5, 1.6, 0.5]} />
        <meshStandardMaterial color="#8a8378" roughness={0.95} />
      </mesh>
      {/* door and a lit window */}
      <mesh position={[0, 0.9, 1.32]} castShadow>
        <boxGeometry args={[0.9, 1.5, 0.12]} />
        <meshStandardMaterial color="#3f2b1b" roughness={0.9} />
      </mesh>
      <mesh position={[-1.3, 1.6, 1.32]} castShadow>
        <boxGeometry args={[0.7, 0.6, 0.12]} />
        <meshStandardMaterial color="#e8c96a" emissive="#8a6a20" emissiveIntensity={0.4} roughness={0.7} />
      </mesh>
    </group>
  )
}

/** A rum ship: a merchantman at anchor off the Maryland dock. It stays put. */
function RumShip({ u, v, stripe = '#9a2f2a', yaw = 1.15, scale = 1, onClick }: { u: number; v: number; stripe?: string; yaw?: number; scale?: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  return (
    <group
      position={[x, WATER_Y + 0.2, z]}
      rotation={[0, yaw, 0]}
      scale={scale}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[11, 2.2, 3.4]} /><meshStandardMaterial color="#6b4a2c" roughness={0.9} /></mesh>
      <mesh position={[0, 2.2, 0]} castShadow><boxGeometry args={[9.5, 0.5, 3.0]} /><meshStandardMaterial color={stripe} roughness={0.9} /></mesh>
      <mesh position={[5.4, 1.6, 0]} castShadow><boxGeometry args={[2.4, 2.4, 2.0]} /><meshStandardMaterial color="#8a5a3c" roughness={0.9} /></mesh>
      <mesh position={[-4.2, 3.4, 0]} castShadow><cylinderGeometry args={[0.26, 0.34, 8.5, 8]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
      <mesh position={[1.6, 3.6, 0]} castShadow><cylinderGeometry args={[0.22, 0.3, 9.5, 8]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
      <mesh position={[-4.2, 5.4, 0]} castShadow><boxGeometry args={[6.4, 4.2, 0.25]} /><meshStandardMaterial color="#efe4c8" roughness={0.95} /></mesh>
      <mesh position={[1.6, 5.6, 0]} castShadow><boxGeometry args={[7.0, 4.6, 0.25]} /><meshStandardMaterial color="#efe4c8" roughness={0.95} /></mesh>
      <mesh position={[-4.2, 8.0, 0]} castShadow><cylinderGeometry args={[0.08, 0.08, 2.4, 6]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
      <mesh position={[1.6, 8.4, 0]} castShadow><cylinderGeometry args={[0.08, 0.08, 2.4, 6]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
    </group>
  )
}


/**
 * The black sail with the skull and crossbones painted on it.
 */
function jollyRogerTexture() {
  const W = 240, H = 150
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const g = canvas.getContext('2d')!
  g.fillStyle = '#17120e'; g.fillRect(0, 0, W, H)
  // The crossed bones behind the skull.
  g.strokeStyle = '#f2ede0'; g.lineWidth = 9; g.lineCap = 'round'
  g.beginPath(); g.moveTo(62, 128); g.lineTo(178, 44); g.moveTo(178, 128); g.lineTo(62, 44); g.stroke()
  // The end knobs on the bones.
  for (const [bx, by] of [[62, 128], [178, 128], [178, 44], [62, 44]]) {
    g.beginPath(); g.arc(bx, by, 9, 0, Math.PI * 2); g.stroke()
  }
  // The skull.
  g.fillStyle = '#f2ede0'
  g.beginPath(); g.ellipse(120, 58, 30, 32, 0, 0, Math.PI * 2); g.fill()
  g.fillRect(104, 84, 32, 18)
  g.fillStyle = '#17120e'
  g.beginPath(); g.ellipse(108, 52, 9, 11, 0, 0, Math.PI * 2); g.fill()
  g.beginPath(); g.ellipse(132, 52, 9, 11, 0, 0, Math.PI * 2); g.fill()
  g.beginPath(); g.moveTo(120, 68); g.lineTo(112, 80); g.lineTo(128, 80); g.closePath(); g.fill()
  for (let i = 0; i < 4; i++) g.fillRect(108 + i * 8, 86, 4, 12)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/**
 * A pirate ship and her quarry in the water between the Bahamas and Cuba: the black
 * ship fires a cannon every few seconds at the rum ship, which is already burning.
 * The shot is a ball that flies across the water and bursts on the rum ship's deck.
 */
/** A horse with a rider on it: an officer watching the line. */
function MountedMan({ x, z, coat, yaw = 0 }: { x: number; z: number; coat: string; yaw?: number }) {
  const y = heightAtXZ(x, z)
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      {/* the horse */}
      <mesh position={[0, 1.5, 0]} castShadow><boxGeometry args={[3.4, 1.2, 1.2]} /><meshStandardMaterial color="#5b4028" roughness={0.95} /></mesh>
      <mesh position={[1.9, 1.8, 0]} castShadow><boxGeometry args={[1.0, 0.9, 0.7]} /><meshStandardMaterial color="#5b4028" roughness={0.95} /></mesh>
      <mesh position={[2.45, 1.5, 0]} castShadow><boxGeometry args={[0.6, 0.6, 0.5]} /><meshStandardMaterial color="#4a3422" roughness={0.95} /></mesh>
      <mesh position={[-1.85, 1.95, 0]} castShadow><boxGeometry args={[0.5, 0.4, 0.35]} /><meshStandardMaterial color="#3a2a1c" roughness={0.95} /></mesh>
      {[[0.95, 0.42], [0.95, -0.42], [-0.95, 0.42], [-0.95, -0.42]].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.65, lz]} castShadow><boxGeometry args={[0.28, 1.3, 0.28]} /><meshStandardMaterial color="#4a3422" roughness={0.95} /></mesh>
      ))}
      {/* the rider */}
      <mesh position={[-0.15, 2.8, 0]} castShadow><boxGeometry args={[0.85, 1.4, 0.7]} /><meshStandardMaterial color={coat} roughness={0.9} /></mesh>
      <mesh position={[-0.15, 3.7, 0]} castShadow><sphereGeometry args={[0.27, 8, 6]} /><meshStandardMaterial color="#d9b48a" roughness={0.9} /></mesh>
      <mesh position={[-0.15, 4.0, 0]} castShadow><cylinderGeometry args={[0.33, 0.37, 0.26, 8]} /><meshStandardMaterial color="#2b2825" roughness={0.9} /></mesh>
      <mesh position={[-0.15, 4.12, 0]} castShadow><boxGeometry args={[0.12, 0.3, 0.7]} /><meshStandardMaterial color="#2b2825" roughness={0.9} /></mesh>
    </group>
  )
}

/** A broken supply wagon, tipped on its side with a wheel off its axle. */
function BrokenWagon({ x, z, yaw }: { x: number; z: number; yaw: number }) {
  const y = heightAtXZ(x, z)
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      <group rotation={[0, 0, 0.38]} position={[0, 0.75, 0]}>
        <mesh castShadow><boxGeometry args={[3.2, 1.2, 1.7]} /><meshStandardMaterial color="#6b4a2c" roughness={0.95} /></mesh>
        <mesh position={[0, 0.72, 0]} castShadow><boxGeometry args={[3.3, 0.2, 1.8]} /><meshStandardMaterial color="#4a3422" roughness={0.95} /></mesh>
      </group>
      {/* the wheel, off its axle and lying flat */}
      <mesh position={[1.5, 0.2, 1.2]} rotation={[Math.PI / 2, 0, 0.3]} castShadow><cylinderGeometry args={[0.75, 0.75, 0.16, 12]} /><meshStandardMaterial color="#3a2a1c" roughness={0.95} /></mesh>
      {/* a broken shaft in the grass */}
      <mesh position={[-2.0, 0.3, -0.8]} rotation={[0, 0.4, 0.5]} castShadow><boxGeometry args={[2.6, 0.16, 0.16]} /><meshStandardMaterial color="#3a2a1c" roughness={0.95} /></mesh>
    </group>
  )
}

/**
 * A small battlefield in the open country of Maine, between the northern "BRITISH TERRITORY"
 * words and the lighthouse: a line of redcoats facing a line of bluecoats, each side with a
 * field gun, firing at one another across the field.
 *
 * The guns take turns: the redcoats fire, then the bluecoats answer. Each shot has a muzzle
 * flash, a ball in flight, and a faint burst of smoke where it lands.
 */
function Battlefield({ u, v }: { u: number; v: number }) {
  const [x, z] = toWorld(u, v)
  // Every sprite in this battle - the soldiers, the officers on horseback, the flags and the
  // wreckage - opens the story of France's part in the war.
  const openFrenchInvolvement = useUiStore((s) => s.openFrenchInvolvement)
  // The redcoats stand to the north, the bluecoats to the south.
  const RED_Z = z - 10
  const BLUE_Z = z + 10
  const redGround = heightAtXZ(x, RED_Z)
  const blueGround = heightAtXZ(x, BLUE_Z)

  const ball = useRef<THREE.Mesh>(null)
  const redFlash = useRef<THREE.Group>(null)
  const blueFlash = useRef<THREE.Group>(null)
  const boom = useRef<THREE.Group>(null)
  const boomLight = useRef<THREE.PointLight>(null)
  const redLine = useRef<THREE.Group>(null)
  const blueLine = useRef<THREE.Group>(null)
  const redGun = useRef<THREE.Group>(null)
  const blueGun = useRef<THREE.Group>(null)
  // The second pair of guns, at the ends of the lines.
  const ball2 = useRef<THREE.Mesh>(null)
  const redFlash2 = useRef<THREE.Group>(null)
  const blueFlash2 = useRef<THREE.Group>(null)
  const boom2 = useRef<THREE.Group>(null)
  const boomLight2 = useRef<THREE.PointLight>(null)
  const redGun2 = useRef<THREE.Group>(null)
  const blueGun2 = useRef<THREE.Group>(null)

  // Where each gun fires from, and where the shot lands.
  const RED_MUZZLE = { x, y: redGround + 1.5, z: RED_Z + 1.6 }
  const BLUE_MUZZLE = { x, y: blueGround + 1.5, z: BLUE_Z - 1.6 }
  const RED_HIT = { x, y: blueGround + 0.7, z: BLUE_Z - 2.2 }
  const BLUE_HIT = { x, y: redGround + 0.7, z: RED_Z + 2.2 }
  // The second pair stands at the ends of the lines and fires across the field at one
  // another, the two shots crossing in the middle of the fight.
  const RED2_X = x - 9.6
  const BLUE2_X = x + 9.6
  // The angle each gun turns to face the other one.
  const CROSS_ANGLE = Math.atan2(BLUE2_X - RED2_X, BLUE_Z - RED_Z)
  const CROSS_SIN = Math.sin(CROSS_ANGLE)
  const CROSS_COS = Math.cos(CROSS_ANGLE)
  const RED2_MUZZLE = { x: RED2_X + CROSS_SIN * 1.6, y: redGround + 1.5, z: RED_Z + CROSS_COS * 1.6 }
  const BLUE2_MUZZLE = { x: BLUE2_X - CROSS_SIN * 1.6, y: blueGround + 1.5, z: BLUE_Z - CROSS_COS * 1.6 }
  // Each shot lands at the foot of the gun it was fired at.
  const RED2_HIT = { x: BLUE2_X - CROSS_SIN * 1.6, y: blueGround + 0.7, z: BLUE_Z - CROSS_COS * 1.6 }
  const BLUE2_HIT = { x: RED2_X + CROSS_SIN * 1.6, y: redGround + 0.7, z: RED_Z + CROSS_COS * 1.6 }

  const INTERVAL = 9       // seconds for a round: both sides fire once
  const SECOND_OFFSET = 2.25 // the second pair answers in between the first pair's shots
  const FLASH = 0.22       // the muzzle flash
  const FLIGHT = 0.9       // the ball's flight
  const BOOM = 0.55        // the burst where it lands

  useFrame((s) => {
    const t = s.clock.elapsedTime
    const cycle = t % INTERVAL
    const redTurn = cycle < INTERVAL / 2
    const local = redTurn ? cycle : cycle - INTERVAL / 2
    // The second pair of guns keeps its own clock, answering in between the first pair's
    // shots so that the field is never quiet and the two duels never land together.
    const cycle2 = (t - SECOND_OFFSET + INTERVAL) % INTERVAL
    const redTurn2 = cycle2 >= INTERVAL / 2
    const local2 = redTurn2 ? cycle2 - INTERVAL / 2 : cycle2

    /** One exchange of fire: the flash, the recoil, the ball, and where it lands. */
    const duel = (
      localT: number,
      redT: boolean,
      refs: {
        redFlash: RefObject<THREE.Group | null>
        blueFlash: RefObject<THREE.Group | null>
        redGun: RefObject<THREE.Group | null>
        blueGun: RefObject<THREE.Group | null>
        ball: RefObject<THREE.Mesh | null>
        boom: RefObject<THREE.Group | null>
        boomLight: RefObject<THREE.PointLight | null>
      },
      redMuzzle: { x: number; y: number; z: number },
      blueMuzzle: { x: number; y: number; z: number },
      redHit: { x: number; y: number; z: number },
      blueHit: { x: number; y: number; z: number },
    ) => {
      const muzzle = redT ? redMuzzle : blueMuzzle
      const hit = redT ? redHit : blueHit

      if (refs.redFlash.current) refs.redFlash.current.visible = redT && localT < FLASH
      if (refs.blueFlash.current) refs.blueFlash.current.visible = !redT && localT < FLASH
      // The gun kicks back a little as it fires.
      const kick = redT ? refs.redGun.current : refs.blueGun.current
      if (kick) kick.position.z = (redT ? -0.35 : 0.35) * Math.max(0, 1 - localT / FLASH)

      if (refs.ball.current) {
        const flying = localT >= FLASH && localT < FLASH + FLIGHT
        refs.ball.current.visible = flying
        if (flying) {
          const k = (localT - FLASH) / FLIGHT
          const bx = muzzle.x + (hit.x - muzzle.x) * k
          const bz = muzzle.z + (hit.z - muzzle.z) * k
          const by = muzzle.y + (hit.y - muzzle.y) * k + Math.sin(k * Math.PI) * 2.2
          refs.ball.current.position.set(bx, by, bz)
          refs.ball.current.rotation.x += 0.25
        }
      }
      if (refs.boom.current) {
        const bursting = localT >= FLASH + FLIGHT && localT < FLASH + FLIGHT + BOOM
        refs.boom.current.visible = bursting
        refs.boom.current.position.set(hit.x, hit.y, hit.z)
        if (bursting) {
          const k = (localT - FLASH - FLIGHT) / BOOM
          refs.boom.current.scale.setScalar(0.35 + k * 1.7)
          refs.boom.current.children.forEach((c, i) => {
            const m = c as THREE.Mesh
            const mat = m.material as THREE.MeshBasicMaterial
            mat.opacity = 0.95 * 0.25 * 0.4 * (1 - k)
            m.position.set(
              Math.cos((i / 8) * Math.PI * 2) * (0.8 + k * 2.2),
              0.3 + Math.sin((i / 8) * Math.PI * 2) * (0.7 + k * 1.5),
              Math.sin((i / 8) * Math.PI * 2) * (0.8 + k * 2.2),
            )
          })
        }
      }
      if (refs.boomLight.current) {
        refs.boomLight.current.position.set(hit.x, hit.y + 1, hit.z)
        refs.boomLight.current.intensity = localT >= FLASH + FLIGHT && localT < FLASH + FLIGHT + BOOM
          ? 26 * 0.25 * 0.4 * (1 - (localT - FLASH - FLIGHT) / BOOM)
          : 0
      }
    }

    duel(local, redTurn, { redFlash, blueFlash, redGun, blueGun, ball, boom, boomLight },
      RED_MUZZLE, BLUE_MUZZLE, RED_HIT, BLUE_HIT)
    duel(local2, redTurn2, { redFlash: redFlash2, blueFlash: blueFlash2, redGun: redGun2, blueGun: blueGun2, ball: ball2, boom: boom2, boomLight: boomLight2 },
      RED2_MUZZLE, BLUE2_MUZZLE, RED2_HIT, BLUE2_HIT)

    // The side that fires steps forward for the shot.
    if (redLine.current) redLine.current.position.z = RED_Z + (redTurn ? 0.5 : 0) * Math.max(0, 1 - local / 1.2)
    if (blueLine.current) blueLine.current.position.z = BLUE_Z - (!redTurn ? 0.5 : 0) * Math.max(0, 1 - local / 1.2)
  })

  // One rank of soldiers: a coat, a head, a hat and a musket.
  const rank = (coat: string, facing: number) =>
    [-7.8, -4.6, -1.4, 1.4, 4.6, 7.8].map((sx, i) => (
      <group key={i} position={[sx, 0, -facing * 1.7]} rotation={[0, facing > 0 ? 0 : Math.PI, 0]}>
        <mesh position={[0, 1.55, 0]} castShadow><boxGeometry args={[0.9, 1.5, 0.6]} /><meshStandardMaterial color={coat} roughness={0.9} /></mesh>
        <mesh position={[0, 2.55, 0]} castShadow><sphereGeometry args={[0.28, 8, 6]} /><meshStandardMaterial color="#d9b48a" roughness={0.9} /></mesh>
        <mesh position={[0, 2.85, 0]} castShadow><cylinderGeometry args={[0.34, 0.38, 0.28, 8]} /><meshStandardMaterial color="#2b2825" roughness={0.9} /></mesh>
        <mesh position={[0, 3.0, 0]} castShadow><boxGeometry args={[0.12, 0.3, 0.7]} /><meshStandardMaterial color="#2b2825" roughness={0.9} /></mesh>
        <mesh position={[0.45, 1.4, 0.42]} rotation={[0.25, 0, 0.2]} castShadow><cylinderGeometry args={[0.08, 0.08, 2.4, 5]} /><meshStandardMaterial color="#3a2a1c" roughness={0.9} /></mesh>
      </group>
    ))

  // A field gun: a barrel on a low carriage.
  const fieldGun = (dir: number) => (
    <>
      <mesh position={[0, 0.5, 0]} castShadow><boxGeometry args={[2.2, 0.5, 1.8]} /><meshStandardMaterial color="#4a3422" roughness={0.95} /></mesh>
      <mesh position={[0, 0.22, dir * 0.9]} castShadow><boxGeometry args={[2.0, 0.3, 0.4]} /><meshStandardMaterial color="#3a2a1c" roughness={0.95} /></mesh>
      <group position={[0, 1.05, 0]} rotation={[dir * (Math.PI / 2), 0, 0]}>
        <mesh castShadow><cylinderGeometry args={[0.28, 0.36, 2.6, 10]} /><meshStandardMaterial color="#2b2825" roughness={0.6} metalness={0.4} /></mesh>
      </group>
    </>
  )

  // The muzzle flash: a cone of fire and a puff of smoke. It sits at the muzzle, which is
  // the end the barrel points to, so a gun firing north puts its fire out of its north
  // end rather than out of its breech.
  const flash = (ref: RefObject<THREE.Group | null>, dir: number) => (
    <group ref={ref} position={[0, 1.05, dir * 1.4]} rotation={[dir * (Math.PI / 2), 0, 0]} visible={false}>
      <mesh position={[0, 0.7, 0]}><coneGeometry args={[0.55, 1.4, 8]} /><meshBasicMaterial color="#ffc247" transparent opacity={0.85} depthWrite={false} /></mesh>
      <mesh><sphereGeometry args={[0.5, 8, 6]} /><meshBasicMaterial color="#ff9a2e" transparent opacity={0.6} depthWrite={false} /></mesh>
    </group>
  )

  const onClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    openFrenchInvolvement()
  }
  const onOver = () => { document.body.style.cursor = 'pointer' }
  const onOut = () => { document.body.style.cursor = '' }

  return (
    <group
      onClick={onClick}
      onPointerOver={onOver}
      onPointerOut={onOut}
    >
      {/* The redcoats, to the north, with their field gun facing south. */}
      <group ref={redLine} position={[x, redGround, RED_Z]}>
        {rank('#9a2f2a', 1)}
        <group ref={redGun}>
          {fieldGun(1)}
          {flash(redFlash, 1)}
        </group>
        {/* A second gun at the end of the line, answering in its own time. The inner
            group is the one that recoils, so the gun keeps its place on the line. */}
        <group position={[-9.6, 0, 0]} rotation={[0, CROSS_ANGLE, 0]}>
          <group ref={redGun2}>
            {fieldGun(1)}
            {flash(redFlash2, 1)}
          </group>
        </group>
      </group>

      {/* The bluecoats, to the south, with their field gun facing north. */}
      <group ref={blueLine} position={[x, blueGround, BLUE_Z]}>
        {rank('#2c4a7c', -1)}
        <group ref={blueGun}>
          {fieldGun(-1)}
          {flash(blueFlash, -1)}
        </group>
        {/* And the other side has a second gun at its end, too. */}
        <group position={[9.6, 0, 0]} rotation={[0, CROSS_ANGLE, 0]}>
          <group ref={blueGun2}>
            {fieldGun(-1)}
            {flash(blueFlash2, -1)}
          </group>
        </group>
      </group>

      {/* Two small flags at the ends of the blue line: the French colours on the right,
          the Grand Union on the left. */}
      <WavingFlag
        kind="fr"
        x={x + 13.5}
        y={heightAtXZ(x + 13.5, BLUE_Z - 1)}
        z={BLUE_Z - 1}
        scale={0.62}
        poleScale={0.55}
        extra={4}
        phase={0.4}
      />
      <WavingFlag
        kind="grandunion"
        x={x - 13.5}
        y={heightAtXZ(x - 13.5, BLUE_Z - 1)}
        z={BLUE_Z - 1}
        scale={0.62}
        poleScale={0.55}
        extra={4}
        phase={2.2}
      />

      {/* The wagons, broken and abandoned in the middle of the fight. */}
      <BrokenWagon x={x - 6.5} z={z + 1.5} yaw={0.6} />
      <BrokenWagon x={x + 5.5} z={z - 2.5} yaw={-1.1} />

      {/* The rest of the wreckage between the lines: a drum split open, a barrel rolled
          off its cradle, crates spilled out of a pack horse's load, a wheel off a gun
          carriage and a musket dropped where it fell. */}
      <group position={[x - 2.4, heightAtXZ(x - 2.4, z + 1.2), z + 1.2]} rotation={[0, 0.7, 1.5]}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <cylinderGeometry args={[0.46, 0.46, 0.72, 10]} />
          <meshStandardMaterial color="#7a4a22" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.42, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.47, 0.05, 6, 12]} />
          <meshStandardMaterial color="#c8a24a" metalness={0.5} roughness={0.5} />
        </mesh>
      </group>
      <group position={[x + 3.4, heightAtXZ(x + 3.4, z - 1.6), z - 1.6]} rotation={[0, -0.4, Math.PI / 2]}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 1.0, 10]} />
          <meshStandardMaterial color="#6b3f22" roughness={0.95} />
        </mesh>
        <mesh position={[0.35, 0.5, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.43, 0.05, 6, 12]} />
          <meshStandardMaterial color="#8a6a3a" metalness={0.4} roughness={0.6} />
        </mesh>
      </group>
      <group position={[x - 6.2, heightAtXZ(x - 6.2, z - 1.4), z - 1.4]} rotation={[0, 0.5, 0]}>
        <mesh position={[0, 0.42, 0]} rotation={[0.3, 0, 0.2]} castShadow>
          <boxGeometry args={[0.9, 0.8, 0.9]} />
          <meshStandardMaterial color="#6a4a28" roughness={0.95} />
        </mesh>
        <mesh position={[1.0, 0.3, 0.4]} rotation={[-0.4, 0.8, 0.1]} castShadow>
          <boxGeometry args={[0.7, 0.6, 0.7]} />
          <meshStandardMaterial color="#7d5a33" roughness={0.95} />
        </mesh>
        <mesh position={[0.5, 0.12, -0.8]} rotation={[1.2, 0.4, 0]}>
          <boxGeometry args={[0.6, 0.12, 0.6]} />
          <meshStandardMaterial color="#8a6a3a" roughness={0.9} />
        </mesh>
      </group>
      <group position={[x + 6.4, heightAtXZ(x + 6.4, z + 2.0), z + 2.0]} rotation={[0, -0.9, 0]}>
        <mesh position={[0, 0.4, 0]} rotation={[0.2, 0, 0.35]} castShadow>
          <boxGeometry args={[0.85, 0.75, 0.85]} />
          <meshStandardMaterial color="#5f4224" roughness={0.95} />
        </mesh>
        <mesh position={[-0.9, 0.25, 0.5]} rotation={[0.9, 0.2, 0]} castShadow>
          <boxGeometry args={[0.7, 0.6, 0.7]} />
          <meshStandardMaterial color="#77552e" roughness={0.95} />
        </mesh>
      </group>
      {/* A wheel off a gun carriage, and the axle it came off. */}
      <group position={[x + 1.2, heightAtXZ(x + 1.2, z + 3.4), z + 3.4]} rotation={[0.2, 0.4, 1.2]}>
        <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[0.62, 0.09, 6, 14]} />
          <meshStandardMaterial color="#3a2a1c" roughness={0.95} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[0, Math.PI / 2, (i * Math.PI) / 4]} castShadow>
            <boxGeometry args={[0.06, 1.1, 0.06]} />
            <meshStandardMaterial color="#4a3524" roughness={0.95} />
          </mesh>
        ))}
      </group>
      {/* A musket dropped where it fell. */}
      <group position={[x - 4.2, heightAtXZ(x - 4.2, z + 2.8), z + 2.8]} rotation={[0, 1.1, 0]}>
        <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 2.3, 5]} />
          <meshStandardMaterial color="#3a2a1c" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.16, -0.95]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <boxGeometry args={[0.1, 0.7, 0.16]} />
          <meshStandardMaterial color="#5a3a22" roughness={0.95} />
        </mesh>
      </group>
      {/* A broken flag staff, its finial lying beside it. */}
      <group position={[x + 8.2, heightAtXZ(x + 8.2, z - 3.2), z - 3.2]} rotation={[0, -0.3, 0]}>
        <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0.06]} castShadow>
          <cylinderGeometry args={[0.08, 0.1, 2.6, 6]} />
          <meshStandardMaterial color="#4a3422" roughness={0.95} />
        </mesh>
        <mesh position={[1.1, 0.12, 0.5]} castShadow>
          <sphereGeometry args={[0.16, 8, 6]} />
          <meshStandardMaterial color="#c8a24a" metalness={0.5} roughness={0.5} />
        </mesh>
      </group>

      {/* More litter between the lines: a pike, a plank, a hoop off a barrel, a dropped
          hat, a canteen, a coil of rope, a spent sword and a few loose boards. */}
      <group position={[x - 7.6, heightAtXZ(x - 7.6, z - 3.6), z - 3.6]} rotation={[0, 0.9, 0]}>
        <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.07, 3.1, 5]} />
          <meshStandardMaterial color="#5a4028" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.12, -1.5]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.14, 0.5, 5]} />
          <meshStandardMaterial color="#b9bcc0" metalness={0.6} roughness={0.45} />
        </mesh>
      </group>
      <group position={[x + 5.2, heightAtXZ(x + 5.2, z + 3.8), z + 3.8]} rotation={[0, -0.6, 0]}>
        <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0.05]} castShadow>
          <boxGeometry args={[0.26, 2.4, 0.1]} />
          <meshStandardMaterial color="#6a4a28" roughness={0.95} />
        </mesh>
      </group>
      <group position={[x - 4.8, heightAtXZ(x - 4.8, z - 2.2), z - 2.2]} rotation={[0, 0.4, 0]}>
        <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.44, 0.05, 5, 12]} />
          <meshStandardMaterial color="#8a6a3a" metalness={0.4} roughness={0.6} />
        </mesh>
      </group>
      <group position={[x + 2.6, heightAtXZ(x + 2.6, z - 4.4), z - 4.4]}>
        <mesh position={[0, 0.16, 0]} rotation={[0.2, 0, 0.5]} castShadow>
          <cylinderGeometry args={[0.34, 0.38, 0.26, 10]} />
          <meshStandardMaterial color="#2b2825" roughness={0.9} />
        </mesh>
        <mesh position={[0.18, 0.14, 0.2]} rotation={[1.3, 0, 0]} castShadow>
          <boxGeometry args={[0.3, 0.06, 0.16]} />
          <meshStandardMaterial color="#2b2825" roughness={0.9} />
        </mesh>
      </group>
      <group position={[x - 1.4, heightAtXZ(x - 1.4, z - 3.6), z - 3.6]} rotation={[0, 1.2, 0]}>
        <mesh position={[0, 0.3, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.5, 8]} />
          <meshStandardMaterial color="#7a5a34" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 0.14, 6]} />
          <meshStandardMaterial color="#8a6a3a" metalness={0.4} roughness={0.6} />
        </mesh>
      </group>
      <group position={[x + 4.2, heightAtXZ(x + 4.2, z + 1.1), z + 1.1]}>
        <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.34, 0.07, 6, 14]} />
          <meshStandardMaterial color="#9a8258" roughness={0.95} />
        </mesh>
      </group>
      <group position={[x - 8.8, heightAtXZ(x - 8.8, z + 3.4), z + 3.4]} rotation={[0, 0.2, 0]}>
        <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0.1]} castShadow>
          <boxGeometry args={[0.1, 1.5, 0.16]} />
          <meshStandardMaterial color="#b9bcc0" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.08, 0.5]} rotation={[Math.PI / 2, 0, 0.1]} castShadow>
          <boxGeometry args={[0.12, 0.34, 0.08]} />
          <meshStandardMaterial color="#3a2a1c" roughness={0.95} />
        </mesh>
      </group>
      <group position={[x + 7.4, heightAtXZ(x + 7.4, z - 1.2), z - 1.2]} rotation={[0, -1.1, 0]}>
        <mesh position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, -0.08]} castShadow>
          <boxGeometry args={[0.22, 1.9, 0.08]} />
          <meshStandardMaterial color="#6a4a28" roughness={0.95} />
        </mesh>
      </group>
      <group position={[x - 0.6, heightAtXZ(x - 0.6, z + 4.2), z + 4.2]} rotation={[0, 0.7, 0]}>
        <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0.3]} castShadow>
          <boxGeometry args={[0.18, 1.3, 0.06]} />
          <meshStandardMaterial color="#7d5a33" roughness={0.95} />
        </mesh>
      </group>
      <group position={[x + 9.0, heightAtXZ(x + 9.0, z + 2.6), z + 2.6]} rotation={[0, -0.4, 0]}>
        <mesh position={[0, 0.32, 0]} rotation={[0.3, 0.4, 0.2]} castShadow>
          <boxGeometry args={[0.7, 0.12, 0.5]} />
          <meshStandardMaterial color="#7a3a30" roughness={0.95} />
        </mesh>
        <mesh position={[0.5, 0.08, 0.3]} rotation={[0, 0.9, 0]} castShadow>
          <boxGeometry args={[0.5, 0.1, 0.4]} />
          <meshStandardMaterial color="#6a3028" roughness={0.95} />
        </mesh>
      </group>
      <group position={[x - 5.4, heightAtXZ(x - 5.4, z + 4.4), z + 4.4]}>
        <mesh position={[0, 0.22, 0]} rotation={[0.4, 0.3, 0.1]} castShadow>
          <boxGeometry args={[0.5, 0.44, 0.5]} />
          <meshStandardMaterial color="#5f4224" roughness={0.95} />
        </mesh>
      </group>

      {/* Officers on horseback behind each line. */}
      <MountedMan x={x - 10.5} z={RED_Z - 4.5} coat="#9a2f2a" yaw={0.25} />
      <MountedMan x={x + 10.5} z={RED_Z - 5.5} coat="#9a2f2a" yaw={-0.4} />
      <MountedMan x={x - 10.5} z={BLUE_Z + 4.5} coat="#2c4a7c" yaw={Math.PI - 0.25} />
      {/* The eastern blue officer stands well clear of the word MAINE, which is written
          just to the west of him. */}
      <MountedMan x={x + 13.2} z={BLUE_Z + 5.5} coat="#2c4a7c" yaw={Math.PI + 0.4} />

      {/* The ball in flight. */}
      <mesh ref={ball} visible={false}>
        <sphereGeometry args={[0.28, 8, 6]} />
        <meshStandardMaterial color="#1d1a17" roughness={0.7} />
      </mesh>

      {/* The faint burst where the shot lands. */}
      <group ref={boom} visible={false}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.55, 6, 5]} />
            <meshBasicMaterial color="#d8cdb4" transparent opacity={0.1} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <pointLight ref={boomLight} color="#ffb066" intensity={0} distance={22} decay={2} />

      {/* The second pair's ball in flight, and the burst where it lands. */}
      <mesh ref={ball2} visible={false}>
        <sphereGeometry args={[0.28, 8, 6]} />
        <meshStandardMaterial color="#1d1a17" roughness={0.7} />
      </mesh>
      <group ref={boom2} visible={false}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.55, 6, 5]} />
            <meshBasicMaterial color="#d8cdb4" transparent opacity={0.1} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <pointLight ref={boomLight2} color="#ffb066" intensity={0} distance={22} decay={2} />
    </group>
  )
}

function PirateAttack({ u, v }: { u: number; v: number }) {
  const openPrivateer = useUiStore((s) => s.openPrivateer)
  const [x, z] = toWorld(u, v)
  const roger = useMemo(() => jollyRogerTexture(), [])
  // The two ships sit on the water, the pirate to the north-west of her quarry.
  const PIRATE = { dx: -5.0, dz: -4.6 }
  const RUM = { dx: 5.4, dz: 6.2 }
  const px = x + PIRATE.dx, pz = z + PIRATE.dz
  const rx = x + RUM.dx, rz = z + RUM.dz
  // The pirate lies broadside, her starboard side facing the rum ship.
  const yaw = Math.atan2(rx - px, rz - pz)
  const rumYaw = yaw + 1.25
  // Where the shot starts and where it lands, in world units.
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const MUZZLE = { x: px + sin * 3.4, y: WATER_Y + 2.6, z: pz + cos * 3.4 }
  const rcos = Math.cos(rumYaw), rsin = Math.sin(rumYaw)
  const HIT = { x: rx - rsin * 0.5, y: WATER_Y + 3.4, z: rz + rcos * 0.5 }

  const ball = useRef<THREE.Mesh>(null)
  const flash = useRef<THREE.Group>(null)
  const boom = useRef<THREE.Group>(null)
  const boomLight = useRef<THREE.PointLight>(null)
  const flames = useRef<THREE.Group>(null)

  const INTERVAL = 5.4   // seconds between shots
  const FLASH = 0.24      // the muzzle flash
  const FLIGHT = 0.85     // the ball's flight
  const BOOM = 0.6        // the burst on the rum ship

  useFrame((s) => {
    const t = s.clock.elapsedTime
    const cycle = t % INTERVAL
    const firing = cycle < FLASH
    const flying = cycle >= FLASH && cycle < FLASH + FLIGHT
    const bursting = cycle >= FLASH + FLIGHT && cycle < FLASH + FLIGHT + BOOM

    if (flash.current) {
      flash.current.visible = firing
      const k = firing ? 1 - cycle / FLASH : 0
      flash.current.scale.setScalar(0.6 + k * 0.7)
    }
    if (ball.current) {
      ball.current.visible = flying
      if (flying) {
        const k = (cycle - FLASH) / FLIGHT
        const bx = MUZZLE.x + (HIT.x - MUZZLE.x) * k
        const bz = MUZZLE.z + (HIT.z - MUZZLE.z) * k
        // A little rise and fall on the way over.
        const by = MUZZLE.y + (HIT.y - MUZZLE.y) * k + Math.sin(k * Math.PI) * 2.6
        ball.current.position.set(bx, by, bz)
        ball.current.rotation.x += 0.25
      }
    }
    if (boom.current) {
      boom.current.visible = bursting
      if (bursting) {
        const k = (cycle - FLASH - FLIGHT) / BOOM
        boom.current.scale.setScalar(0.5 + k * 2.6)
        boom.current.children.forEach((c, i) => {
          const m = c as THREE.Mesh
          const mat = m.material as THREE.MeshBasicMaterial
          mat.opacity = 0.95 * 0.25 * 0.4 * (1 - k)
          m.position.set(
            Math.cos((i / 8) * Math.PI * 2) * (1.2 + k * 3.4),
            0.4 + Math.sin((i / 8) * Math.PI * 2) * (1.0 + k * 2.2),
            Math.sin((i / 8) * Math.PI * 2) * (1.2 + k * 3.4),
          )
        })
      }
    }
    if (boomLight.current) {
      boomLight.current.intensity = bursting ? 26 * 0.25 * 0.4 * (1 - (cycle - FLASH - FLIGHT) / BOOM) : 0
    }
    if (flames.current) {
      flames.current.children.forEach((c, i) => {
        const k = 0.78 + 0.22 * Math.sin(t * 9 + i * 2.1) + 0.1 * Math.sin(t * 19 + i * 1.7)
        c.scale.set(0.9 + 0.15 * Math.sin(t * 7 + i), k, 0.9 + 0.15 * Math.cos(t * 8 + i))
      })
    }
  })

  return (
    <group>
      {/* The pirate ship, in black, with her skull and crossbones. */}
      <group
        position={[px, WATER_Y + 0.2, pz]}
        rotation={[0, yaw, 0]}
        onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openPrivateer() }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[11, 2.2, 3.4]} /><meshStandardMaterial color="#241a12" roughness={0.9} /></mesh>
        <mesh position={[0, 2.2, 0]} castShadow><boxGeometry args={[9.5, 0.5, 3.0]} /><meshStandardMaterial color="#3d2c1e" roughness={0.9} /></mesh>
        <mesh position={[5.4, 1.6, 0]} castShadow><boxGeometry args={[2.4, 2.4, 2.0]} /><meshStandardMaterial color="#241a12" roughness={0.9} /></mesh>
        <mesh position={[-4.2, 3.4, 0]} castShadow><cylinderGeometry args={[0.26, 0.34, 8.5, 8]} /><meshStandardMaterial color="#241a12" roughness={0.95} /></mesh>
        <mesh position={[1.6, 3.6, 0]} castShadow><cylinderGeometry args={[0.22, 0.3, 9.5, 8]} /><meshStandardMaterial color="#241a12" roughness={0.95} /></mesh>
        <mesh position={[-4.2, 5.4, 0]} castShadow><boxGeometry args={[6.4, 4.2, 0.25]} /><meshStandardMaterial color="#17120e" roughness={0.95} /></mesh>
        {/* The main sail, with the skull and crossbones on it. */}
        <mesh position={[1.6, 5.6, 0.02]}>
          <planeGeometry args={[6.6, 4.3]} />
          <meshBasicMaterial map={roger} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[-4.2, 8.0, 0]} castShadow><cylinderGeometry args={[0.08, 0.08, 2.4, 6]} /><meshStandardMaterial color="#241a12" roughness={0.9} /></mesh>
        <mesh position={[1.6, 8.4, 0]} castShadow><cylinderGeometry args={[0.08, 0.08, 2.4, 6]} /><meshStandardMaterial color="#241a12" roughness={0.9} /></mesh>
        {/* The cannon on her starboard side, run out and pointing at the rum ship. */}
        <group position={[0.4, 1.5, 2.0]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow><cylinderGeometry args={[0.34, 0.44, 2.6, 10]} /><meshStandardMaterial color="#2b2825" roughness={0.6} metalness={0.45} /></mesh>
          <mesh position={[0, -1.5, 0]} castShadow><boxGeometry args={[1.0, 1.0, 0.9]} /><meshStandardMaterial color="#4a3422" roughness={0.95} /></mesh>
        </group>
        {/* The muzzle flash, shown only while the gun fires. */}
        <group ref={flash} position={[0.4, 1.5, 3.4]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <mesh position={[0, 0.9, 0]}><coneGeometry args={[0.8, 2.0, 8]} /><meshBasicMaterial color="#ffc247" transparent opacity={0.9} depthWrite={false} /></mesh>
          <mesh><sphereGeometry args={[0.75, 8, 6]} /><meshBasicMaterial color="#ff9a2e" transparent opacity={0.75} depthWrite={false} /></mesh>
        </group>
      </group>

      {/* The rum ship, burning, taking the shots. */}
      <group
        position={[rx, WATER_Y + 0.2, rz]}
        rotation={[0, rumYaw, 0]}
        onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openPrivateer() }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[11, 2.2, 3.4]} /><meshStandardMaterial color="#6b4a2c" roughness={0.9} /></mesh>
        <mesh position={[0, 2.2, 0]} castShadow><boxGeometry args={[9.5, 0.5, 3.0]} /><meshStandardMaterial color="#9a2f2a" roughness={0.9} /></mesh>
        <mesh position={[5.4, 1.6, 0]} castShadow><boxGeometry args={[2.4, 2.4, 2.0]} /><meshStandardMaterial color="#8a5a3c" roughness={0.9} /></mesh>
        <mesh position={[-4.2, 3.4, 0]} castShadow><cylinderGeometry args={[0.26, 0.34, 8.5, 8]} /><meshStandardMaterial color="#3a2a22" roughness={0.95} /></mesh>
        <mesh position={[1.6, 3.6, 0]} castShadow><cylinderGeometry args={[0.22, 0.3, 9.5, 8]} /><meshStandardMaterial color="#3a2a22" roughness={0.95} /></mesh>
        <mesh position={[-4.2, 5.4, 0]} castShadow><boxGeometry args={[6.4, 4.2, 0.25]} /><meshStandardMaterial color="#e8dcc0" roughness={0.95} /></mesh>
        <mesh position={[1.6, 5.6, 0]} castShadow><boxGeometry args={[7.0, 4.6, 0.25]} /><meshStandardMaterial color="#e8dcc0" roughness={0.95} /></mesh>
        {/* The fire on her deck, and the smoke above it. */}
        <group ref={flames}>
          <mesh position={[-1.1, 3.2, 0]}><coneGeometry args={[1.0, 3.0, 7]} /><meshStandardMaterial color="#ff9a2e" emissive="#ff7a12" emissiveIntensity={1.8} transparent opacity={0.85} depthWrite={false} /></mesh>
          <mesh position={[1.0, 2.8, 0.3]}><coneGeometry args={[0.75, 2.4, 7]} /><meshStandardMaterial color="#ffc247" emissive="#ffa32e" emissiveIntensity={2.1} transparent opacity={0.85} depthWrite={false} /></mesh>
          <mesh position={[2.6, 2.4, -0.4]}><coneGeometry args={[0.55, 1.8, 7]} /><meshStandardMaterial color="#ffcf6a" emissive="#ff9a2e" emissiveIntensity={1.9} transparent opacity={0.8} depthWrite={false} /></mesh>
        </group>
        <pointLight position={[0, 4.2, 0]} color="#ff9a3c" distance={30} intensity={11} />
        <group scale={0.6}><Smoke x={-0.3} y={3.8} z={0} /></group>
      </group>

      {/* The shot, and the burst it makes. */}
      <mesh ref={ball} visible={false}>
        <sphereGeometry args={[0.42, 8, 6]} />
        <meshStandardMaterial color="#1d1a17" roughness={0.9} />
      </mesh>
      <group ref={boom} position={[HIT.x, HIT.y, HIT.z]} visible={false}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.85, 7, 6]} />
            <meshBasicMaterial color={i % 2 ? '#ffc247' : '#ff7a12'} transparent opacity={0.9} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <pointLight ref={boomLight} position={[HIT.x, HIT.y, HIT.z]} color="#ffb04c" distance={26} intensity={0} />
    </group>
  )
}

/** A small blue fishing boat lying at anchor off Rhode Island: stationary. */
function BlueBoat({ u, v, yaw = 1.35, onClick }: { u: number; v: number; yaw?: number; onClick?: () => void }) {
  return <HarbourBoat u={u} v={v} hull="#2f5f8f" yaw={yaw} onClick={onClick} />
}

/**
 * A small ship working the Gulf: a two-masted trader riding on the swell. She rolls
 * and lifts as the water moves under her, but she stays on her course.
 */
function GulfShip({
  u, v, hull = '#6b4a2c', stripe = '#c9b183', yaw = 0.6, phase = 0,
}: { u: number; v: number; hull?: string; stripe?: string; yaw?: number; phase?: number }) {
  const [x, z] = toWorld(u, v)
  const body = useRef<THREE.Group>(null)
  useFrame((s) => {
    const t = s.clock.elapsedTime
    const g = body.current
    if (!g) return
    g.position.y = WATER_Y + 0.5 + Math.sin(t * 0.7 + phase) * 0.26
    g.rotation.z = Math.sin(t * 0.55 + phase) * 0.035
    g.rotation.x = Math.sin(t * 0.44 + phase * 1.7) * 0.022
  })
  return (
    <group ref={body} position={[x, WATER_Y + 0.5, z]}>
      <group rotation={[0, yaw, 0]}>
        <mesh position={[0, 0.8, 0]} castShadow><boxGeometry args={[8.5, 1.9, 2.9]} /><meshStandardMaterial color={hull} roughness={0.85} /></mesh>
        <mesh position={[0, 1.9, 0]} castShadow><boxGeometry args={[7.2, 0.4, 2.5]} /><meshStandardMaterial color={stripe} roughness={0.9} /></mesh>
        <mesh position={[3.2, 1.4, 0]} castShadow><boxGeometry args={[1.9, 1.9, 1.7]} /><meshStandardMaterial color="#d9d2c0" roughness={0.9} /></mesh>
        <mesh position={[-2.6, 3.0, 0]} castShadow><cylinderGeometry args={[0.2, 0.26, 6.2, 8]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
        <mesh position={[0.6, 3.4, 0]} castShadow><cylinderGeometry args={[0.18, 0.24, 7.0, 8]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
        <mesh position={[-2.6, 4.6, 0]} castShadow><boxGeometry args={[4.6, 3.2, 0.22]} /><meshStandardMaterial color="#efe4c8" roughness={0.95} /></mesh>
        <mesh position={[0.6, 5.2, 0]} castShadow><boxGeometry args={[5.0, 3.4, 0.22]} /><meshStandardMaterial color="#efe4c8" roughness={0.95} /></mesh>
        <mesh position={[-2.6, 6.6, 0]} castShadow><cylinderGeometry args={[0.07, 0.07, 1.8, 6]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
        <mesh position={[0.6, 7.3, 0]} castShadow><cylinderGeometry args={[0.07, 0.07, 1.8, 6]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
      </group>
    </group>
  )
}

/**
 * A small boat at anchor off a dock. It sits still: the tide is out and the boat is moored.
 */
function HarbourBoat({ u, v, hull, yaw, onClick }: { u: number; v: number; hull: string; yaw: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  return (
    <group
      position={[x, WATER_Y + 0.2, z]}
      rotation={[0, yaw, 0]}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <mesh position={[0, 0.8, 0]} castShadow><boxGeometry args={[8.5, 1.9, 2.9]} /><meshStandardMaterial color={hull} roughness={0.85} /></mesh>
      <mesh position={[0, 1.9, 0]} castShadow><boxGeometry args={[7.2, 0.4, 2.5]} /><meshStandardMaterial color="#7a4a2c" roughness={0.9} /></mesh>
      <mesh position={[3.2, 1.4, 0]} castShadow><boxGeometry args={[1.9, 1.9, 1.7]} /><meshStandardMaterial color="#d9d2c0" roughness={0.9} /></mesh>
      <mesh position={[-2.6, 3.0, 0]} castShadow><cylinderGeometry args={[0.2, 0.26, 6.2, 8]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
      <mesh position={[0.6, 3.4, 0]} castShadow><cylinderGeometry args={[0.18, 0.24, 7.0, 8]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
      <mesh position={[-2.6, 4.6, 0]} castShadow><boxGeometry args={[4.6, 3.2, 0.22]} /><meshStandardMaterial color="#efe4c8" roughness={0.95} /></mesh>
      <mesh position={[0.6, 5.2, 0]} castShadow><boxGeometry args={[5.0, 3.4, 0.22]} /><meshStandardMaterial color="#efe4c8" roughness={0.95} /></mesh>
      <mesh position={[-2.6, 6.6, 0]} castShadow><cylinderGeometry args={[0.07, 0.07, 1.8, 6]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
      <mesh position={[0.6, 7.3, 0]} castShadow><cylinderGeometry args={[0.07, 0.07, 1.8, 6]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
    </group>
  )
}

/**
 * A shipwrecked boat, half sunk and canted over, still burning: flames on the wreck and a
 * thin column of light smoke. It sits still; nothing about it moves but the fire.
 */
function Shipwreck({ u, v, scale = 1 }: { u: number; v: number; scale?: number }) {
  const openShipwreck = useUiStore((s) => s.openShipwreck)
  const [x, z] = toWorld(u, v)
  const flames = useRef<THREE.Group>(null)
  const glow = useRef<THREE.PointLight>(null)
  useFrame((s) => {
    const t = s.clock.elapsedTime
    if (flames.current) {
      flames.current.children.forEach((c, i) => {
        const k = 0.78 + 0.22 * Math.sin(t * 9 + i * 2.1) + 0.1 * Math.sin(t * 19 + i * 1.7)
        c.scale.set(0.9 + 0.15 * Math.sin(t * 7 + i), k, 0.9 + 0.15 * Math.cos(t * 8 + i))
      })
    }
    if (glow.current) glow.current.intensity = 8 + 2.5 * Math.sin(t * 11) + 1.5 * Math.sin(t * 23)
  })
  return (
    <group
      position={[x, WATER_Y + 0.15, z]}
      rotation={[0.14, 0.95, 0.34]}
      scale={scale}
      onClick={(e: { stopPropagation: () => void }) => {
        e.stopPropagation()
        openShipwreck()
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {/* the burnt hull, tipped over */}
      <mesh position={[0, 0.8, 0]} castShadow>
        <boxGeometry args={[7.6, 1.7, 2.9]} />
        <meshStandardMaterial color="#4a3320" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.7, 0]} castShadow><boxGeometry args={[6.3, 0.4, 2.4]} /><meshStandardMaterial color="#2f5f8f" roughness={0.9} /></mesh>
      {/* a snapped mast lying across the deck */}
      <mesh position={[-0.4, 2.5, 0.3]} rotation={[0, 0.5, 1.25]} castShadow><cylinderGeometry args={[0.17, 0.21, 6.4, 8]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
      {/* a torn sail hanging off the wreck */}
      <mesh position={[-1.5, 3.2, -0.1]} rotation={[0, 0.4, 0.22]}><boxGeometry args={[2.6, 2.3, 0.14]} /><meshStandardMaterial color="#b8ae97" roughness={0.95} /></mesh>
      {/* the fire on the wreck */}
      <group ref={flames}>
        <mesh position={[-1.1, 2.5, 0]}><coneGeometry args={[0.85, 2.6, 7]} /><meshStandardMaterial color="#ff9a2e" emissive="#ff7a12" emissiveIntensity={1.7} transparent opacity={0.85} depthWrite={false} /></mesh>
        <mesh position={[0.7, 2.1, 0.35]}><coneGeometry args={[0.6, 2.0, 7]} /><meshStandardMaterial color="#ffc247" emissive="#ffa32e" emissiveIntensity={2.0} transparent opacity={0.85} depthWrite={false} /></mesh>
      </group>
      <pointLight ref={glow} position={[0, 3.2, 0]} color="#ff9a3c" distance={26} intensity={9} />
      {/* light smoke drifting up from the wreck */}
      <group scale={0.6}><Smoke x={-0.3} y={3.2} z={0} /></group>
    </group>
  )
}

/**
 * A merchant ship gone to pieces on the Gulf coast: the hull broken in two and canted over,
 * half under the water, with a snapped mast lying across the wreck and a torn sail hanging
 * off it. Small rocks stand round it in the shallows. It sits still; nothing about it moves.
 */
function GulfWreck({
  u, v, yaw = 0.62, deck = '#2f5f4f', scale = 0.6, extraRocks = false, onClick,
}: {
  u: number; v: number; yaw?: number; deck?: string; scale?: number; extraRocks?: boolean
  onClick?: () => void
}) {
  const [x, z] = toWorld(u, v)
  // The rocks that stand in the water round her: each one is squashed and turned a
  // different way, so they read as broken stone rather than pebbles.
  const rocks: [number, number, number, number, number, number][] = [
    [-9.4, 5.2, 2.9, 0.9, 1.45, 0.62], [-5.6, -6.6, 2.2, 1.3, 0.72, 1.5],
    [7.6, -5.8, 3.3, 0.8, 1.35, 0.68], [-2.4, 9.0, 1.8, 0.75, 1.3, 1.05],
  ]
  // A couple more broken stones, for the wreck that wants them.
  const extra: [number, number, number, number, number, number][] = [
    [-13.6, 1.6, 2.4, 1.5, 1.2, 0.8], [1.6, -11.2, 2.0, 0.6, 0.85, 1.35],
  ]
  const stones = extraRocks ? [...rocks, ...extra] : rocks
  return (
    <group
      position={[x, WATER_Y + 0.9, z]}
      rotation={[0, yaw, 0]}
      scale={scale}
      onClick={(e: { stopPropagation: () => void }) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
      onPointerOver={() => { if (onClick) document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {/* the broken hull, tipped and half sunk */}
      <group rotation={[0.09, 0, 0.2]} position={[0, 0, 0]}>
        <mesh position={[-1.4, 1.7, 0]} castShadow>
          <boxGeometry args={[20.0, 3.8, 6.2]} />
          <meshStandardMaterial color="#43301e" roughness={0.95} />
        </mesh>
        {/* the deck, planked and green with age */}
        <mesh position={[-1.4, 3.7, 0]} castShadow>
          <boxGeometry args={[18.6, 0.6, 5.3]} />
          <meshStandardMaterial color={deck} roughness={0.95} />
        </mesh>
        {/* the break in the hull, where she came apart, with the ribs standing out of it */}
        <mesh position={[4.2, 2.0, 0]} castShadow>
          <boxGeometry args={[1.4, 3.4, 5.6]} />
          <meshStandardMaterial color="#2b1d12" roughness={1} />
        </mesh>
        {[-1.9, -0.7, 0.5, 1.7].map((rz, i) => (
          <mesh key={i} position={[5.2, 3.0 + (i % 2) * 0.9, rz]} rotation={[0, 0, -0.16]} castShadow>
            <boxGeometry args={[0.45, 3.6 + (i % 2) * 1.6, 0.7]} />
            <meshStandardMaterial color="#59401f" roughness={0.95} />
          </mesh>
        ))}
        {/* the bow, still whole, with a bowsprit pointing out */}
        <mesh position={[10.0, 2.2, 0]} rotation={[0, 0, -0.16]} castShadow>
          <boxGeometry args={[5.0, 3.4, 5.2]} />
          <meshStandardMaterial color="#43301e" roughness={0.95} />
        </mesh>
        <mesh position={[13.4, 4.0, 0]} rotation={[0, 0, -0.36]} castShadow>
          <cylinderGeometry args={[0.24, 0.32, 6.4, 7]} />
          <meshStandardMaterial color={DARK} roughness={0.95} />
        </mesh>
        {/* the stern, broken away to a stump */}
        <mesh position={[-11.2, 1.4, 0]} rotation={[0, 0, 0.12]} castShadow>
          <boxGeometry args={[2.6, 3.6, 5.0]} />
          <meshStandardMaterial color="#3a2817" roughness={0.95} />
        </mesh>
        {/* a mast snapped off and lying across the deck */}
        <mesh position={[-2.4, 4.9, 1.2]} rotation={[0, 0.3, 1.36]} castShadow>
          <cylinderGeometry args={[0.3, 0.38, 17.0, 8]} />
          <meshStandardMaterial color={DARK} roughness={0.95} />
        </mesh>
        {/* the broken main mast still standing, snapped short */}
        <mesh position={[-6.4, 8.0, -0.4]} rotation={[0.1, 0, 0.09]} castShadow>
          <cylinderGeometry args={[0.32, 0.42, 9.0, 8]} />
          <meshStandardMaterial color={DARK} roughness={0.95} />
        </mesh>
        {/* a spar across the broken masthead */}
        <mesh position={[-6.6, 11.2, -0.4]} rotation={[0, 0.2, 1.2]} castShadow>
          <cylinderGeometry args={[0.18, 0.24, 6.0, 6]} />
          <meshStandardMaterial color={DARK} roughness={0.95} />
        </mesh>
        {/* a torn sail hanging off the broken masthead */}
        <mesh position={[-6.0, 8.6, -0.6]} rotation={[0.1, 0.25, 0.2]}>
          <boxGeometry args={[4.6, 4.4, 0.2]} />
          <meshStandardMaterial color="#b8ae97" roughness={0.95} />
        </mesh>
        {/* a second torn sail draped over the rail */}
        <mesh position={[-4.2, 4.6, -2.4]} rotation={[0.5, 0.2, 0.3]}>
          <boxGeometry args={[5.0, 3.6, 0.2]} />
          <meshStandardMaterial color="#a89e88" roughness={0.95} />
        </mesh>
      </group>
      {/* the rocks in the shallows round her */}
      {stones.map(([rx, rz, rs, ry, sx, sz], i) => (
        <mesh
          key={i}
          position={[rx, -0.7, rz]}
          rotation={[0.28 * (i % 2 ? 1 : -1), ry + i * 0.7, 0.22 * (i % 3 ? 1 : -1)]}
          scale={[sx, 0.72 + (i % 2) * 0.2, sz]}
          castShadow
        >
          <icosahedronGeometry args={[rs, 0]} />
          <meshStandardMaterial color="#5f574c" roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  )
}

/**
 * A British warship: a long dark hull with a row of gun ports and cannons down both sides,
 * a stern castle, two masts with square sails, and the Union Jack flying from the main
 * masthead. She lies at anchor like the other ships; only the flag waves.
 */
function BritishWarship({
  u, v, yaw = 0.62, scale = 1, opens, firesAt,
}: {
  u: number; v: number; yaw?: number; scale?: number
  /** A different story to open when she is clicked, instead of the man-of-war's own. */
  opens?: () => void
  /** The ship engaging her. If there is one, she fires back at her. */
  firesAt?: { u: number; v: number }
}) {
  const [x, z] = toWorld(u, v)
  const openManOfWar = useUiStore((s) => s.openManOfWar)

  // If she is engaged, she fires back: the gun on the side that bears on the enemy
  // traverses round to aim at her, the shot flies across, and it bursts on the enemy's deck.
  const target = firesAt ? toWorld(firesAt.u, firesAt.v) : null
  const tdx = target ? target[0] - x : 0
  const tdz = target ? target[1] - z : 0
  const tdist = Math.hypot(tdx, tdz)
  // The bearing on the enemy, in world terms.
  const gunBearing = Math.atan2(tdx / tdist, tdz / tdist)
  // How far the gun must traverse from the ship's own side to bear on her.
  const gunTraverse = gunBearing - yaw
  // The muzzle, at the end of the gun, in world space.
  const MUZZLE = {
    x: x + scale * (0.4 * Math.cos(gunBearing) + 4.8 * Math.sin(gunBearing)),
    y: WATER_Y + 1.7,
    z: z + scale * (-0.4 * Math.sin(gunBearing) + 4.8 * Math.cos(gunBearing)),
  }
  // The enemy lies with her broadside toward this ship, so the shot lands on her near rail.
  const enemyYaw = Math.atan2(x - (target?.[0] ?? 0), z - (target?.[1] ?? 0))
  const HIT = {
    x: (target?.[0] ?? 0) + scale * 1.8 * Math.sin(enemyYaw),
    y: WATER_Y + 2.6,
    z: (target?.[1] ?? 0) + scale * 1.8 * Math.cos(enemyYaw),
  }

  const flash = useRef<THREE.Group>(null)
  const ball = useRef<THREE.Mesh>(null)
  const boom = useRef<THREE.Group>(null)
  const boomLight = useRef<THREE.PointLight>(null)

  const INTERVAL = 6.2   // seconds between shots
  const FLASH = 0.24     // the muzzle flash
  const FLIGHT = 1.0     // the ball's flight
  const BOOM = 0.6       // the burst on the enemy's deck

  useFrame((s) => {
    if (!target) return
    const t = s.clock.elapsedTime
    // She answers half a round after the French gun, so the two ships trade shots.
    const cycle = (t - INTERVAL / 2 + INTERVAL) % INTERVAL
    const firing = cycle < FLASH
    const flying = cycle >= FLASH && cycle < FLASH + FLIGHT
    const bursting = cycle >= FLASH + FLIGHT && cycle < FLASH + FLIGHT + BOOM

    if (flash.current) {
      flash.current.visible = firing
      const k = firing ? 1 - cycle / FLASH : 0
      flash.current.scale.setScalar(0.6 + k * 0.7)
    }
    if (ball.current) {
      ball.current.visible = flying
      if (flying) {
        const k = (cycle - FLASH) / FLIGHT
        const bx = MUZZLE.x + (HIT.x - MUZZLE.x) * k
        const bz = MUZZLE.z + (HIT.z - MUZZLE.z) * k
        const by = MUZZLE.y + (HIT.y - MUZZLE.y) * k + Math.sin(k * Math.PI) * 2.2
        ball.current.position.set(bx, by, bz)
        ball.current.rotation.x += 0.25
      }
    }
    if (boom.current) {
      boom.current.visible = bursting
      if (bursting) {
        const k = (cycle - FLASH - FLIGHT) / BOOM
        boom.current.scale.setScalar(0.5 + k * 2.6)
        boom.current.children.forEach((c, i) => {
          const m = c as THREE.Mesh
          const mat = m.material as THREE.MeshBasicMaterial
          mat.opacity = 0.95 * 0.25 * 0.4 * (1 - k)
          m.position.set(
            Math.cos((i / 8) * Math.PI * 2) * (1.2 + k * 3.4),
            0.4 + Math.sin((i / 8) * Math.PI * 2) * (1.0 + k * 2.2),
            Math.sin((i / 8) * Math.PI * 2) * (1.2 + k * 3.4),
          )
        })
      }
    }
    if (boomLight.current) {
      boomLight.current.intensity = bursting ? 26 * 0.25 * 0.4 * (1 - (cycle - FLASH - FLIGHT) / BOOM) : 0
    }
  })
  // Main masthead in ship-local coordinates; the flag hangs in world space so it always faces the viewer.
  const MAST_X = -2.2, MAST_TOP = 15.4
  const flagX = x + MAST_X * Math.cos(yaw) * scale
  const flagZ = z - MAST_X * Math.sin(yaw) * scale
  const ports = useMemo(() => Array.from({ length: 7 }, (_, i) => -6.2 + i * 2.2), [])
  // Clicking the ship opens the story of the man-of-war, or the one she is engaged in.
  const onClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (opens) opens()
    else openManOfWar()
  }
  const onOver = () => { document.body.style.cursor = 'pointer' }
  const onOut = () => { document.body.style.cursor = '' }
  return (
    <>
      <group
        position={[x, WATER_Y + 0.2, z]}
        rotation={[0, yaw, 0]}
        scale={scale}
        onClick={onClick}
        onPointerOver={onOver}
        onPointerOut={onOut}
      >
        {/* the hull, a band of gunports along the upper deck, and the wooden deck itself */}
        <mesh position={[0, 1.1, 0]} castShadow><boxGeometry args={[18.4, 2.2, 4.2]} /><meshStandardMaterial color="#2f2318" roughness={0.95} /></mesh>
        <mesh position={[0, 2.32, 0]} castShadow><boxGeometry args={[18.8, 0.36, 4.5]} /><meshStandardMaterial color={GOLD} roughness={0.85} /></mesh>
        <mesh position={[0, 2.6, 0]} castShadow><boxGeometry args={[17.6, 0.3, 3.8]} /><meshStandardMaterial color={BROWN} roughness={0.9} /></mesh>
        {/* the raised stern castle */}
        <mesh position={[-6.6, 3.7, 0]} castShadow><boxGeometry args={[4.6, 2.4, 3.6]} /><meshStandardMaterial color="#3f2e1f" roughness={0.95} /></mesh>
        <mesh position={[-6.6, 5.0, 0]} castShadow><boxGeometry args={[4.9, 0.3, 3.9]} /><meshStandardMaterial color={GOLD} roughness={0.85} /></mesh>
        {/* the bow, and a bowsprit pointing forward */}
        <mesh position={[9.3, 1.4, 0]} rotation={[0, 0, -0.22]} castShadow><boxGeometry args={[2.6, 2.0, 3.2]} /><meshStandardMaterial color="#2f2318" roughness={0.95} /></mesh>
        <mesh position={[11.4, 3.0, 0]} rotation={[0, 0, -0.45]} castShadow><cylinderGeometry args={[0.16, 0.2, 5.4, 6]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        {/* gun ports and the cannons run out of them */}
        {ports.map((px, i) => (
          <group key={i}>
            <mesh position={[px, 1.25, 2.12]}><boxGeometry args={[1.0, 0.9, 0.14]} /><meshStandardMaterial color="#141210" roughness={1} /></mesh>
            <mesh position={[px, 1.25, -2.12]}><boxGeometry args={[1.0, 0.9, 0.14]} /><meshStandardMaterial color="#141210" roughness={1} /></mesh>
            <mesh position={[px, 1.2, 2.75]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.26, 0.3, 1.7, 6]} /><meshStandardMaterial color={METAL} roughness={0.6} metalness={0.4} /></mesh>
            <mesh position={[px, 1.2, -2.75]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.26, 0.3, 1.7, 6]} /><meshStandardMaterial color={METAL} roughness={0.6} metalness={0.4} /></mesh>
          </group>
        ))}
        {/* two masts, each with square sails set and a topsail above */}
        <mesh position={[-2.2, 8.9, 0]} castShadow><cylinderGeometry args={[0.28, 0.34, 13, 8]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        <mesh position={[-2.2, 7.6, 0]} castShadow><boxGeometry args={[8.2, 5.2, 0.3]} /><meshStandardMaterial color={WHITE} roughness={0.95} /></mesh>
        <mesh position={[-2.2, 12.6, 0]} castShadow><boxGeometry args={[6.2, 3.4, 0.28]} /><meshStandardMaterial color={WHITE} roughness={0.95} /></mesh>
        <mesh position={[-2.2, 16.0, 0]} castShadow><cylinderGeometry args={[0.12, 0.15, 3.6, 6]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        <mesh position={[4.2, 7.4, 0]} castShadow><cylinderGeometry args={[0.24, 0.3, 11, 8]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        <mesh position={[4.2, 6.2, 0]} castShadow><boxGeometry args={[6.6, 4.4, 0.28]} /><meshStandardMaterial color={WHITE} roughness={0.95} /></mesh>
        <mesh position={[4.2, 10.6, 0]} castShadow><boxGeometry args={[5.0, 3.0, 0.26]} /><meshStandardMaterial color={WHITE} roughness={0.95} /></mesh>
        <mesh position={[4.2, 13.4, 0]} castShadow><cylinderGeometry args={[0.1, 0.13, 3.0, 6]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        {/* The gun she fires from: run out on her side, and traversed round to bear on
            the ship that is engaging her. */}
        {target && (
          <group rotation={[0, gunTraverse, 0]}>
            <group position={[0.4, 1.5, 3.4]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh castShadow><cylinderGeometry args={[0.32, 0.42, 2.4, 10]} /><meshStandardMaterial color="#2b2825" roughness={0.6} metalness={0.45} /></mesh>
            </group>
            <group ref={flash} position={[0.4, 1.5, 4.8]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
              <mesh position={[0, 0.9, 0]}><coneGeometry args={[0.8, 2.0, 8]} /><meshBasicMaterial color="#ffc247" transparent opacity={0.9} depthWrite={false} /></mesh>
              <mesh><sphereGeometry args={[0.75, 8, 6]} /><meshBasicMaterial color="#ff9a2e" transparent opacity={0.75} depthWrite={false} /></mesh>
            </group>
          </group>
        )}
      </group>
      {/* her shot, and the burst it makes on the enemy's deck */}
      {target && (
        <>
          <mesh ref={ball} visible={false}>
            <sphereGeometry args={[0.42, 8, 6]} />
            <meshStandardMaterial color="#1d1a17" roughness={0.9} />
          </mesh>
          <group ref={boom} position={[HIT.x, HIT.y, HIT.z]} visible={false}>
            {Array.from({ length: 8 }, (_, i) => (
              <mesh key={i}>
                <sphereGeometry args={[0.85, 7, 6]} />
                <meshBasicMaterial color={i % 2 ? '#ffc247' : '#ff7a12'} transparent opacity={0.9} depthWrite={false} />
              </mesh>
            ))}
          </group>
          <pointLight ref={boomLight} position={[HIT.x, HIT.y + 1, HIT.z]} color="#ff9a3c" distance={26} intensity={0} />
        </>
      )}
      {/* the Union Jack at the main masthead */}
      <WavingFlag
        kind="gb"
        pole={false}
        x={flagX}
        y={WATER_Y + 0.2 + MAST_TOP * scale}
        z={flagZ}
        scale={0.6 * scale}
        phase={0.4}
        clothOffY={2.5}
        onClick={onClick}
        onPointerOver={onOver}
        onPointerOut={onOut}
      />
    </>
  )
}

/**
 * A French man-of-war lying off the coast of North Carolina, engaging a British ship that
 * lies a little to the north-east of her: she fires a cannon across the water at it every
 * few seconds, and the shot bursts on the British ship's deck.
 *
 * She carries the French colours at her masthead, and her hull is painted in the blue and
 * gold of the French fleet.
 */
function FrenchManOfWar({
  u, v, targetU, targetV,
}: {
  u: number; v: number; targetU: number; targetV: number
}) {
  const [x, z] = toWorld(u, v)
  const [tx, tz] = toWorld(targetU, targetV)
  const openFrenchInvolvement = useUiStore((s) => s.openFrenchInvolvement)

  // She lies broadside-on to the British ship, so her starboard guns bear on it.
  const dx = tx - x, dz = tz - z
  const dist = Math.hypot(dx, dz)
  const yaw = Math.atan2(dx / dist, dz / dist)
  // Main masthead in ship-local coordinates; the flag hangs in world space so it faces the viewer.
  const MAST_X = -2.2, MAST_TOP = 15.4
  const flagX = x + MAST_X * Math.cos(yaw)
  const flagZ = z - MAST_X * Math.sin(yaw)
  const ports = useMemo(() => Array.from({ length: 7 }, (_, i) => -6.2 + i * 2.2), [])

  // The gun on her starboard side, and the shot: the muzzle at the rail, the burst on the
  // British ship's deck.
  const MUZZLE = { x: x + Math.sin(yaw) * 3.2, y: WATER_Y + 1.7, z: z + Math.cos(yaw) * 3.2 }
  const HIT = { x: tx - Math.sin(yaw) * 8.5, y: WATER_Y + 2.6, z: tz - Math.cos(yaw) * 8.5 }

  const flash = useRef<THREE.Group>(null)
  const ball = useRef<THREE.Mesh>(null)
  const boom = useRef<THREE.Group>(null)
  const boomLight = useRef<THREE.PointLight>(null)

  const INTERVAL = 6.2   // seconds between shots
  const FLASH = 0.24      // the muzzle flash
  const FLIGHT = 1.0      // the ball's flight
  const BOOM = 0.6        // the burst on the British deck

  useFrame((s) => {
    const t = s.clock.elapsedTime
    const cycle = t % INTERVAL
    const firing = cycle < FLASH
    const flying = cycle >= FLASH && cycle < FLASH + FLIGHT
    const bursting = cycle >= FLASH + FLIGHT && cycle < FLASH + FLIGHT + BOOM

    if (flash.current) {
      flash.current.visible = firing
      const k = firing ? 1 - cycle / FLASH : 0
      flash.current.scale.setScalar(0.6 + k * 0.7)
    }
    if (ball.current) {
      ball.current.visible = flying
      if (flying) {
        const k = (cycle - FLASH) / FLIGHT
        const bx = MUZZLE.x + (HIT.x - MUZZLE.x) * k
        const bz = MUZZLE.z + (HIT.z - MUZZLE.z) * k
        const by = MUZZLE.y + (HIT.y - MUZZLE.y) * k + Math.sin(k * Math.PI) * 2.2
        ball.current.position.set(bx, by, bz)
        ball.current.rotation.x += 0.25
      }
    }
    if (boom.current) {
      boom.current.visible = bursting
      if (bursting) {
        const k = (cycle - FLASH - FLIGHT) / BOOM
        boom.current.scale.setScalar(0.5 + k * 2.6)
        boom.current.children.forEach((c, i) => {
          const m = c as THREE.Mesh
          const mat = m.material as THREE.MeshBasicMaterial
          mat.opacity = 0.95 * 0.25 * 0.4 * (1 - k)
          m.position.set(
            Math.cos((i / 8) * Math.PI * 2) * (1.2 + k * 3.4),
            0.4 + Math.sin((i / 8) * Math.PI * 2) * (1.0 + k * 2.2),
            Math.sin((i / 8) * Math.PI * 2) * (1.2 + k * 3.4),
          )
        })
      }
    }
    if (boomLight.current) {
      boomLight.current.intensity = bursting ? 26 * 0.25 * 0.4 * (1 - (cycle - FLASH - FLIGHT) / BOOM) : 0
    }
  })

  // Clicking her opens the story of France's part in the war.
  const onClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    openFrenchInvolvement()
  }
  const onOver = () => { document.body.style.cursor = 'pointer' }
  const onOut = () => { document.body.style.cursor = '' }

  return (
    <>
      <group
        position={[x, WATER_Y + 0.2, z]}
        rotation={[0, yaw, 0]}
        onClick={onClick}
        onPointerOver={onOver}
        onPointerOut={onOut}
      >
        {/* the hull, in the blue and gold of the French fleet, with gunports down both sides */}
        <mesh position={[0, 1.1, 0]} castShadow><boxGeometry args={[18.4, 2.2, 4.2]} /><meshStandardMaterial color="#2a3550" roughness={0.95} /></mesh>
        <mesh position={[0, 2.32, 0]} castShadow><boxGeometry args={[18.8, 0.36, 4.5]} /><meshStandardMaterial color={GOLD} roughness={0.85} /></mesh>
        <mesh position={[0, 2.6, 0]} castShadow><boxGeometry args={[17.6, 0.3, 3.8]} /><meshStandardMaterial color="#4a5a7a" roughness={0.9} /></mesh>
        {/* the raised stern castle */}
        <mesh position={[-6.6, 3.7, 0]} castShadow><boxGeometry args={[4.6, 2.4, 3.6]} /><meshStandardMaterial color="#35415f" roughness={0.95} /></mesh>
        <mesh position={[-6.6, 5.0, 0]} castShadow><boxGeometry args={[4.9, 0.3, 3.9]} /><meshStandardMaterial color={GOLD} roughness={0.85} /></mesh>
        {/* the bow, and a bowsprit pointing forward */}
        <mesh position={[9.3, 1.4, 0]} rotation={[0, 0, -0.22]} castShadow><boxGeometry args={[2.6, 2.0, 3.2]} /><meshStandardMaterial color="#2a3550" roughness={0.95} /></mesh>
        <mesh position={[11.4, 3.0, 0]} rotation={[0, 0, -0.45]} castShadow><cylinderGeometry args={[0.16, 0.2, 5.4, 6]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        {/* gun ports and the cannons run out of them */}
        {ports.map((px, i) => (
          <group key={i}>
            <mesh position={[px, 1.25, 2.12]}><boxGeometry args={[1.0, 0.9, 0.14]} /><meshStandardMaterial color="#141210" roughness={1} /></mesh>
            <mesh position={[px, 1.25, -2.12]}><boxGeometry args={[1.0, 0.9, 0.14]} /><meshStandardMaterial color="#141210" roughness={1} /></mesh>
            <mesh position={[px, 1.2, 2.75]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.26, 0.3, 1.7, 6]} /><meshStandardMaterial color={METAL} roughness={0.6} metalness={0.4} /></mesh>
            <mesh position={[px, 1.2, -2.75]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.26, 0.3, 1.7, 6]} /><meshStandardMaterial color={METAL} roughness={0.6} metalness={0.4} /></mesh>
          </group>
        ))}
        {/* two masts, each with square sails set and a topsail above */}
        <mesh position={[-2.2, 8.9, 0]} castShadow><cylinderGeometry args={[0.28, 0.34, 13, 8]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        <mesh position={[-2.2, 7.6, 0]} castShadow><boxGeometry args={[8.2, 5.2, 0.3]} /><meshStandardMaterial color={WHITE} roughness={0.95} /></mesh>
        <mesh position={[-2.2, 12.6, 0]} castShadow><boxGeometry args={[6.2, 3.4, 0.28]} /><meshStandardMaterial color={WHITE} roughness={0.95} /></mesh>
        <mesh position={[-2.2, 16.0, 0]} castShadow><cylinderGeometry args={[0.12, 0.15, 3.6, 6]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        <mesh position={[4.2, 7.4, 0]} castShadow><cylinderGeometry args={[0.24, 0.3, 11, 8]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        <mesh position={[4.2, 6.2, 0]} castShadow><boxGeometry args={[6.6, 4.4, 0.28]} /><meshStandardMaterial color={WHITE} roughness={0.95} /></mesh>
        <mesh position={[4.2, 10.6, 0]} castShadow><boxGeometry args={[5.0, 3.0, 0.26]} /><meshStandardMaterial color={WHITE} roughness={0.95} /></mesh>
        <mesh position={[4.2, 13.4, 0]} castShadow><cylinderGeometry args={[0.1, 0.13, 3.0, 6]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        {/* The gun she fires from, run out on her starboard rail, with the muzzle flash at its end. */}
        <group position={[0.4, 1.5, 3.4]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow><cylinderGeometry args={[0.32, 0.42, 2.4, 10]} /><meshStandardMaterial color="#2b2825" roughness={0.6} metalness={0.45} /></mesh>
        </group>
        <group ref={flash} position={[0.4, 1.5, 4.8]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <mesh position={[0, 0.9, 0]}><coneGeometry args={[0.8, 2.0, 8]} /><meshBasicMaterial color="#ffc247" transparent opacity={0.9} depthWrite={false} /></mesh>
          <mesh><sphereGeometry args={[0.75, 8, 6]} /><meshBasicMaterial color="#ff9a2e" transparent opacity={0.75} depthWrite={false} /></mesh>
        </group>
      </group>

      {/* the French colours at the main masthead */}
      <WavingFlag
        kind="fr"
        pole={false}
        x={flagX}
        y={WATER_Y + 0.2 + MAST_TOP}
        z={flagZ}
        scale={0.6}
        phase={0.4}
        clothOffY={2.5}
        onClick={onClick}
        onPointerOver={onOver}
        onPointerOut={onOut}
      />

      {/* the shot, and the burst it makes on the British ship's deck */}
      <mesh ref={ball} visible={false}>
        <sphereGeometry args={[0.42, 8, 6]} />
        <meshStandardMaterial color="#1d1a17" roughness={0.9} />
      </mesh>
      <group ref={boom} position={[HIT.x, HIT.y, HIT.z]} visible={false}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.85, 7, 6]} />
            <meshBasicMaterial color={i % 2 ? '#ffc247' : '#ff7a12'} transparent opacity={0.9} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <pointLight ref={boomLight} position={[HIT.x, HIT.y + 1, HIT.z]} color="#ff9a3c" distance={26} intensity={0} />
    </>
  )
}

/**
 * A small boat lying just north of the Bahamas, flying a big Gadsden flag on her mast.
 * She is beached and stays where she is; only the flag waves.
 */
function GadsdenBoat({ u, v }: { u: number; v: number }) {
  const openBahamas = useUiStore((s) => s.openBahamas)
  const [x, z] = toWorld(u, v)
  return (
    <>
      <group
        position={[x, WATER_Y + 0.15, z]}
        rotation={[0, 1.2, 0]}
        onClick={(e: { stopPropagation: () => void }) => {
          e.stopPropagation()
          openBahamas()
        }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <mesh position={[0, 0.7, 0]} castShadow><boxGeometry args={[7.4, 1.5, 2.6]} /><meshStandardMaterial color="#5a3f26" roughness={0.9} /></mesh>
        <mesh position={[0, 1.5, 0]} castShadow><boxGeometry args={[6.0, 0.35, 2.2]} /><meshStandardMaterial color="#2f5f8f" roughness={0.9} /></mesh>
        <mesh position={[2.4, 1.1, 0]} castShadow><boxGeometry args={[1.7, 1.7, 1.6]} /><meshStandardMaterial color="#c9b183" roughness={0.9} /></mesh>
        {/* Two masts with square sails set. */}
        <mesh position={[-1.8, 3.4, 0]} castShadow><cylinderGeometry args={[0.15, 0.19, 6.2, 8]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        <mesh position={[-1.8, 3.9, 0]}><boxGeometry args={[3.1, 2.5, 0.16]} /><meshStandardMaterial color="#efe4c8" roughness={0.95} /></mesh>
        <mesh position={[0.9, 3.6, 0]} castShadow><cylinderGeometry args={[0.13, 0.17, 5.8, 8]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        <mesh position={[0.9, 4.2, 0]}><boxGeometry args={[3.5, 2.7, 0.16]} /><meshStandardMaterial color="#efe4c8" roughness={0.95} /></mesh>
      </group>
      {/* The Gadsden flag at her main masthead: bigger than before, and flying up and to the right. */}
      <WavingFlag
        kind="gadsen"
        pole={false}
        x={x}
        y={WATER_Y + 0.15 + 6.6}
        z={z}
        scale={0.72}
        phase={1.1}
        clothOffY={2.5}
        onClick={(e: { stopPropagation: () => void }) => {
          e.stopPropagation()
          openBahamas()
        }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      />
    </>
  )
}

/** A tiny boat dock on the shore, with planks on posts reaching into the water. */
function BoatDock({
  u, v, rot = Math.PI / 2, onClick,
}: {
  u: number; v: number; rot?: number
  onClick?: () => void
}) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  const dir = 1
  return (
    <group
      position={[x, y, z]}
      rotation={[0, rot, 0]}
      onClick={(e: { stopPropagation: () => void }) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
      onPointerOver={() => { if (onClick) document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <mesh position={[0, 1.1, 5.5 * dir]} castShadow><boxGeometry args={[3.2, 0.35, 11]} /><meshStandardMaterial color={BROWN} roughness={0.95} /></mesh>
      {[-4.5, -1.5, 1.5, 4.5, 7.5].map((pz, i) => (
        <group key={i}>
          <mesh position={[-1.3, 0.3, pz * dir]} castShadow><cylinderGeometry args={[0.22, 0.26, 3.2, 6]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
          <mesh position={[1.3, 0.3, pz * dir]} castShadow><cylinderGeometry args={[0.22, 0.26, 3.2, 6]} /><meshStandardMaterial color={DARK} roughness={0.95} /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.7, 9.5 * dir]}><boxGeometry args={[1.6, 0.3, 0.4]} /><meshStandardMaterial color={BROWN} roughness={0.9} /></mesh>
    </group>
  )
}

const REDCOAT_GEOS = soldierGeo()

/** A British redcoat standing its ground, waiting by the shore. */
function Redcoat({ u, v, yaw = 0, onClick }: { u: number; v: number; yaw?: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  return (
    <group
      position={[x, heightAtXZ(x, z), z]}
      rotation={[0, yaw, 0]}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {REDCOAT_GEOS.map((g, m) => (
        <mesh key={m} geometry={g} material={BRITISH_SOLDIER_MATS[m]} castShadow />
      ))}
    </group>
  )
}

/** A small lighthouse on the coast, with a keeper's house. The lamp blinks like a real one. */
function Lighthouse({ u, v }: { u: number; v: number }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  const lamp = useRef<THREE.Mesh>(null)
  const glow = useRef<THREE.PointLight>(null)
  const openLighthouse = useUiStore((s) => s.openLighthouse)
  useFrame((s) => {
    // A slow flash: about a second lit, three seconds dark.
    const on = (s.clock.elapsedTime % 4) < 1.2
    if (lamp.current) {
      const m = lamp.current.material as THREE.MeshStandardMaterial
      m.emissiveIntensity = on ? 2.6 : 0.3
    }
    if (glow.current) glow.current.intensity = on ? 14 : 0
  })
  // Clicking the light opens its story: in 1776 every beacon on the coast was a target.
  const onClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    openLighthouse()
  }
  const onOver = () => { document.body.style.cursor = 'pointer' }
  const onOut = () => { document.body.style.cursor = '' }
  return (
    <group position={[x, y, z]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 5.5, 0]} castShadow onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        <cylinderGeometry args={[1.0, 1.8, 11, 10]} /><meshStandardMaterial color={WHITE} roughness={0.85} />
      </mesh>
      <mesh position={[0, 8.4, 0]} castShadow onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        <cylinderGeometry args={[1.02, 1.02, 2.2, 10]} /><meshStandardMaterial color={RED} roughness={0.85} />
      </mesh>
      <mesh position={[0, 11.4, 0]} castShadow onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        <cylinderGeometry args={[1.35, 1.35, 0.7, 10]} /><meshStandardMaterial color={METAL} roughness={0.6} />
      </mesh>
      <mesh ref={lamp} position={[0, 12.2, 0]} onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        <sphereGeometry args={[0.7, 8, 6]} /><meshStandardMaterial color="#ffe9a8" emissive="#ffdd88" emissiveIntensity={0.6} roughness={0.3} />
      </mesh>
      <pointLight ref={glow} position={[0, 12.2, 0]} color="#ffe9a8" distance={30} intensity={10} />
      <mesh position={[0, 13.0, 0]} castShadow onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        <coneGeometry args={[1.4, 1.6, 10]} /><meshStandardMaterial color={RED} roughness={0.8} />
      </mesh>
      <mesh position={[5.5, 1.6, 2]} castShadow receiveShadow onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        <boxGeometry args={[6, 3.2, 5]} /><meshStandardMaterial color={STONE} roughness={0.9} />
      </mesh>
      <mesh position={[5.5, 4.0, 2]} castShadow onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        <boxGeometry args={[6.8, 1.6, 5.8]} /><meshStandardMaterial color={DARK} roughness={0.9} />
      </mesh>
    </group>
  )
}

/** A fishing boat and a shoal of fish, just off the coast. */
function FishingBoat({ u, v, onClick }: { u: number; v: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  const fish = useMemo(() => {
    const out: [number, number, number][] = []
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2
      out.push([Math.cos(a) * (7 + (i % 3) * 4), Math.sin(a) * (6 + (i % 2) * 5), 0.4 + (i % 2) * 0.3])
    }
    return out
  }, [])
  return (
    <group>
      <group
        position={[x, WATER_Y + 0.5, z]}
        rotation={[0, 0.6, 0]}
        onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
        onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <mesh castShadow><boxGeometry args={[5.2, 1.5, 2.2]} /><meshStandardMaterial color={RED} roughness={0.85} /></mesh>
        <mesh position={[0, 0.9, 0]}><boxGeometry args={[4.4, 0.4, 1.8]} /><meshStandardMaterial color={DARK} roughness={0.85} /></mesh>
        <mesh position={[-0.6, 3.2, 0]} castShadow><cylinderGeometry args={[0.16, 0.2, 5.4, 6]} /><meshStandardMaterial color={DARK} roughness={0.9} /></mesh>
        <mesh position={[-0.6, 3.6, 0]}><planeGeometry args={[3, 2.4]} /><meshStandardMaterial color={WHITE} side={THREE.DoubleSide} roughness={0.9} /></mesh>
      </group>
      {fish.map(([fx, fz, fy], i) => (
        <mesh key={i} position={[x + fx, WATER_Y + fy, z + fz]} rotation={[0, i, 0]}>
          <boxGeometry args={[1.5, 0.4, 0.5]} /><meshStandardMaterial color="#6f8fa8" roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/** A sawmill on the north woods: a mill house, a waterwheel and a stack of logs. */
function LoggingMill({ u, v, onClick }: { u: number; v: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  return (
    <group
      position={[x, y, z]}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <mesh position={[0, 2.2, 0]} castShadow receiveShadow><boxGeometry args={[9, 4.4, 7]} /><meshStandardMaterial color={BROWN} roughness={0.9} /></mesh>
      <mesh position={[0, 5.2, 0]} castShadow><boxGeometry args={[10, 1.8, 8]} /><meshStandardMaterial color={DARK} roughness={0.9} /></mesh>
      <mesh position={[-3.2, 8.2, -1.6]} castShadow><cylinderGeometry args={[0.6, 0.8, 9, 8]} /><meshStandardMaterial color={BRICK} roughness={0.95} /></mesh>
      <Smoke x={-3.2} y={12.8} z={-1.6} />
      <mesh position={[5.4, 2.2, 0]} rotation={[0, 0, 0]} castShadow><cylinderGeometry args={[2.4, 2.4, 0.7, 12]} /><meshStandardMaterial color={DARK} roughness={0.85} /></mesh>
      <mesh position={[5.4, 2.2, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.25, 0.25, 4.4, 8]} /><meshStandardMaterial color={BROWN} roughness={0.9} /></mesh>
      {[-2.5, -0.8, 0.9].map((lz, i) => (
        <mesh key={i} position={[-4.6, 0.55, lz]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.55, 0.55, 4.2, 8]} /><meshStandardMaterial color={BROWN} roughness={0.95} /></mesh>
      ))}
    </group>
  )
}

/** An industrial mill: a brick works with a tall chimney. */
function IndustrialMill({ u, v, scale = 1, onClick }: { u: number; v: number; scale?: number; onClick?: () => void }) {
  const [x, z] = toWorld(u, v)
  const y = heightAtXZ(x, z)
  return (
    <group
      position={[x, y, z]}
      scale={scale}
      onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); onClick?.() }}
      onPointerOver={() => { document.body.style.cursor = onClick ? 'pointer' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <mesh position={[0, 4.5, 0]} castShadow receiveShadow><boxGeometry args={[11, 9, 8]} /><meshStandardMaterial color={BRICK} roughness={0.9} /></mesh>
      <mesh position={[0, 9.6, 0]} castShadow><boxGeometry args={[11.8, 1.2, 8.8]} /><meshStandardMaterial color={DARK} roughness={0.9} /></mesh>
      <mesh position={[-4, 13, -2]} castShadow><cylinderGeometry args={[1.0, 1.4, 17, 10]} /><meshStandardMaterial color={BRICK} roughness={0.95} /></mesh>
      <Smoke x={-4} y={21.5} z={-2} />
      <mesh position={[0, 4, 0]} castShadow><boxGeometry args={[12.2, 1.0, 0.6]} /><meshStandardMaterial color={STONE} roughness={0.9} /></mesh>
      <mesh position={[7.5, 1.8, 3]} castShadow receiveShadow><boxGeometry args={[6, 3.6, 5]} /><meshStandardMaterial color={STONE} roughness={0.9} /></mesh>
    </group>
  )
}




/**
 * A soft, puffy cloud: a few overlapping flattened spheres of pale cloud colour, drifting
 * slowly over the land or the sea.
 */
function Cloud({ u, v, height = 46, scale = 1, drift = 0, rot = 0, seed = 7, opacity = 0.225 }: { u: number; v: number; height?: number; scale?: number; drift?: number; rot?: number; seed?: number; opacity?: number }) {
  const [x, z] = toWorld(u, v)
  const ref = useRef<THREE.Group>(null)
  // Each cloud gets its own size and its own lie, so no two read as the same puff repeated.
  const look = useMemo(() => {
    const r = mulberry32(seed)
    return { size: 0.72 + r() * 0.62, yaw: r() * Math.PI * 2, tilt: (r() - 0.5) * 0.55 }
  }, [seed])
  useFrame((st) => {
    if (ref.current) {
      ref.current.position.x = x + Math.sin(st.clock.elapsedTime * 0.03 + drift) * 9
    }
  })
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 1.0],
    [-7, 1.4, 1.2, 0.78],
    [6.5, 1.0, -0.8, 0.72],
    [-13, 0.2, 2.4, 0.52],
    [12, -0.4, 1.8, 0.5],
    [1.5, 3.2, -1.4, 0.46],
  ]
  return (
    <group ref={ref} position={[x, height, z]} scale={scale * look.size} rotation={[look.tilt, rot + look.yaw, look.tilt * 0.7]}>
      {puffs.map(([px, py, pz, r], i) => (
        <mesh key={i} position={[px, py, pz]} castShadow={false}>
          <sphereGeometry args={[8 * r, 12, 9]} />
          <meshStandardMaterial color="#f2f4f6" transparent opacity={opacity} roughness={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

/**
 * Cuba, drawn as an island sprite on the sea south-east of Florida: a flat card lying on the
 * water, inked in the style of the old chart (a slim crescent, thick in the west, tapering to a
 * point in the east). The land mask cannot carry it - the terrain builder keeps only one
 * connected land mass - so it lives here as its own piece of map.
 */
function CubaIsland({ u, v }: { u: number; v: number }) {
  const openCuba = useUiStore((s) => s.openCuba)
  const [x, z] = toWorld(u, v)
  const tex = useMemo(() => {
    const W = 512, H = 256
    const canvas = document.createElement('canvas')
    canvas.width = W; canvas.height = H
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, W, H)
    // The outline of the island, in canvas pixels (a slim crescent).
    const pts: [number, number][] = [
      [18, 118], [46, 96], [82, 74], [140, 70], [230, 78], [330, 92], [420, 104],
      [478, 116], [496, 134], [470, 146], [410, 140], [330, 128], [250, 122], [180, 132],
      [120, 152], [74, 166], [36, 158], [14, 142],
    ]
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (const [px, py] of pts.slice(1)) ctx.lineTo(px, py)
    ctx.closePath()
    // Land: the same tan as the sheet, with an inked coast.
    ctx.fillStyle = '#c9b183'
    ctx.fill()
    ctx.strokeStyle = '#4a3520'
    ctx.lineWidth = 4
    ctx.stroke()
    // A soft inner shade so the island does not read as a flat sticker.
    ctx.save()
    ctx.clip()
    const grad = ctx.createLinearGradient(0, 60, 0, 180)
    grad.addColorStop(0, 'rgba(90,66,38,0.30)')
    grad.addColorStop(0.45, 'rgba(255,245,220,0.10)')
    grad.addColorStop(1, 'rgba(90,66,38,0.26)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
    ctx.restore()
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [])
  return (
    <group
      position={[x, WATER_Y + 0.12, z]}
      rotation={[0, 0.06, 0]}
      onClick={(e: { stopPropagation: () => void }) => {
        e.stopPropagation()
        openCuba()
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[57.5, 28.75]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} />
      </mesh>
      {/* A big Spanish flag planted on the island, waving exactly like the other two. */}
      <WavingFlag kind="es" x={-9} y={0} z={-1} scale={1.1} phase={0.8} />
    </group>
  )
}


/**
 * The Bahamas, drawn as a chain of small island sprites on the sea far to the east of Cuba:
 * six little islands in the same inked-chart style, each a rounded blob with a coast line.
 */
function BahamasIslands({ u, v }: { u: number; v: number }) {
  const openBahamas = useUiStore((s) => s.openBahamas)
  const [x, z] = toWorld(u, v)
  const tex = useMemo(() => {
    const W = 512, H = 256
    const canvas = document.createElement('canvas')
    canvas.width = W; canvas.height = H
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, W, H)
    // The chain, running north-west to south-east: (x, y, radius) in canvas pixels.
    const isles: [number, number, number][] = [
      [70, 96, 26], [128, 128, 20], [196, 112, 30], [262, 150, 18], [330, 118, 24], [398, 156, 16],
    ]
    for (const [ix, iy, r] of isles) {
      ctx.beginPath()
      // A slightly irregular blob, so the islands do not read as perfect circles.
      for (let a = 0; a <= 24; a++) {
        const t = (a / 24) * Math.PI * 2
        const rr = r * (0.82 + 0.18 * Math.sin(t * 3 + ix))
        const px = ix + Math.cos(t) * rr * 1.5
        const py = iy + Math.sin(t) * rr
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.fillStyle = '#c9b183'
      ctx.fill()
      ctx.strokeStyle = '#4a3520'
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.save()
      ctx.clip()
      const grad = ctx.createLinearGradient(0, iy - r, 0, iy + r)
      grad.addColorStop(0, 'rgba(90,66,38,0.26)')
      grad.addColorStop(0.5, 'rgba(255,245,220,0.12)')
      grad.addColorStop(1, 'rgba(90,66,38,0.22)')
      ctx.fillStyle = grad
      ctx.fillRect(ix - r * 2, iy - r * 2, r * 4, r * 4)
      ctx.restore()
    }
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [])
  return (
    <group position={[x, WATER_Y + 0.12, z]} rotation={[0, 0.04, 0]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(e: { stopPropagation: () => void }) => {
          e.stopPropagation()
          openBahamas()
        }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <planeGeometry args={[28.75, 14.4]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}

/** The words "SPANISH / TERRITORY", inked on the ground beside the western Spanish flag. */
function SpanishTerritoryLabel({
  u, v, onClick,
}: {
  u: number; v: number
  onClick?: () => void
}) {
  const [x, z] = toWorld(u, v)
  const { tex, aspect } = useMemo(() => {
    const px = 96
    const lines = ['SPANISH', 'TERRITORY']
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    const font = `italic bold ${px}px Georgia, "Times New Roman", serif`
    ctx.font = font
    ;(ctx as unknown as { letterSpacing: string }).letterSpacing = '5px'
    const w = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width))) + 40
    const lh = Math.ceil(px * 1.35)
    const h = lh * lines.length + 20
    canvas.width = w; canvas.height = h
    ctx.font = font
    ;(ctx as unknown as { letterSpacing: string }).letterSpacing = '5px'
    ctx.fillStyle = '#2b1d12'
    ctx.globalAlpha = 0.72
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    lines.forEach((l, i) => ctx.fillText(l, w / 2, 10 + lh * (i + 0.5)))
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return { tex: t, aspect: w / h }
  }, [])
  const height = 13
  const width = height * aspect
  return (
    <mesh
      position={[x, heightAtXZ(x, z) + 0.5, z]}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={4}
      onClick={(e: { stopPropagation: () => void }) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
      onPointerOver={() => { if (onClick) document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </mesh>
  )
}

/**
 * A small place-name lying on the water just below an island sprite. Set in the same hand as
 * the "French and Spanish Settlements" lettering: bold Georgia in italics, in the pale sea-ink
 * colour at the same faint opacity as "ATLANTIC OCEAN" and "GULF OF MEXICO".
 */
function SeaPlaceLabel({ x, z, text, size = 4.6 }: { x: number; z: number; text: string; size?: number }) {
  const { tex, aspect } = useMemo(() => {
    const px = 72
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    const font = `italic bold ${px}px Georgia, "Times New Roman", serif`
    const setup = () => {
      ctx.font = font
      ;(ctx as unknown as { letterSpacing: string }).letterSpacing = '4px'
    }
    setup()
    const w = Math.ceil(ctx.measureText(text).width) + 40
    const h = Math.ceil(px * 1.6)
    canvas.width = w; canvas.height = h
    setup()
    ctx.fillStyle = '#e6eef2'
    ctx.globalAlpha = 0.4
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, w / 2, h / 2)
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return { tex: t, aspect: w / h }
  }, [text])
  const height = size
  const width = height * aspect
  return (
    <mesh position={[x, WATER_Y + 0.08, z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

/**
 * A small keg of gunpowder: a squat wooden barrel with two iron hoops, standing on the
 * island card. Used for the pair of kegs left on the Bahamas chain.
 */
function PowderKeg({ x, z, rot = 0 }: { x: number; z: number; rot?: number }) {
  const openBahamas = useUiStore((s) => s.openBahamas)
  return (
    <group
      position={[x, WATER_Y + 0.12, z]}
      rotation={[0, rot, 0]}
      onClick={(e: { stopPropagation: () => void }) => {
        e.stopPropagation()
        openBahamas()
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <mesh position={[0, 1.4, 0]} castShadow>
        <cylinderGeometry args={[1.15, 1.05, 2.8, 12]} />
        <meshStandardMaterial color="#7a5633" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[1.18, 1.18, 0.3, 12]} />
        <meshStandardMaterial color="#3a2f28" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh position={[0, 2.25, 0]} castShadow>
        <cylinderGeometry args={[1.18, 1.18, 0.3, 12]} />
        <meshStandardMaterial color="#3a2f28" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh position={[0, 2.84, 0]}>
        <cylinderGeometry args={[1.0, 1.0, 0.14, 12]} />
        <meshStandardMaterial color="#8a6a3f" roughness={0.9} />
      </mesh>
    </group>
  )
}

export default function Landmarks() {
  const openFlagSheet = useUiStore((s) => s.openFlagSheet)
  const openTreasure = useUiStore((s) => s.openTreasure)
  const openAlamo = useUiStore((s) => s.openAlamo)
  const openSpanishTerritory = useUiStore((s) => s.openSpanishTerritory)
  // The Spanish ports' own story: the dock on the Gulf coast, and the ship moored past it.
  const openSpanishPorts = useUiStore((s) => s.openSpanishPorts)
  const openSettlements = useUiStore((s) => s.openSettlements)
  const openFrenchSettlements = useUiStore((s) => s.openFrenchSettlements)
  const openFrenchInvolvement = useUiStore((s) => s.openFrenchInvolvement)
  const openNativeTribes = useUiStore((s) => s.openNativeTribes)
  // Clicking the grain crop in Delaware opens the story of the colony's economy.
  const openDelawareEconomy = useUiStore((s) => s.openDelawareEconomy)
  // Clicking the tobacco in Maryland opens the story of the colony's economy.
  const openMarylandEconomy = useUiStore((s) => s.openMarylandEconomy)
  const openMassachusetts = useUiStore((s) => s.openMassachusetts)
  const openNewYork = useUiStore((s) => s.openNewYork)
  const openConnecticut = useUiStore((s) => s.openConnecticut)
  const openRhodeIsland = useUiStore((s) => s.openRhodeIsland)
  const openNewJersey = useUiStore((s) => s.openNewJersey)
  const openPennsylvania = useUiStore((s) => s.openPennsylvania)
  const openPennsylvaniaReligion = useUiStore((s) => s.openPennsylvaniaReligion)
  const openBritishPortTax = useUiStore((s) => s.openBritishPortTax)
  const openTriangularTrade = useUiStore((s) => s.openTriangularTrade)
  return (
    <group>
      {/* Corn below the teepee camp by the British Territory. Clicking it opens the story
          of the Native American nations. */}
      <CropField u={0.100} v={0.595} rows={4} cols={7} kind="corn" opens={openNativeTribes} />
      {/* A lighthouse north-east of New Hampshire, with a boat and fish offshore. */}
      <Lighthouse u={0.7495} v={0.315} />
      {/* Two little cabins north-east of that lighthouse. */}
      <LogCabin u={0.7685} v={0.3015} rot={-0.25} />
      <LogCabin u={0.7835} v={0.2905} rot={0.4} />
      {/* Two more cabins south-east of the northern British base, below the British
          Territory lettering and along the shore. */}
      <LogCabin u={0.8545} v={0.2510} rot={0.15} />
      <LogCabin u={0.8945} v={0.2290} rot={-0.35} />
      {/* A battlefield in the open country of Maine, below the northern words. */}
      <Battlefield u={0.785} v={0.2525} />
      {/* The little red fishing boat off the lighthouse opens the story of the coast. */}
      <FishingBoat u={0.818} v={0.312} onClick={openMassachusetts} />
      {/* The two red fishing boats off the Connecticut coast. Clicking either of them
          opens the story of Rhode Island's trade. */}
      <FishingBoat u={0.715} v={0.440} onClick={openRhodeIsland} />
      <FishingBoat u={0.762} v={0.420} onClick={openRhodeIsland} />
      {/* A black pirate ship lying below the top fishing boat, guarding the coast.
          Clicking her opens the story of Rhode Island's trade as well. */}
      {/* The pirate ship lying off Rhode Island, the very same model as the pirates in the
          strait above the Bahamas. Clicking her opens the story of the colony. */}
      <LoosePirateShip u={0.762} v={0.438} yaw={-1.5708} onClick={openRhodeIsland} />
      {/* A coil of rope with an anchor beside it, just below the Massachusetts lettering. */}
      <RopePile u={0.6767} v={0.3800} rot={0.5} onClick={openMassachusetts} />
      {/* The ironworks just below the Connecticut lettering, where Salisbury's iron was cast
          into cannon. Clicking it opens the story of the colony's economy. */}
      <IronWorks u={0.6655} v={0.4180} rot={0.35} scale={0.6} onClick={openConnecticut} />
      {/* A sawmill in the north woods of New York. Clicking it opens the story of the
          colony's economy. */}
      <LoggingMill u={0.575} v={0.355} onClick={openNewYork} />
      {/* An industrial mill in the west of Pennsylvania. */}
      {/* The brick works in Pennsylvania: ironworks, forges and cannon castings. Clicking it
          opens the story of the colony's economy. */}
      <IndustrialMill u={0.418} v={0.455} scale={0.6375} onClick={openPennsylvania} />
      {/* Tobacco in the south-west of Virginia. */}
      <CropField u={0.4719} v={0.5961} rows={5} cols={7} kind="tobacco" anchor="se" />
      {/* A new dock on the North Carolina coast, with a blue boat anchored just to its right. */}
      <BoatDock u={0.646} v={0.636} />
      {/* The blue boat lies just above the end of the North Carolina dock, bow to the north.
          Clicking her opens the story of the triangular trade. */}
      <BlueBoat u={0.6815} v={0.6281} yaw={3.1826} onClick={openTriangularTrade} />
      {/* A dock on the shore where South Carolina meets Georgia, with a red boat moored off it
          and a redcoat standing watch beside it. */}
      <BoatDock u={0.4476} v={0.7510} rot={1.3204} />
      {/* The red boat lies just above the end of the South Carolina dock, bow to the north.
          Clicking her opens the story of the triangular trade. */}
      <HarbourBoat u={0.4866} v={0.7466} hull="#9a2f2a" yaw={2.9322} onClick={openTriangularTrade} />
      {/* The redcoat sentry beside the dock in South Carolina: the customs guard. Clicking
          him opens the story of the port taxes. */}
      <Redcoat u={0.4366} v={0.7495} yaw={-0.6} onClick={openBritishPortTax} />
      {/* A generous invisible target round the South Carolina guard, so that a click or a
          touch that lands just beside him still opens the story. */}
      <mesh
        position={[toWorld(0.4366, 0.7495)[0], heightAtXZ(toWorld(0.4366, 0.7495)[0], toWorld(0.4366, 0.7495)[1]) + 1.3, toWorld(0.4366, 0.7495)[1]]}
        onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); openBritishPortTax() }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <sphereGeometry args={[3.4, 8, 6]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* Barley below the DELAWARE name, planted thick. Clicking it opens the story of
          Delaware's farms, mills and trade in 1776. */}
      <CropField u={0.617} v={0.5090} rows={3} cols={5} kind="barley" spacing={1.7} opens={openDelawareEconomy} />
      {/* A small dock on Maryland's Atlantic shore, just below Delaware. */}
      <BoatDock u={0.628} v={0.520} />
      {/* A rum ship lying at anchor beside the dock. */}
      {/* The Maryland boat has a dark green stripe instead of red. */}
      {/* The green boat lies just above the end of the Delaware dock, bow to the north. She is
          a little smaller than the other dock boats. Clicking her opens the story of the
          triangular trade. */}
      <RumShip u={0.6642} v={0.5121} stripe="#24503a" yaw={3.0699} scale={0.85} onClick={openTriangularTrade} />
      {/* A second dock and rum ship on Rhode Island's east shore. */}
      <BoatDock u={0.800} v={0.385} />
      {/* The boat at the Rhode Island dock: a blue stripe instead of red. She is a little
          smaller than the other dock boats. Clicking her opens the story of the triangular
          trade; the fishing boats and the barrels keep the story of the colony. */}
      <RumShip u={0.8273} v={0.3795} stripe="#2f5f8f" yaw={3.0699} scale={0.85} onClick={openTriangularTrade} />
      {/* A couple of rum barrels on the shore at the south tip of Rhode Island, the colony's
          trade ready for the water. Clicking them opens the story of the colony's economy. */}
      <RumBarrels u={0.7495} v={0.3990} rot={-0.5} onClick={openRhodeIsland} />
      {/* A shipwreck burning below and to the right of the Rhode Island dock: it stays put. */}
      <Shipwreck u={0.819} v={0.408} scale={1.75} />
      {/* A British warship in the Atlantic, east of South Carolina and below the "ATLANTIC OCEAN" words.
          A French man-of-war lies just to the south-west of her and is firing on her, so clicking
          either of them opens the story of France's part in the war. */}
      <BritishWarship u={0.710} v={0.678} opens={openFrenchInvolvement} firesAt={{ u: 0.783, v: 0.699 }} />
      <FrenchManOfWar u={0.783} v={0.699} targetU={0.710} targetV={0.678} />
      {/* A second British warship in the Atlantic, east of New Jersey and south of Rhode Island. */}
      <BritishWarship u={0.760} v={0.477} yaw={0.78} />
      {/* A third British warship in the open water between the western territory and the
          Bahamas, a little north of the Gadsden flag. */}
      <BritishWarship u={0.620} v={0.855} yaw={0.48} />
      {/* A small fishing settlement on the Gulf coast, where the hurricane is. */}
      <LogCabin u={-0.060} v={0.846} rot={0.25} onClick={openSpanishTerritory} />
      <LogCabin u={-0.083} v={0.831} rot={-0.15} onClick={openSpanishTerritory} />
      <LogCabin u={-0.106} v={0.858} rot={0.4} onClick={openSpanishTerritory} />
      <LogCabin u={-0.129} v={0.836} rot={-0.3} onClick={openSpanishTerritory} />
      <LogCabin u={-0.151} v={0.850} rot={0.1} onClick={openSpanishTerritory} />
      <LogCabin u={-0.174} v={0.828} rot={0.5} onClick={openSpanishTerritory} />
      {/* The Alamo, south-west of the cabins of the Spanish territory, with longhorn cattle
          and Spanish missionaries about its walls. */}
      <Alamo u={-0.6175} v={0.8700} rot={0.4373} scale={0.51} onClick={openAlamo} />
      {/* More cabins scattered along the coast to the west of the Spanish fort. */}
      {COAST_CABINS.map(([cu, cv, crot], i) => (
        <LogCabin key={i} u={cu} v={cv} rot={crot} onClick={openSpanishTerritory} />
      ))}
      {/* The settlement's dock, reaching into the Gulf. Clicking it opens the story of the
          Spanish ports; the ship moored just beyond it opens the same window. */}
      <BoatDock u={-0.058} v={0.862} onClick={openSpanishPorts} />
      {/* A merchant ship broken on the Gulf coast, between the settlement's dock and the
          words GULF OF MEXICO, with rocks standing round her in the shallows. */}
      <GulfWreck u={0.148} v={0.858} yaw={1.379} extraRocks onClick={openTreasure} />
      {/* Three small ships working the Gulf, riding on the swell. */}
      <GulfShip u={0.112} v={0.928} hull="#6b4a2c" stripe="#c9b183" yaw={0.62} phase={0} />
      <GulfShip u={0.130} v={0.960} hull="#9a2f2a" stripe="#d9c49a" yaw={1.35} phase={1.9} />
      <GulfShip u={0.205} v={0.982} hull="#3f4a5a" stripe="#c9b183" yaw={0.2} phase={3.4} />
      {/* Two cabins below the "French and Spanish Settlements" words on the Gulf coast. */}
      <LogCabin u={0.102} v={0.816} rot={0.3} onClick={openSettlements} />
      <LogCabin u={0.252} v={0.816} rot={-0.4} onClick={openSettlements} />
      {/* A French settlement in the Canadian interior: cabins round the flag and the lettering.
          Clicking one opens the story of the French-Canadian settlements. */}
      <LogCabin u={0.230} v={0.250} rot={0.3} onClick={openFrenchSettlements} />
      <LogCabin u={0.250} v={0.240} rot={-0.25} onClick={openFrenchSettlements} />
      <LogCabin u={0.270} v={0.225} rot={0.5} onClick={openFrenchSettlements} />
      <LogCabin u={0.300} v={0.225} rot={-0.4} onClick={openFrenchSettlements} />
      <LogCabin u={0.330} v={0.240} rot={0.2} onClick={openFrenchSettlements} />
      <LogCabin u={0.350} v={0.255} rot={0.45} onClick={openFrenchSettlements} />
      <LogCabin u={0.380} v={0.245} rot={-0.15} onClick={openFrenchSettlements} />
      <LogCabin u={0.265} v={0.310} rot={0.35} onClick={openFrenchSettlements} />
      <LogCabin u={0.300} v={0.315} rot={-0.35} onClick={openFrenchSettlements} />
      <LogCabin u={0.335} v={0.305} rot={0.15} onClick={openFrenchSettlements} />
      {/* The western clouds: a wide, regular lattice well spread so no two of them can
          merge into one blob, pushed further left than they were. The bottom-left block
          has since been moved a little further north and faded by half again. */}
      <Cloud u={-0.340} v={0.440} height={52} scale={1.1} drift={0.4} rot={0.4} seed={101} opacity={0.1125} />
      <Cloud u={-0.110} v={0.440} height={48} scale={1.25} drift={3.1} rot={4.0} seed={103} opacity={0.1125} />
      <Cloud u={-0.225} v={0.560} height={62} scale={0.9} drift={1.9} rot={2.1} seed={102} opacity={0.1125} />
      <Cloud u={0.005} v={0.560} height={66} scale={0.95} drift={2.2} rot={3.3} seed={106} opacity={0.1125} />
      <Cloud u={-0.340} v={0.560} height={70} scale={0.8} drift={4.6} rot={1.2} seed={104} opacity={0.1125} />
      <Cloud u={-0.340} v={0.640} height={50} scale={1.05} drift={0.9} rot={2.7} seed={107} opacity={0.05625} />
      <Cloud u={-0.110} v={0.640} height={58} scale={0.9} drift={3.6} rot={0.6} seed={108} opacity={0.05625} />
      <Cloud u={-0.225} v={0.760} height={58} scale={1.0} drift={5.4} rot={5.1} seed={105} opacity={0.05625} />
      <Cloud u={0.005} v={0.760} height={62} scale={0.85} drift={1.7} rot={3.8} seed={110} opacity={0.05625} />
      <Cloud u={-0.110} v={0.760} height={50} scale={1.15} drift={5.1} rot={4.5} seed={109} opacity={0.05625} />
      {/* Clouds over the Atlantic, to the right of the "ATLANTIC OCEAN" words. They are
          scattered irregularly now, pushed further out to the right, and at half the old
          opacity, so they read as thin weather over the open sea. */}
      <Cloud u={0.935} v={0.115} height={52} scale={1.1} drift={0.8} rot={1.5} seed={111} opacity={0.084375} />
      <Cloud u={1.005} v={0.235} height={58} scale={0.9} drift={2.6} rot={3.4} seed={112} opacity={0.084375} />
      <Cloud u={0.955} v={0.345} height={50} scale={1.2} drift={4.2} rot={5.6} seed={113} opacity={0.084375} />
      <Cloud u={1.040} v={0.430} height={62} scale={0.85} drift={5.8} rot={2.2} seed={114} opacity={0.084375} />
      <Cloud u={0.985} v={0.565} height={54} scale={1.05} drift={3.4} rot={0.2} seed={115} opacity={0.084375} />
      <Cloud u={1.020} v={0.690} height={58} scale={0.95} drift={1.3} rot={4.3} seed={116} opacity={0.084375} />
      <Cloud u={0.945} v={0.835} height={50} scale={1.0} drift={2.2} rot={1.9} seed={117} opacity={0.084375} />
      {/* Four more clouds on the left of that group, over the water north of the words, so
          the sky is not empty between the label and the open Atlantic. */}
      <Cloud u={0.845} v={0.145} height={50} scale={0.95} drift={1.6} rot={4.7} seed={122} opacity={0.084375} />
      <Cloud u={0.870} v={0.245} height={56} scale={1.05} drift={3.9} rot={0.8} seed={123} opacity={0.084375} />
      <Cloud u={0.855} v={0.355} height={48} scale={0.9} drift={5.1} rot={2.4} seed={124} opacity={0.084375} />
      <Cloud u={0.880} v={0.450} height={58} scale={1.0} drift={2.2} rot={5.9} seed={125} opacity={0.084375} />
      {/* Eight more of the same, way out on the far right of the Atlantic, well beyond the
          old group and well spread so they never bunch into one another. */}
      <Cloud u={1.145} v={0.135} height={54} scale={1.05} drift={1.4} rot={2.1} seed={126} opacity={0.084375} />
      <Cloud u={1.225} v={0.265} height={60} scale={0.9} drift={3.2} rot={4.6} seed={127} opacity={0.084375} />
      <Cloud u={1.150} v={0.395} height={50} scale={1.15} drift={5.0} rot={0.7} seed={128} opacity={0.084375} />
      <Cloud u={1.290} v={0.470} height={62} scale={0.85} drift={2.6} rot={3.9} seed={129} opacity={0.084375} />
      <Cloud u={1.185} v={0.600} height={52} scale={1.0} drift={4.3} rot={1.8} seed={130} opacity={0.084375} />
      <Cloud u={1.360} v={0.665} height={58} scale={1.1} drift={1.9} rot={5.4} seed={131} opacity={0.084375} />
      <Cloud u={1.215} v={0.790} height={56} scale={0.95} drift={3.7} rot={2.8} seed={132} opacity={0.084375} />
      <Cloud u={1.450} v={0.560} height={50} scale={0.9} drift={5.5} rot={0.4} seed={133} opacity={0.084375} />
      <Cloud u={1.520} v={0.330} height={58} scale={1.05} drift={2.4} rot={1.2} seed={134} opacity={0.084375} />
      {/* Four more clouds out past the right-hand edge of the sheet, on the open Atlantic,
          scattered and pushed further right, at the new lower opacity. */}
      <Cloud u={1.090} v={0.285} height={54} scale={1.0} drift={1.1} rot={0.9} seed={118} opacity={0.0421875} />
      <Cloud u={1.155} v={0.455} height={60} scale={0.9} drift={2.8} rot={2.6} seed={119} opacity={0.0421875} />
      <Cloud u={1.095} v={0.605} height={50} scale={1.05} drift={4.4} rot={4.8} seed={120} opacity={0.0421875} />
      <Cloud u={1.165} v={0.700} height={58} scale={0.95} drift={5.6} rot={1.7} seed={121} opacity={0.0421875} />
      {/* A pirate ship firing on a burning rum ship, in the water between the Bahamas
          and Cuba. Both ships sit still; only the shot and the fire move. */}
      <PirateAttack u={0.673} v={0.964} />
      {/* Cuba, drawn as an island sprite on the sea south-east of Florida. */}
      <CubaIsland u={0.635} v={0.998} />
      {/* The Bahamas: a chain of small islands, far to the east, at half the size. */}
      <BahamasIslands u={0.700} v={0.935} />
      {/* Their name, in the same italic hand as the settlements lettering. */}
      <SeaPlaceLabel x={62} z={323} text="The Bahamas" />
      {/* Cuba's name, in the same hand, just below the island. */}
      <SeaPlaceLabel x={42} z={369.5} text="Cuba" />
      {/* A boat lying just north of the Bahamas, flying a large Gadsden flag. It stays put. */}
      <GadsdenBoat u={0.719} v={0.909} />
      {/* A British flag flying over the Bahamas, waving like the rest. It sits on the island
          chain itself: the Bahamas lie at u 0.700, v 0.935, which is world x 62, z 316. */}
      <WavingFlag kind="gb" x={62} y={WATER_Y + 0.12} z={316} scale={0.9} phase={2.4} />
      {/* Two kegs of gunpowder on the western isles of the chain, left of the flag. */}
      <PowderKeg x={54.5} z={313.3} rot={0.3} />
      <PowderKeg x={57.8} z={316.2} rot={-0.5} />
      {/* A Spanish flag beside the fort, between the hurricane and the western mountains. */}
      <SpanishTerritoryLabel u={-0.205} v={0.852} onClick={openSpanishTerritory} />
      {/* A little church at the bottom-left of Pennsylvania. */}
      {/* The church at the south-west corner of Pennsylvania: Christ Church in the city,
          and the colony's religious experiment. Clicking it opens the story. */}
      <Church u={0.405} v={0.489} onClick={openPennsylvaniaReligion} />
      {/* A cattle pen west of North Carolina. */}
      <CattlePen u={0.385} v={0.638} />
      {/* Indigo in place of the old South Carolina house, a little to the left. */}
      <CropField u={0.339} v={0.690} rows={3} cols={6} kind="indigo" />
      {/* Georgia: indigo above and to the left of the cotton. */}
      <CropField u={0.349} v={0.7645} rows={5} cols={7} kind="indigo" />
      {/* Georgia: cotton, moved down and to the right. */}
      <CropField u={0.382} v={0.786} rows={5} cols={7} kind="cotton" />
      {/* Rice in the flooded bottom of South Carolina. */}
      <CropField u={0.445} v={0.724} rows={3} cols={5} kind="rice" />
      {/* The Grand Union flag, above and to the right of the Pennsylvania name. Clicking it
          opens the same sheet the menu's flag opens. */}
      <WavingFlag
        kind="grandunion" x={24} y={heightAtXZ(24, -22)} z={-22} scale={1.5} poleScale={0.51} phase={1.7}
        onClick={(e) => { e.stopPropagation(); openFlagSheet() }}
        onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = 'auto' }}
      />


      {/* A lumber yard and a stack of logs at the bottom of New Hampshire. */}
      <LumberYard u={0.656} v={0.360} rot={0.25 + Math.PI / 3} />
      {/* Two humpback whales swimming in the Atlantic, east of Massachusetts, past the boats. */}
      <HumpbackWhale u={0.916} v={0.3195} scale={0.5} yaw={0.5} radius={10} speed={0.05} phase={0} />
      <HumpbackWhale u={0.956} v={0.3465} scale={0.41} yaw={-0.7} radius={7} speed={0.038} phase={2.4} />
      {/* A third whale, further out to sea and a little smaller. Clicking it opens the
          same story about whaling. */}
      <HumpbackWhale u={0.870} v={0.3450} scale={0.44} yaw={2.2} radius={8} speed={0.042} phase={4.3} />
      {/* The magazine yard at the bottom of New Jersey: a stack of rifles and a stack of
          field guns, side by side. */}
      <ArmsStore u={0.6450} v={0.4785} rot={-0.9217} onClick={openNewJersey} />
      {/* A denser wheat field in the south-east of New York, where New York, New Jersey and
          Connecticut meet. */}
      {/* The wheat in the Hudson valley, in New York. Clicking it opens the same story. */}
      <CropField u={0.632} v={0.419} rows={4} cols={6} kind="wheat" spacing={1.7} opens={openNewYork} />
      {/* To the right of the church in Pennsylvania: a pen of dairy cows and a small corn patch. */}
      {/* The livestock pen in Pennsylvania: the colony's cattle, chickens and pigs.
          Clicking it opens the story of the colony's economy. */}
      <DairyPen u={0.452} v={0.483} rot={0.12} scale={0.85} chickens={3} pigs={2} spotted={false} onClick={openPennsylvania} />
      {/* A crop of tobacco just under the Maryland colony flag, planted thick. Clicking it
          opens the story of Maryland's plantations, ironworks and trade in 1776. */}
      <CropField u={0.4508} v={0.5125} rows={3} cols={5} kind="tobacco" spacing={1.7} opens={openMarylandEconomy} />
      {/* A pen of cows to the right of the crop in Virginia. */}
      <DairyPen u={0.516} v={0.583} rot={-0.2} chickens={4} pigs={2} spotted={false} />
      {/* A small tobacco plantation in the bottom-right of North Carolina. */}
      <CropField u={0.558} v={0.660} rows={3} cols={6} kind="tobacco" anchor="se" />
    </group>
  )
}
