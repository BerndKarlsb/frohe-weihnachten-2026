import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { M, glowTex } from './materials'
import { jaggedTier, mound } from './snow'
import { mulberry } from './world'

type V3 = [number, number, number]

const moundGeo = mound(3)
const clumpGeo = new THREE.IcosahedronGeometry(1, 1)
const TWINKLE_BASE = 1.25

export function SnowMound({
  position,
  scale = [0.3, 0.12, 0.3],
  seed = 1,
  rotY = 0,
  material = M.snowS,
  castShadow = false,
}: {
  position: V3
  scale?: V3
  seed?: number
  rotY?: number
  material?: THREE.Material
  castShadow?: boolean
}) {
  return <mesh position={position} scale={scale} rotation={[0, rotY, 0]} geometry={moundGeo} material={material} castShadow={castShadow} receiveShadow />
}

/** Instanced snow clumps (e.g. on branch tips). */
function Clumps({ items }: { items: { p: THREE.Vector3; s: number }[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    items.forEach((it, i) => {
      m.compose(it.p, q, new THREE.Vector3(it.s * 1.34, it.s * 0.5, it.s))
      ref.current!.setMatrixAt(i, m)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [items])
  return <instancedMesh ref={ref} args={[clumpGeo, M.snowS, items.length]} />
}

// ---------- Christmas tree ----------
const TREE_TIERS = [
  { y: 0.56, R: 1.62, H: 1.05 },
  { y: 1.05, R: 1.45, H: 1.02 },
  { y: 1.51, R: 1.28, H: 0.98 },
  { y: 1.95, R: 1.11, H: 0.94 },
  { y: 2.37, R: 0.94, H: 0.9 },
  { y: 2.76, R: 0.76, H: 0.86 },
  { y: 3.1, R: 0.58, H: 0.8 },
  { y: 3.36, R: 0.4, H: 0.72 },
]

function useTreeData() {
  return useMemo(() => {
    const rnd = mulberry(77)
    const tiers = TREE_TIERS.map((t, i) => {
      const n = Math.max(6, 11 - i)
      const main = jaggedTier(t.R, t.H, n, 0.16 - i * 0.012, 0.66, i * 0.4)
      const cap = jaggedTier(t.R * 0.53, t.H * 0.48, n, 0.055, 0.8, i * 0.4).geo
      return { ...t, geo: main.geo, cap, tips: main.tips }
    })
    const clumps: { p: THREE.Vector3; s: number }[] = []
    const ornaments: { p: THREE.Vector3; c: string; s: number }[] = []
    tiers.forEach((t, ti) => {
      t.tips.forEach((tip, k) => {
        clumps.push({ p: new THREE.Vector3(tip.x * 0.9, t.y + tip.y + 0.05, tip.z * 0.9), s: (0.055 + rnd() * 0.044) * (0.7 + t.R / 3) })
        if (ti < 5 && rnd() > 0.55) {
          ornaments.push({ p: new THREE.Vector3(tip.x * 0.8, t.y + tip.y - 0.06, tip.z * 0.8), c: ['#d8272d', '#f0c04a', '#e8e8f0', '#3b7ddd'][(ornaments.length + k) % 4], s: 0.065 + rnd() * 0.03 })
        }
      })
    })
    const beads: THREE.Vector3[] = []
    const N = 94
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N
      const y = 0.82 + t * 3.0
      const env = 1.58 * (1 - (y - 0.56) / 3.6) + 0.055
      const a = t * Math.PI * 2 * 4.55
      beads.push(new THREE.Vector3(Math.cos(a) * (env * 1.02 + 0.04), y, Math.sin(a) * (env * 1.02 + 0.04)))
    }
    const wire = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beads, false, 'centripetal'), beads.length * 3, 0.015, 5, false)
    return { tiers, clumps, ornaments, beads, wire }
  }, [])
}

