import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { M } from './materials'

export const GIFT_W = 0.46
const H = 0.34
const LID_H = 0.12
const LID_W = 0.5
const RW = 0.09

const goldGlow = new THREE.MeshBasicMaterial({
  color: new THREE.Color('#ffc861').multiplyScalar(1.3),
  transparent: true,
  opacity: 0,
  toneMapped: false,
  depthWrite: false,
})

export interface OpenRef {
  current: number
}

/** Red satin box with gold ribbons. `openRef.current` (0..1) drives the lid pop / ribbon untie. */
export function GiftBox({ openRef }: { openRef?: OpenRef }) {
  const lid = useRef<THREE.Group>(null)
  const bow = useRef<THREE.Group>(null)
  const flaps = useRef<THREE.Group[]>([])
  const glow = useRef<THREE.Mesh>(null)
  const prev = useRef(-1)
  const glowMat = useMemo(() => goldGlow.clone(), [])

  useFrame(() => {
    const o = openRef?.current ?? 0
    if (o === prev.current) return
    prev.current = o
    if (lid.current) {
      lid.current.position.set(-o * 0.2, H + o * 0.7, o * 0.04)
      lid.current.rotation.set(-o * 0.3, o * 0.4, o * 0.6)
    }
    if (bow.current) {
      const s = Math.max(0.0001, 1 - o * 1.3)
      bow.current.scale.setScalar(s)
      bow.current.rotation.y = o * 5
    }
    flaps.current.forEach((f, i) => {
      if (!f) return
      f.visible = o > 0.02
      const a = o * 1.3
      if (i === 0) f.rotation.x = a
      if (i === 1) f.rotation.x = -a
      if (i === 2) f.rotation.z = -a
      if (i === 3) f.rotation.z = a
    })
    if (glow.current) {
      glow.current.visible = o > 0.01
      glowMat.opacity = Math.min(1, o * 1.4)
    }
  })

  const setFlap = (i: number) => (el: THREE.Group | null) => {
    if (el) flaps.current[i] = el
  }

  return (
    <group>
      <mesh position={[0, H / 2, 0]} material={M.red} castShadow>
        <boxGeometry args={[GIFT_W, H, GIFT_W]} />
      </mesh>
      {/* ribbon bands on the sides */}
      <mesh position={[0, H / 2, GIFT_W / 2 + 0.003]} material={M.gold}>
        <boxGeometry args={[RW, H, 0.008]} />
      </mesh>
      <mesh position={[0, H / 2, -GIFT_W / 2 - 0.003]} material={M.gold}>
        <boxGeometry args={[RW, H, 0.008]} />
      </mesh>
      <mesh position={[GIFT_W / 2 + 0.003, H / 2, 0]} material={M.gold}>
        <boxGeometry args={[0.008, H, RW]} />
      </mesh>
      <mesh position={[-GIFT_W / 2 - 0.003, H / 2, 0]} material={M.gold}>
        <boxGeometry args={[0.008, H, RW]} />
      </mesh>
      <mesh ref={glow} position={[0, H + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glowMat} visible={false}>
        <planeGeometry args={[GIFT_W - 0.04, GIFT_W - 0.04]} />
      </mesh>
      {/* untied ribbon ends */}
      <group ref={setFlap(0)} position={[0, H, GIFT_W / 2]} visible={false}>
        <mesh position={[0, 0.006, 0.14]} material={M.gold}>
          <boxGeometry args={[RW, 0.012, 0.28]} />
        </mesh>
      </group>
      <group ref={setFlap(1)} position={[0, H, -GIFT_W / 2]} visible={false}>
        <mesh position={[0, 0.006, -0.14]} material={M.gold}>
          <boxGeometry args={[RW, 0.012, 0.28]} />
        </mesh>
      </group>
      <group ref={setFlap(2)} position={[GIFT_W / 2, H, 0]} visible={false}>
        <mesh position={[0.14, 0.006, 0]} material={M.gold}>
          <boxGeometry args={[0.28, 0.012, RW]} />
        </mesh>
      </group>
      <group ref={setFlap(3)} position={[-GIFT_W / 2, H, 0]} visible={false}>
        <mesh position={[-0.14, 0.006, 0]} material={M.gold}>
          <boxGeometry args={[0.28, 0.012, RW]} />
        </mesh>
      </group>

      <group ref={lid} position={[0, H, 0]}>
        <mesh position={[0, LID_H / 2, 0]} material={M.red} castShadow>
          <boxGeometry args={[LID_W, LID_H, LID_W]} />
        </mesh>
        <mesh position={[0, LID_H / 2, 0]} material={M.gold}>
          <boxGeometry args={[RW, LID_H + 0.006, LID_W + 0.008]} />
        </mesh>
        <mesh position={[0, LID_H / 2, 0]} material={M.gold}>
          <boxGeometry args={[LID_W + 0.008, LID_H + 0.004, RW]} />
        </mesh>
        <group ref={bow} position={[0, LID_H + 0.01, 0]}>
          {[0, Math.PI / 2].map((r) => (
            <group key={r} rotation={[0, r, 0]}>
              <mesh position={[0.075, 0.06, 0]} rotation={[0, 0, 0.35]} scale={[0.8, 1.2, 0.8]} material={M.gold}>
                <torusGeometry args={[0.065, 0.02, 6, 10]} />
              </mesh>
              <mesh position={[-0.075, 0.06, 0]} rotation={[0, 0, -0.35]} scale={[0.8, 1.2, 0.8]} material={M.gold}>
                <torusGeometry args={[0.065, 0.02, 6, 10]} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.035, 0]} material={M.gold}>
            <sphereGeometry args={[0.04, 8, 6]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
