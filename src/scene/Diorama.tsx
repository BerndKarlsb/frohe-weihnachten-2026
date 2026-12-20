import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useGame } from '../store'
import { runtime } from '../runtime'
import { GiftBox } from './GiftBox'
import { Terrain } from './Terrain'
import { Bakery, ClockTower, Gazebo } from './Buildings'
import { Bench, ChristmasTree, Fence, Lamp, Pine, Sleigh } from './Props'
import { M, glowTex, poolTex } from './materials'
import { SPOTS, faceCenter, snowHeight } from './world'
import { VillageCharacters } from './VillageCharacters'
import { ReindeerDog } from './ReindeerDog'

const SLEIGH_X = -0.64
const SLEIGH_Z = 4.06
const SLEIGH_ROTATION = -1.73
const SLEIGH_SCALE = 1.25
const DOG_AHEAD = 1.08
// A little to the right of dead-centre so he clears the small pine in front.
const DOG_SIDE = 0.4
const DOG_X =
  SLEIGH_X + Math.sin(SLEIGH_ROTATION) * DOG_AHEAD + Math.cos(SLEIGH_ROTATION) * DOG_SIDE
const DOG_Z =
  SLEIGH_Z + Math.cos(SLEIGH_ROTATION) * DOG_AHEAD - Math.sin(SLEIGH_ROTATION) * DOG_SIDE

const LAMPS: [number, number][] = [
  [1.1, 1.75],
  [-0.6, -3.1],
  [-4.0, -0.2],
  [3.9, -1.9],
  [-1.6, 3.0],
]

/** World position of a point given in a building's local frame (front = +z). */
function pool(bx: number, bz: number, rot: number, lx: number, lz: number, scale = 1) {
  const s = Math.sin(rot)
  const c = Math.cos(rot)
  return { x: bx + (lx * c + lz * s) * scale, z: bz + (-lx * s + lz * c) * scale, rot }
}

function GlowPool({ x, z, sx, sz, rot = 0, opacity = 0.5 }: { x: number; z: number; sx: number; sz: number; rot?: number; opacity?: number }) {
  return (
    <group position={[x, snowHeight(x, z) + 0.1, z]} rotation={[0, rot, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[sx, sz, 1]} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial attach="material" map={poolTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={opacity} toneMapped={false} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
    </group>
  )
}

const at = (x: number, z: number, dy = -0.02): [number, number, number] => [x, snowHeight(x, z) + dy, z]

function Gift({ index }: { index: number }) {
  const outer = useRef<THREE.Group>(null)
  const hit = useRef<THREE.Mesh>(null)
  const sc = useRef(1)
  const spot = SPOTS[index]

  useEffect(() => {
    const g = outer.current!
    const h = hit.current!
    h.userData.spot = index
    runtime.gifts.set(index, g)
    runtime.hitboxes.set(index, h)
    return () => {
      runtime.gifts.delete(index)
      runtime.hitboxes.delete(index)
    }
  }, [index])

  useFrame(({ clock }, dt) => {
    const s = useGame.getState()
    const present = !s.opened.includes(index) && s.active?.spot !== index
    const g = outer.current!
    if (!present) sc.current = 0
    else sc.current = THREE.MathUtils.damp(sc.current, 1, 7, dt)
    const t = clock.elapsedTime
    const waiting = present && (s.phase === 'LANDING' || s.phase === 'INTRO' || s.phase === 'SEARCHING')
    if (waiting) {
      // A soft little hover-and-sway so every gift feels alive, with its own rhythm.
      const lift = 0.5 + 0.5 * Math.sin(t * 2.45 + index * 1.37)
      g.position.y = spot.y + lift * 0.045
      g.rotation.set(
        Math.sin(t * 2.05 + index * 1.9) * 0.035,
        spot.rot + Math.sin(t * 1.65 + index * 1.21) * 0.14,
        Math.sin(t * 3.1 + index * 1.7) * 0.055,
      )
    } else if (!present) {
      g.position.y = spot.y
      g.rotation.set(0, spot.rot, 0)
    }
    const pulse = s.phase === 'LANDING' || s.phase === 'INTRO' || s.phase === 'SEARCHING' ? 1 + 0.075 * Math.sin(t * 3.15 + index * 1.7) : 1
    g.visible = sc.current > 0.01
    g.scale.setScalar(Math.max(0.0001, sc.current * pulse * 0.55))
  })

  return (
    <group ref={outer} position={[spot.x, spot.y, spot.z]} rotation={[0, spot.rot, 0]} userData={{ skipOcclusion: true }}>
      <GiftBox />
      <mesh ref={hit} position={[0, 0.25, 0]} visible={false}>
        <sphereGeometry args={[0.3, 6, 4]} />
      </mesh>
    </group>
  )
}

function Marker({ index }: { index: number }) {
  const g = useRef<THREE.Group>(null)
  const spot = SPOTS[index]
  useFrame(({ clock }, dt) => {
    const opened = useGame.getState().opened.includes(index)
    const target = opened ? 1 : 0
    const cur = g.current!.userData.k ?? 0
    const k = THREE.MathUtils.damp(cur, target, 6, dt)
    g.current!.userData.k = k
    g.current!.visible = k > 0.01
    const t = clock.elapsedTime
    g.current!.scale.setScalar(k * (1 + 0.12 * Math.sin(t * 3 + index)))
    g.current!.rotation.y = t * 0.8
  })
  return (
    <group ref={g} position={[spot.x, spot.y + 0.27, spot.z]} visible={false} userData={{ skipOcclusion: true }}>
      <mesh material={M.fairy}>
        <octahedronGeometry args={[0.12, 0]} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 4]} material={M.fairy} scale={[0.5, 0.5, 0.5]}>
        <octahedronGeometry args={[0.12, 0]} />
      </mesh>
      <sprite scale={[0.8, 0.8, 0.8]}>
        <spriteMaterial map={glowTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.9} />
      </sprite>
    </group>
  )
}