function Star() {
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2
      const r = i % 2 ? 0.07 : 0.17
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false })
    g.translate(0, 0, -0.03)
    return g
  }, [])
  return <mesh geometry={geo} material={M.fairy} />
}

export function ChristmasTree({ position }: { position: V3 }) {
  const { tiers, clumps, ornaments, beads, wire } = useTreeData()
  const beadsRef = useRef<THREE.InstancedMesh>(null)
  const ornRef = useRef<THREE.InstancedMesh>(null)
  const twinkleColor = useMemo(() => new THREE.Color(), [])
  const twinkles = useMemo(() => {
    const rnd = mulberry(4217)
    return beads.map(() => {
      const period = 9.5 + rnd() * 13.5
      return {
        period,
        duration: 2 + rnd() * 2.4,
        offset: rnd() * period,
        strength: 0.3 + rnd() * 0.36,
      }
    })
  }, [beads])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const tint = new THREE.Color()
    beads.forEach((p, i) => {
      m.makeTranslation(p.x, p.y, p.z)
      beadsRef.current!.setMatrixAt(i, m)
      beadsRef.current!.setColorAt(i, tint.setScalar(TWINKLE_BASE))
    })
    beadsRef.current!.instanceMatrix.needsUpdate = true
    beadsRef.current!.instanceColor!.needsUpdate = true
    ornaments.forEach((o, i) => {
      m.compose(o.p, new THREE.Quaternion(), new THREE.Vector3(o.s, o.s, o.s))
      ornRef.current!.setMatrixAt(i, m)
      ornRef.current!.setColorAt(i, new THREE.Color(o.c))
    })
    ornRef.current!.instanceMatrix.needsUpdate = true
    ornRef.current!.instanceColor!.needsUpdate = true
  }, [beads, ornaments])

  useFrame(({ clock }) => {
    const mesh = beadsRef.current
    if (!mesh?.instanceColor) return
    const t = clock.elapsedTime
    for (let i = 0; i < twinkles.length; i++) {
      const tw = twinkles[i]
      // One short, soft swell per bulb per cycle; independent offsets make the
      // string wake up a few individual lights at a time rather than as a wave.
      const u = ((t + tw.offset) % tw.period) / tw.duration
      const glow = u < 1 ? Math.sin(Math.PI * u) ** 2 : 0
      mesh.setColorAt(i, twinkleColor.setScalar(TWINKLE_BASE + glow * tw.strength))
    }
    mesh.instanceColor.needsUpdate = true
  })

  return (
    <group position={position}>
      <mesh position={[0, 0.35, 0]} material={M.trunk} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 0.8, 7]} />
      </mesh>
      {tiers.map((t, i) => (
        <group key={i} position={[0, t.y, 0]}>
          <mesh geometry={t.geo} material={i % 2 ? M.pineLight : M.pine} castShadow />
          <mesh geometry={t.cap} material={M.snowS} position={[0, t.H * 0.52 + 0.025, 0]} scale={[1.04, 1, 1.04]} receiveShadow />
        </group>
      ))}
      <Clumps items={clumps} />
      <mesh geometry={wire} material={M.cable} />
      <instancedMesh ref={beadsRef} args={[undefined, undefined, beads.length]}>
        <sphereGeometry args={[0.037, 6, 4]} />
        <meshBasicMaterial color="#ffd486" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={ornRef} args={[undefined, undefined, ornaments.length]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial roughness={0.2} metalness={0.55} />
      </instancedMesh>
      <group position={[0, 4.17, 0]}>
        <Star />
        <sprite scale={[1.05, 1.05, 1.05]}>
          <spriteMaterial map={glowTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.7} />
        </sprite>
      </group>
      <pointLight position={[0, 1.7, 1.2]} color="#ffc873" intensity={2.35} distance={4.8} decay={2} />
    </group>
  )
}

