// A small colonial state house at each colony capital. Philadelphia (Independence
// Hall, where the Committee of Five sits) is grander, with a gold bell tower.
import * as THREE from 'three'
import { useMemo } from 'react'
import { heightAtXZ } from './terrain'
import { getLayout, houseSizeMul } from './labelLayout'
import { useColonyStore } from './colonyStore'

/** Houses are double the earlier size (1.18 -> 2.36) so they read at the scale of the map. */
const HOUSE_SCALE = 2.36
const WALL = new THREE.MeshStandardMaterial({ color: '#efe4c8', roughness: 0.85 })
const ROOF = new THREE.MeshStandardMaterial({ color: '#3a2a22', roughness: 0.8 })
const BRICK = new THREE.MeshStandardMaterial({ color: '#8a4b38', roughness: 0.9 })
const GOLD = new THREE.MeshStandardMaterial({ color: '#d9a82a', roughness: 0.35, metalness: 0.6 })

/** A pitched roof: a triangular prism along X, base on y = 0. */
function roofGeometry(w: number, d: number, h: number) {
  const shape = new THREE.Shape()
  shape.moveTo(-d / 2, 0); shape.lineTo(d / 2, 0); shape.lineTo(0, h); shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false })
  g.translate(0, 0, -w / 2)
  g.rotateY(Math.PI / 2) // extrude axis -> X
  return g
}

function StateHouse({ name, position, grand, mul }: { name: string; position: [number, number, number]; grand: boolean; mul: number }) {
  // Clicking a state house opens that colony's delegate panel.
  const selectColonyByName = useColonyStore((s) => s.selectColonyByName)
  const click = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    selectColonyByName(name)
  }
  const over = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    document.body.style.cursor = 'pointer'
  }
  const out = () => { document.body.style.cursor = 'auto' }
  const s = (grand ? 1.3 : 1) * HOUSE_SCALE * mul
  const w = 3.0 * s, d = 1.8 * s, wallH = 1.3 * s, roofH = 0.8 * s
  const roofGeo = useMemo(() => roofGeometry(w + 0.3, d + 0.3, roofH), [w, d, roofH])
  return (
    <group position={position}>
      <mesh position={[0, wallH / 2, 0]} material={WALL} castShadow receiveShadow onClick={click} onPointerOver={over} onPointerOut={out}>
        <boxGeometry args={[w, wallH, d]} />
      </mesh>
      <mesh position={[0, wallH, 0]} geometry={roofGeo} material={ROOF} castShadow onClick={click} onPointerOver={over} onPointerOut={out} />
      {/* chimney */}
      <mesh position={[w * 0.33, wallH + roofH * 0.55, 0]} material={BRICK} castShadow>
        <boxGeometry args={[0.28 * s, 0.9 * s, 0.28 * s]} />
      </mesh>
      {/* cupola / bell tower */}
      <mesh position={[0, wallH + roofH + 0.3 * s, 0]} material={WALL} castShadow>
        <boxGeometry args={[0.55 * s, 0.6 * s, 0.55 * s]} />
      </mesh>
      <mesh position={[0, wallH + roofH + 0.6 * s + 0.4 * s, 0]} material={grand ? GOLD : ROOF} castShadow>
        <coneGeometry args={[0.46 * s, 0.8 * s, 4]} />
      </mesh>
      {grand && (
        <>
          {/* extra gold-capped bell stage so Independence Hall reads from afar */}
          <mesh position={[0, wallH + roofH + 1.25 * s + 0.45, 0]} material={GOLD} castShadow>
            <sphereGeometry args={[0.18 * s, 8, 6]} />
          </mesh>
          <mesh position={[0, wallH + roofH + 0.9 * s + 0.9, 0]} material={GOLD} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.6, 5]} />
          </mesh>
        </>
      )}
    </group>
  )
}

export default function StateHouses() {
  // The layout already keeps each house clear of its colony's title (see labelLayout.ts).
  // The aspect callback is only consulted on the first call; MapLabels normally primes it.
  const houses = useMemo(() => getLayout(() => 6).houses.map((h) => ({
    name: h.name, grand: h.grand, mul: houseSizeMul(h.name), pos: [h.x, heightAtXZ(h.x, h.z) - 0.05, h.z] as [number, number, number],
  })), [])
  return (
    <group>
      {houses.map((h) => <StateHouse key={h.name} name={h.name} position={h.pos} grand={h.grand} mul={h.mul} />)}
    </group>
  )
}