export function Diorama({ boxCount }: { boxCount: number }) {
  const group = useRef<THREE.Group>(null)

  useEffect(() => {
    const g = group.current!
    runtime.diorama = g
    g.traverse((o) => {
      if (o instanceof THREE.Mesh && !(o.material as THREE.Material).transparent) {
        o.receiveShadow = o.receiveShadow || o.castShadow
      }
    })
    return () => {
      runtime.diorama = null
    }
  }, [])

  const idx = Array.from({ length: boxCount }, (_, i) => i)

  return (
    <group ref={group}>
      <Terrain />
      <ChristmasTree position={at(0, 0)} />
      <ClockTower position={at(2.4, -2.1)} rotation={faceCenter(2.4, -2.1)} />
      <Bakery position={at(2.7, 1.5)} rotation={faceCenter(2.7, 1.5)} />
      <Gazebo position={[-2.5, snowHeight(-2.5, 1.7) - 0.02, 1.7]} rotation={faceCenter(-2.5, 1.7)} />
      <Sleigh position={at(SLEIGH_X, SLEIGH_Z)} rotation={SLEIGH_ROTATION} scale={SLEIGH_SCALE} />
      {/* Reindeer dog waiting just ahead of the sleigh, facing the same way. */}
      <group position={[DOG_X, snowHeight(DOG_X, DOG_Z) + 0.005, DOG_Z]} rotation={[0, SLEIGH_ROTATION, 0]}>
        <ReindeerDog />
      </group>

      <Pine position={at(-3.4, 2.7)} scale={0.95} seed={1} />
      <Pine position={at(-2.9, 3.25)} scale={0.7} seed={9} />
      <Pine position={at(3.2, 3.0)} scale={0.8} seed={2} />
      <Pine position={at(0.1, -3.8)} scale={1.15} seed={3} />
      <Pine position={at(-0.9, -3.75)} scale={0.8} seed={4} />
      <Pine position={at(4.15, -1.05)} scale={0.85} seed={5} />
      <Pine position={at(-3.3, -2.9)} scale={0.9} seed={6} />
      <Pine position={at(1.2, -3.55)} scale={0.7} seed={7} />
      <Pine position={at(-2.06, 3.47)} scale={0.75} seed={8} />
      <Pine position={at(2.1, 3.7)} scale={0.65} seed={10} />
      <Pine position={at(-4.15, 0.5)} scale={0.7} seed={11} />

      <Lamp position={at(1.1, 1.75)} />
      <Lamp position={at(-0.6, -3.1)} />
      <Lamp position={at(-4.0, -0.2)} />
      <Lamp position={at(3.9, -1.9)} />
      <Lamp position={at(-1.6, 3.0)} />

      <Bench position={at(-2.2, -3.15)} rotY={faceCenter(-2.2, -3.15)} />

      <Fence from={[-3.75, 0.1]} to={[-3.2, 1.2]} y={snowHeight(-3.5, 0.5) - 0.02} />
      <Fence from={[0.5, 3.15]} to={[1.7, 3.0]} y={snowHeight(1.0, 3.1) - 0.02} />
      <Fence from={[-3.0, -3.3]} to={[-1.6, -3.7]} y={snowHeight(-2.0, -3.5) - 0.02} />
      <Fence from={[3.9, 0.3]} to={[3.9, -0.6]} y={snowHeight(3.9, 0) - 0.02} />

      {/* warm light pooling on the snow */}
      {LAMPS.map(([x, z], i) => (
        <GlowPool key={`l${i}`} x={x} z={z} sx={2.6} sz={2.6} opacity={0.55} />
      ))}
      <GlowPool x={0} z={0.4} sx={5} sz={5} opacity={0.28} />
      <GlowPool {...pool(2.7, 1.5, faceCenter(2.7, 1.5), -0.2, 1.9, 1.1)} sx={3.4} sz={2.2} opacity={0.55} />
      <GlowPool {...pool(2.4, -2.1, faceCenter(2.4, -2.1), 0, 1.3, 1.0)} sx={2.2} sz={2.2} opacity={0.5} />
      <GlowPool {...pool(-2.5, 1.7, faceCenter(-2.5, 1.7), 0, 0.5, 1.1)} sx={3.4} sz={3.4} opacity={0.4} />

      <VillageCharacters />

      {idx.map((i) => (
        <Gift key={i} index={i} />
      ))}
      {idx.map((i) => (
        <Marker key={`m${i}`} index={i} />
      ))}
    </group>
  )
}