// ---------- small pines ----------
const PINE_TIERS = [
  { y: 0.22, R: 0.52, H: 0.52 },
  { y: 0.47, R: 0.42, H: 0.5 },
  { y: 0.72, R: 0.31, H: 0.46 },
  { y: 0.94, R: 0.2, H: 0.4 },
]
const PINE_GEO = PINE_TIERS.map((t, i) => {
  const j = jaggedTier(t.R, t.H, 7, 0.07, 0.68, i)
  return { ...t, geo: j.geo, cap: jaggedTier(t.R * 0.54, t.H * 0.49, 7, 0.04, 0.8, i).geo }
})

export function Pine({ position, scale = 1, seed = 0 }: { position: V3; scale?: number; seed?: number }) {
  return (
    <group position={position} scale={scale} rotation={[0, seed * 1.7, 0]}>
      <mesh position={[0, 0.14, 0]} material={M.trunk} castShadow>
        <cylinderGeometry args={[0.06, 0.09, 0.3, 5]} />
      </mesh>
      {PINE_GEO.map((t, i) => (
        <group key={i} position={[0, t.y, 0]}>
          <mesh geometry={t.geo} material={i % 2 ? M.pineLight : M.pine} castShadow />
          <mesh geometry={t.cap} material={M.snowS} position={[0, t.H * 0.52 + 0.015, 0]} scale={[1.05, 1, 1.05]} receiveShadow />
        </group>
      ))}
      <SnowMound position={[0, 0.0, 0]} scale={[0.42, 0.1, 0.42]} seed={seed} />
    </group>
  )
}

// ---------- lamp ----------
export function Lamp({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.05, 0]} material={M.iron}>
        <cylinderGeometry args={[0.07, 0.12, 0.1, 6]} />
      </mesh>
      <mesh position={[0, 0.55, 0]} material={M.iron} castShadow>
        <cylinderGeometry args={[0.022, 0.034, 1.0, 6]} />
      </mesh>
      <mesh position={[0, 0.3, 0]} material={M.iron}>
        <cylinderGeometry args={[0.05, 0.05, 0.05, 6]} />
      </mesh>
      <mesh position={[0, 1.05, 0]} material={M.iron}>
        <cylinderGeometry args={[0.06, 0.03, 0.08, 6]} />
      </mesh>
      <group position={[0, 1.2, 0]}>
        <mesh material={M.lantern}>
          <boxGeometry args={[0.13, 0.2, 0.13]} />
        </mesh>
        {[
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x * 0.07, 0, z * 0.07]} material={M.iron}>
            <boxGeometry args={[0.022, 0.22, 0.022]} />
          </mesh>
        ))}
        <mesh position={[0, -0.11, 0]} material={M.iron}>
          <boxGeometry args={[0.17, 0.025, 0.17]} />
        </mesh>
        <mesh position={[0, 0.17, 0]} rotation={[0, Math.PI / 4, 0]} material={M.iron}>
          <coneGeometry args={[0.16, 0.12, 4]} />
        </mesh>
        <SnowMound position={[0, 0.2, 0]} scale={[0.1, 0.045, 0.1]} seed={2} />
        <mesh position={[0, 0.26, 0]} material={M.iron}>
          <sphereGeometry args={[0.022, 6, 4]} />
        </mesh>
        <sprite scale={[0.95, 0.95, 0.95]}>
          <spriteMaterial map={glowTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.64} />
        </sprite>
      </group>
      <SnowMound position={[0, 0.0, 0]} scale={[0.22, 0.06, 0.22]} seed={5} />
    </group>
  )
}

// ---------- fence ----------
export function Fence({ from, to, y }: { from: [number, number]; to: [number, number]; y: number }) {
  const { len, angle, posts } = useMemo(() => {
    const dx = to[0] - from[0]
    const dz = to[1] - from[1]
    const len = Math.hypot(dx, dz)
    return { len, angle: Math.atan2(dx, dz), posts: Math.max(2, Math.round(len / 0.42) + 1) }
  }, [from, to])
  return (
    <group position={[from[0], y, from[1]]} rotation={[0, angle, 0]}>
      {Array.from({ length: posts }, (_, i) => (
        <group key={i} position={[0, 0, (i / (posts - 1)) * len]}>
          <mesh position={[0, 0.2, 0]} material={M.wood} castShadow>
            <boxGeometry args={[0.075, 0.4, 0.075]} />
          </mesh>
          <mesh position={[0, 0.41, 0]} rotation={[0, Math.PI / 4, 0]} material={M.wood}>
            <coneGeometry args={[0.065, 0.07, 4]} />
          </mesh>
          <SnowMound position={[0, 0.43, 0]} scale={[0.07, 0.04, 0.07]} seed={i} />
          <SnowMound position={[0, 0.0, 0]} scale={[0.14, 0.06, 0.14]} seed={i + 3} />
        </group>
      ))}
      {[0.14, 0.29].map((h) => (
        <group key={h}>
          <mesh position={[0, h, len / 2]} material={M.woodLight}>
            <boxGeometry args={[0.045, 0.05, len]} />
          </mesh>
          <mesh position={[0, h + 0.035, len / 2]} material={M.snowS}>
            <boxGeometry args={[0.05, 0.025, len * 0.94]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// ---------- sleigh ----------
export function Sleigh({ position, rotation = 0, scale = 1 }: { position: V3; rotation?: number; scale?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      {[-0.19, 0.19].map((x) => (
        <group key={x} position={[x, 0.05, 0]}>
          <mesh material={M.gold}>
            <boxGeometry args={[0.035, 0.035, 0.9]} />
          </mesh>
          <mesh position={[0, 0.1, 0.5]} rotation={[0, Math.PI / 2, 0]} material={M.gold}>
            <torusGeometry args={[0.1, 0.018, 5, 8, Math.PI]} />
          </mesh>
          <mesh position={[0, 0.07, 0.25]} material={M.woodDark}>
            <boxGeometry args={[0.035, 0.12, 0.05]} />
          </mesh>
          <mesh position={[0, 0.07, -0.25]} material={M.woodDark}>
            <boxGeometry args={[0.035, 0.12, 0.05]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.17, 0]} material={M.woodDark} castShadow>
        <boxGeometry args={[0.44, 0.07, 0.86]} />
      </mesh>
      {[-0.22, 0.22].map((x) => (
        <mesh key={x} position={[x, 0.27, -0.03]} rotation={[0, 0, x > 0 ? -0.18 : 0.18]} material={M.wood} castShadow>
          <boxGeometry args={[0.045, 0.24, 0.8]} />
        </mesh>
      ))}
      <mesh position={[0, 0.28, 0.43]} rotation={[0.5, 0, 0]} material={M.woodLight}>
        <boxGeometry args={[0.46, 0.22, 0.05]} />
      </mesh>
      <mesh position={[0, 0.44, 0.5]} rotation={[0, Math.PI / 2, 0]} material={M.gold}>
        <torusGeometry args={[0.1, 0.02, 5, 8, Math.PI]} />
      </mesh>
      <mesh position={[0, 0.4, -0.4]} rotation={[-0.25, 0, 0]} material={M.woodDark}>
        <boxGeometry args={[0.46, 0.34, 0.06]} />
      </mesh>
      <mesh position={[0, 0.58, -0.42]} rotation={[-0.25, 0, 0]} material={M.gold}>
        <boxGeometry args={[0.48, 0.03, 0.07]} />
      </mesh>
      <mesh position={[0, 0.36, 0]} material={M.gold}>
        <boxGeometry args={[0.54, 0.02, 0.02]} />
      </mesh>
      <mesh position={[0, 0.225, -0.03]} material={M.red}>
        <boxGeometry args={[0.36, 0.045, 0.56]} />
      </mesh>
      <SnowMound position={[0, 0.2, 0]} scale={[0.2, 0.08, 0.38]} seed={4} />
      <SnowMound position={[-0.22, 0.36, 0.1]} scale={[0.06, 0.03, 0.3]} seed={2} />
      <SnowMound position={[0.22, 0.36, -0.1]} scale={[0.06, 0.03, 0.3]} seed={6} />
    </group>
  )
}

// ---------- barrel, crate, bench ----------
export function Barrel({ position, scale = 1 }: { position: V3; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.2, 0]} material={M.wood} castShadow>
        <cylinderGeometry args={[0.15, 0.15, 0.4, 10]} />
      </mesh>
      <mesh position={[0, 0.2, 0]} scale={[1.07, 1, 1.07]} material={M.wood}>
        <cylinderGeometry args={[0.15, 0.15, 0.22, 10]} />
      </mesh>
      {[0.08, 0.32].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.iron}>
          <torusGeometry args={[0.152, 0.01, 4, 12]} />
        </mesh>
      ))}
      <SnowMound position={[0, 0.4, 0]} scale={[0.14, 0.05, 0.14]} seed={3} />
    </group>
  )
}

export function Crate({ position, rotY = 0, scale = 1 }: { position: V3; rotY?: number; scale?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]} scale={scale}>
      <mesh position={[0, 0.14, 0]} material={M.woodLight} castShadow>
        <boxGeometry args={[0.3, 0.28, 0.3]} />
      </mesh>
      {[-0.15, 0.15].map((x) => (
        <mesh key={x} position={[x, 0.14, 0]} material={M.woodDark}>
          <boxGeometry args={[0.025, 0.3, 0.31]} />
        </mesh>
      ))}
      <SnowMound position={[0, 0.29, 0]} scale={[0.15, 0.05, 0.15]} seed={1} />
    </group>
  )
}

export function Bench({ position, rotY = 0 }: { position: V3; rotY?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.22, 0]} material={M.woodLight} castShadow>
        <boxGeometry args={[0.7, 0.045, 0.22]} />
      </mesh>
      <mesh position={[0, 0.42, -0.1]} rotation={[0.12, 0, 0]} material={M.woodLight}>
        <boxGeometry args={[0.7, 0.16, 0.035]} />
      </mesh>
      {[-0.3, 0.3].map((x) => (
        <mesh key={x} position={[x, 0.11, 0]} material={M.iron}>
          <boxGeometry args={[0.04, 0.22, 0.2]} />
        </mesh>
      ))}
      <SnowMound position={[0, 0.25, 0]} scale={[0.3, 0.045, 0.1]} seed={2} />
      <SnowMound position={[0, 0.5, -0.1]} scale={[0.3, 0.04, 0.03]} seed={5} />
    </group>
  )
}

// ---------- chimney smoke ----------
const SMOKE_N = 8

export function Smoke({ position }: { position: V3 }) {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  const mats = useMemo(() => Array.from({ length: SMOKE_N }, () => M.smoke.clone()), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.3
    for (let i = 0; i < SMOKE_N; i++) {
      const m = refs.current[i]
      if (!m) continue
      const k = (t + i / SMOKE_N) % 1
      m.position.set(Math.sin(k * 5 + i) * 0.08 + k * 0.27, k * 1.34, Math.cos(k * 4 + i) * 0.05)
      m.scale.setScalar(0.52 + k * 1.58)
      m.rotation.set(k * 3, k * 2, 0)
      mats[i].opacity = 0.62 * Math.sin(Math.min(1, k * 1.15) * Math.PI)
    }
  })
  return (
    <group position={position}>
      {mats.map((mat, i) => (
        <mesh key={i} ref={(el) => void (refs.current[i] = el)} material={mat}>
          <sphereGeometry args={[0.1, 8, 6]} />
        </mesh>
      ))}
    </group>
  )
}
