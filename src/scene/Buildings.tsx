import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { M, gableGeometry, glowTex } from './materials'
import { snowCap } from './snow'
import { Barrel, Crate, Smoke, SnowMound } from './Props'
import { mulberry } from './world'

type V3 = [number, number, number]

const Halo = ({ position, size, opacity = 0.3 }: { position: V3; size: number; opacity?: number }) => (
  <sprite position={position} scale={[size, size, 1]}>
    <spriteMaterial map={glowTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={opacity} />
  </sprite>
)

/** Warm-lit window with real depth: timber/stone surround, cross mullions and a snow-laden sill. */
function Win({
  position,
  size = [0.2, 0.3],
  rotY = 0,
  shutters = false,
  surround = 'wood',
  sill = true,
  halo = 0.24,
}: {
  position: V3
  size?: [number, number]
  rotY?: number
  shutters?: boolean
  surround?: 'wood' | 'stone'
  sill?: boolean
  halo?: number
}) {
  const [w, h] = size
  const trim = surround === 'stone' ? M.stoneLight : M.woodDark
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh material={trim} castShadow>
        <boxGeometry args={[w + 0.075, h + 0.08, 0.055]} />
      </mesh>
      <mesh position={[0, 0, 0.032]} material={M.window}>
        <boxGeometry args={[w, h, 0.034]} />
      </mesh>
      <mesh position={[0, 0, 0.053]} material={trim}>
        <boxGeometry args={[0.022, h, 0.022]} />
      </mesh>
      <mesh position={[0, 0.025, 0.053]} material={trim}>
        <boxGeometry args={[w, 0.022, 0.022]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * w) / 2, 0, 0.058]} material={M.woodLight}>
          <boxGeometry args={[0.013, h * 0.62, 0.01]} />
        </mesh>
      ))}
      {sill && (
        <>
          <mesh position={[0, -h / 2 - 0.065, 0.065]} material={trim} castShadow>
            <boxGeometry args={[w + 0.15, 0.045, 0.14]} />
          </mesh>
          <SnowMound position={[0, -h / 2 - 0.034, 0.07]} scale={[(w + 0.13) / 2, 0.045, 0.075]} seed={w * 31 + h * 11} />
        </>
      )}
      {shutters &&
        [-1, 1].map((s) => (
          <group key={`s${s}`} position={[s * (w / 2 + 0.1), 0, 0.035]}>
            <mesh material={M.shutter} castShadow>
              <boxGeometry args={[0.105, h + 0.07, 0.034]} />
            </mesh>
            {[-0.28, 0, 0.28].map((k) => (
              <mesh key={k} position={[0, k * h, 0.022]} material={M.woodDark}>
                <boxGeometry args={[0.085, 0.015, 0.008]} />
              </mesh>
            ))}
          </group>
        ))}
      <Halo position={[0, 0, 0.14]} size={Math.max(w, h) * 2.7} opacity={halo} />
    </group>
  )
}

function Beam({
  position,
  size,
  rotation,
  material = M.beam,
}: {
  position: V3
  size: V3
  rotation?: V3
  material?: THREE.Material
}) {
  return (
    <mesh position={position} rotation={rotation} material={material} castShadow>
      <boxGeometry args={size} />
    </mesh>
  )
}

/** A diagonal brace in a facade's XY plane. */
function Brace({ from, to, z, material = M.beam, thick = 0.055 }: { from: [number, number]; to: [number, number]; z: number; material?: THREE.Material; thick?: number }) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  return (
    <Beam
      position={[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, z]}
      size={[Math.hypot(dx, dy), thick, 0.04]}
      rotation={[0, 0, Math.atan2(dy, dx)]}
      material={material}
    />
  )
}

/** Timber / masonry roof covered by a thick, gently lumpy blanket of snow. */
function Roof({
  w,
  l,
  H,
  T,
  profile,
  seed = 1,
  position = [0, 0, 0],
  rotY = 0,
}: {
  w: number
  l: number
  H: number
  T: number
  profile: 'gable' | 'pyramid' | 'cone'
  seed?: number
  position?: V3
  rotY?: number
}) {
  const { brown, snow } = useMemo(
    () => ({
      brown: snowCap({ w: w * 1.075, l: l * 1.075, H, T: 0.05, profile, lump: 0, seed }),
      snow: snowCap({ w: w * 0.965, l: l * 0.965, H, T, profile, lump: 0.05, seed }),
    }),
    [w, l, H, T, profile, seed],
  )
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh geometry={brown} material={M.roof} castShadow receiveShadow />
      <mesh geometry={snow} material={M.snowS} position={[0, 0.06, 0]} castShadow receiveShadow />
    </group>
  )
}

/** Glass icicles hanging from an eave (axis can run along x or z). */
function Icicles({ from, to, y, fixed, axis = 'x', count = 7, seed = 1 }: { from: number; to: number; y: number; fixed: number; axis?: 'x' | 'z'; count?: number; seed?: number }) {
  const icicles = useMemo(() => {
    const rnd = mulberry(seed * 71 + 9)
    return Array.from({ length: count }, (_, i) => {
      const p = from + ((i + 0.5) / count) * (to - from) + (rnd() - 0.5) * ((to - from) / count) * 0.55
      return { p, len: 0.065 + rnd() * 0.13, r: 0.014 + rnd() * 0.015 }
    })
  }, [from, to, count, seed])
  return (
    <group>
      {icicles.map((it, i) => (
        <mesh
          key={i}
          position={axis === 'x' ? [it.p, y - it.len / 2, fixed] : [fixed, y - it.len / 2, it.p]}
          rotation={[0, 0, Math.PI]}
          material={M.icicle}
        >
          <coneGeometry args={[it.r, it.len, 5]} />
        </mesh>
      ))}
    </group>
  )
}

function Beads({ points, size = 0.03 }: { points: V3[]; size?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    points.forEach((p, i) => {
      m.makeTranslation(...p)
      ref.current!.setMatrixAt(i, m)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [points])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, points.length]} material={M.fairy}>
      <sphereGeometry args={[size, 6, 4]} />
    </instancedMesh>
  )
}

/** Evergreen wreath with a few red berries and a golden ribbon. */
function Wreath({ position, scale = 1, rotY = 0 }: { position: V3; scale?: number; rotY?: number }) {
  const berries: V3[] = [
    [0.085, 0.03, 0.036],
    [-0.045, 0.08, 0.036],
    [-0.086, -0.025, 0.036],
    [0.035, -0.082, 0.036],
  ]
  return (
    <group position={position} rotation={[0, rotY, 0]} scale={scale}>
      <mesh material={M.pineDark}>
        <torusGeometry args={[0.105, 0.032, 6, 14]} />
      </mesh>
      {berries.map((p, i) => (
        <mesh key={i} position={p} material={M.red}>
          <sphereGeometry args={[0.021, 6, 4]} />
        </mesh>
      ))}
      <mesh position={[0, 0.115, 0.018]} rotation={[0, 0, 0.25]} material={M.gold}>
        <boxGeometry args={[0.07, 0.035, 0.025]} />
      </mesh>
      <mesh position={[0.028, 0.09, 0.02]} rotation={[0, 0, -0.7]} material={M.redDark}>
        <boxGeometry args={[0.028, 0.09, 0.02]} />
      </mesh>
    </group>
  )
}

function WallLantern({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <Beam position={[0, 0.095, -0.07]} size={[0.026, 0.026, 0.2]} material={M.iron} />
      <Beam position={[0, 0.0, 0.018]} size={[0.034, 0.12, 0.034]} material={M.iron} />
      <mesh material={M.lantern}>
        <boxGeometry args={[0.09, 0.13, 0.09]} />
      </mesh>
      <mesh position={[0, 0.08, 0]} rotation={[0, Math.PI / 4, 0]} material={M.iron}>
        <coneGeometry args={[0.09, 0.075, 4]} />
      </mesh>
      <mesh position={[0, 0.115, 0]} material={M.iron}>
        <sphereGeometry args={[0.014, 5, 4]} />
      </mesh>
      <Halo position={[0, 0, 0.05]} size={0.52} opacity={0.5} />
    </group>
  )
}

// ------------------------------------------------------------------ clock tower
const CLOCK_HOUR = 2.32
const CLOCK_MINUTE = 0.58

function ClockFace({ y }: { y: number }) {
  return (
    <group position={[0, y, 0]}>
      {/* dark timber bezel, pale stone lip and an ivory dial */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={M.woodDark} castShadow>
        <cylinderGeometry args={[0.465, 0.465, 0.08, 28]} />
      </mesh>
      <mesh position={[0, 0, 0.047]} rotation={[Math.PI / 2, 0, 0]} material={M.stoneLight}>
        <cylinderGeometry args={[0.43, 0.43, 0.04, 28]} />
      </mesh>
      <mesh position={[0, 0, 0.07]} rotation={[Math.PI / 2, 0, 0]} material={M.stoneWarm}>
        <cylinderGeometry args={[0.397, 0.397, 0.024, 28]} />
      </mesh>
      <mesh position={[0, 0, 0.087]} rotation={[Math.PI / 2, 0, 0]} material={M.clockFace}>
        <cylinderGeometry args={[0.37, 0.37, 0.025, 28]} />
      </mesh>
      <mesh position={[0, 0, 0.106]} material={M.woodDark}>
        <torusGeometry args={[0.342, 0.009, 5, 28]} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6
        const big = i % 3 === 0
        return (
          <mesh key={i} position={[Math.sin(a) * 0.312, Math.cos(a) * 0.312, 0.108]} rotation={[0, 0, -a]} material={M.iron}>
            <boxGeometry args={[big ? 0.034 : 0.016, big ? 0.065 : 0.04, 0.012]} />
          </mesh>
        )
      })}
      {/* hour hand */}
      <group rotation={[0, 0, -CLOCK_HOUR]}>
        <mesh position={[0, 0.065, 0.119]} material={M.iron}>
          <boxGeometry args={[0.045, 0.21, 0.02]} />
        </mesh>
        <mesh position={[0, -0.028, 0.119]} material={M.iron}>
          <boxGeometry args={[0.065, 0.07, 0.02]} />
        </mesh>
      </group>
      {/* minute hand */}
      <group rotation={[0, 0, -CLOCK_MINUTE]}>
        <mesh position={[0, 0.09, 0.13]} material={M.iron}>
          <boxGeometry args={[0.029, 0.29, 0.018]} />
        </mesh>
        <mesh position={[0, 0.2, 0.132]} material={M.gold}>
          <coneGeometry args={[0.032, 0.065, 4]} />
        </mesh>
      </group>
      <mesh position={[0, 0, 0.145]} material={M.gold}>
        <sphereGeometry args={[0.036, 8, 6]} />
      </mesh>
      <Halo position={[0, 0, 0.2]} size={0.95} opacity={0.1} />
    </group>
  )
}

export function ClockTower({ position, rotation }: { position: V3; rotation: number }) {
  const wing = { x: -0.9, z: 0.25 }
  const wingGable = useMemo(() => gableGeometry(1.06, 0.6, 1.08), [])
  const blocks = useMemo(() => {
    const out: { p: V3; size: V3; mat: 'stone' | 'warm' }[] = []
    const corners: [number, number][] = [
      [-0.54, -0.54],
      [0.54, -0.54],
      [-0.54, 0.54],
      [0.54, 0.54],
    ]
    corners.forEach(([x, z], c) => {
      for (let i = 0; i < 6; i++) {
        const wide = i % 2 === 0
        out.push({
          p: [x + (c % 2 ? -1 : 1) * (wide ? -0.015 : 0.008), 0.35 + i * 0.32, z],
          size: [wide ? 0.21 : 0.15, 0.265, wide ? 0.21 : 0.15],
          mat: i % 3 === 0 ? 'warm' : 'stone',
        })
      }
    })
    return out
  }, [])

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* -------- main tower, lower storey -------- */}
      <mesh position={[0, 0.11, 0]} material={M.stoneDark} castShadow receiveShadow>
        <boxGeometry args={[1.46, 0.22, 1.46]} />
      </mesh>
      <mesh position={[0, 1.245, 0]} material={M.plaster} castShadow receiveShadow>
        <boxGeometry args={[1.1, 2.05, 1.1]} />
      </mesh>
      {blocks.map((b, i) => (
        <mesh key={i} position={b.p} material={b.mat === 'warm' ? M.stoneWarm : M.stone} castShadow>
          <boxGeometry args={b.size} />
        </mesh>
      ))}
      {/* sill, cornice and timber belt */}
      <mesh position={[0, 0.26, 0]} material={M.stoneWarm} castShadow>
        <boxGeometry args={[1.24, 0.1, 1.24]} />
      </mesh>
      <Beam position={[0, 1.13, 0]} size={[1.14, 0.075, 1.14]} material={M.woodDark} />
      <mesh position={[0, 2.275, 0]} material={M.woodDark} castShadow>
        <boxGeometry args={[1.36, 0.11, 1.36]} />
      </mesh>
      <mesh position={[0, 2.36, 0]} material={M.stoneLight} castShadow>
        <boxGeometry args={[1.28, 0.075, 1.28]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <SnowMound position={[s * 0.31, 2.41, 0.48]} scale={[0.23, 0.04, 0.12]} seed={s + 6} />
          <SnowMound position={[s * 0.39, 2.41, -0.49]} scale={[0.16, 0.04, 0.12]} seed={s + 8} />
        </group>
      ))}

      {/* -------- lower windows and arched door -------- */}
      <Win position={[0, 1.72, 0.565]} size={[0.27, 0.49]} surround="stone" halo={0.32} />
      <Win position={[0.565, 1.72, 0.02]} size={[0.27, 0.47]} rotY={Math.PI / 2} surround="stone" halo={0.25} />
      <Win position={[-0.565, 1.72, 0.02]} size={[0.27, 0.47]} rotY={-Math.PI / 2} surround="stone" halo={0.25} />
      <Win position={[0, 1.72, -0.565]} size={[0.27, 0.49]} rotY={Math.PI} surround="stone" halo={0.22} />
      <Win position={[0.565, 0.8, -0.16]} size={[0.21, 0.3]} rotY={Math.PI / 2} surround="stone" halo={0.2} />
      <Win position={[-0.565, 0.8, -0.16]} size={[0.21, 0.3]} rotY={-Math.PI / 2} surround="stone" halo={0.2} />
      <Win position={[0, 0.84, -0.565]} size={[0.24, 0.36]} rotY={Math.PI} surround="stone" halo={0.2} />
      <Win position={[0.3, 0.8, 0.565]} size={[0.18, 0.27]} surround="stone" halo={0.18} />

      <group position={[0, 0.3, 0.57]}>
        <mesh position={[0, -0.01, 0.01]} material={M.stoneWarm} castShadow>
          <boxGeometry args={[0.66, 0.9, 0.07]} />
        </mesh>
        <mesh position={[0, 0.38, 0.045]} material={M.woodDark}>
          <boxGeometry args={[0.48, 0.78, 0.07]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.115, 0.38, 0.085]} material={M.wood}>
            <boxGeometry args={[0.2, 0.68, 0.035]} />
          </mesh>
        ))}
        <mesh position={[0, 0.55, 0.108]} material={M.window}>
          <boxGeometry args={[0.22, 0.18, 0.02]} />
        </mesh>
        <Beam position={[0, 0.55, 0.12]} size={[0.022, 0.18, 0.02]} material={M.woodDark} />
        <Beam position={[0, 0.55, 0.12]} size={[0.22, 0.022, 0.02]} material={M.woodDark} />
        <mesh position={[0.14, 0.23, 0.11]} material={M.gold}>
          <sphereGeometry args={[0.026, 7, 5]} />
        </mesh>
        <mesh position={[0, 0.82, 0.03]} material={M.woodDark} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.255, 0.062, 6, 16, Math.PI]} />
        </mesh>
        <mesh position={[0, 0.2, 0.12]} material={M.iron}>
          <boxGeometry args={[0.37, 0.035, 0.025]} />
        </mesh>
        <Wreath position={[0, 0.71, 0.13]} scale={0.76} />
        <SnowMound position={[0, 1.145, 0.03]} scale={[0.36, 0.055, 0.14]} seed={4} />
        <WallLantern position={[-0.36, -0.05, 0.11]} />
        <WallLantern position={[0.36, -0.05, 0.11]} />
      </group>
      {/* broad front steps */}
      <mesh position={[0, 0.2, 0.79]} material={M.stoneLight} castShadow receiveShadow>
        <boxGeometry args={[0.82, 0.13, 0.34]} />
      </mesh>
      <mesh position={[0, 0.09, 0.94]} material={M.stone} castShadow receiveShadow>
        <boxGeometry args={[0.98, 0.13, 0.3]} />
      </mesh>
      <SnowMound position={[-0.36, 0.28, 0.82]} scale={[0.1, 0.045, 0.17]} seed={12} />
      <SnowMound position={[0.38, 0.17, 0.98]} scale={[0.13, 0.04, 0.15]} seed={13} />

      {/* -------- clock storey -------- */}
      <mesh position={[0, 3.23, 0]} material={M.plasterCream} castShadow receiveShadow>
        <boxGeometry args={[1.25, 1.6, 1.25]} />
      </mesh>
      {[
        [-0.59, -0.59],
        [0.59, -0.59],
        [-0.59, 0.59],
        [0.59, 0.59],
      ].map(([x, z], i) => (
        <Beam key={i} position={[x, 3.23, z]} size={[0.135, 1.64, 0.135]} material={M.woodDark} />
      ))}
      <Beam position={[0, 2.5, 0]} size={[1.32, 0.075, 1.32]} material={M.woodDark} />
      <Beam position={[0, 3.96, 0]} size={[1.32, 0.09, 1.32]} material={M.woodDark} />
      {Array.from({ length: 4 }, (_, k) => (
        <group key={k} rotation={[0, (k * Math.PI) / 2, 0]}>
          <group position={[0, 0, 0.625]}>
            <ClockFace y={3.25} />
          </group>
        </group>
      ))}
      <mesh position={[0, 4.03, 0]} material={M.woodDark} castShadow>
        <boxGeometry args={[1.55, 0.11, 1.55]} />
      </mesh>
      <mesh position={[0, 4.1, 0]} material={M.stoneLight} castShadow>
        <boxGeometry args={[1.45, 0.065, 1.45]} />
      </mesh>

      {/* -------- tall snow-clad spire -------- */}
      <Roof w={1.84} l={1.84} H={1.46} T={0.28} profile="pyramid" seed={4} position={[0, 4.12, 0]} />
      <mesh position={[0, 5.95, 0]} material={M.gold} castShadow>
        <sphereGeometry args={[0.075, 9, 7]} />
      </mesh>
      <mesh position={[0, 6.1, 0]} material={M.iron}>
        <cylinderGeometry args={[0.012, 0.018, 0.36, 5]} />
      </mesh>
      <mesh position={[0, 6.22, 0]} material={M.gold}>
        <octahedronGeometry args={[0.07, 0]} />
      </mesh>

      {/* -------- attached chapel / entrance wing -------- */}
      <mesh position={[wing.x, 0.1, wing.z]} material={M.stoneDark} castShadow receiveShadow>
        <boxGeometry args={[1.2, 0.2, 1.22]} />
      </mesh>
      <mesh position={[wing.x, 0.78, wing.z]} material={M.plasterLight} castShadow receiveShadow>
        <boxGeometry args={[1.06, 1.16, 1.08]} />
      </mesh>
      <mesh position={[wing.x, 0.38, wing.z]} material={M.stone} castShadow>
        <boxGeometry args={[1.09, 0.28, 1.11]} />
      </mesh>
      <mesh geometry={wingGable} position={[wing.x, 1.35, wing.z]} material={M.plasterLight} castShadow receiveShadow />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Beam position={[wing.x + s * 0.505, 0.86, wing.z + 0.535]} size={[0.095, 1.26, 0.105]} material={M.woodDark} />
          <Beam position={[wing.x + s * 0.505, 0.86, wing.z - 0.535]} size={[0.095, 1.26, 0.105]} material={M.woodDark} />
          <Beam position={[wing.x + s * 0.545, 0.86, wing.z]} size={[0.105, 1.26, 0.095]} material={M.woodDark} />
        </group>
      ))}
      <Beam position={[wing.x, 1.35, wing.z]} size={[1.1, 0.085, 1.12]} material={M.woodDark} />
      <Win position={[wing.x, 0.99, wing.z + 0.543]} size={[0.36, 0.52]} shutters surround="wood" halo={0.38} />
      <Win position={[wing.x, 1.71, wing.z + 0.545]} size={[0.17, 0.25]} surround="wood" halo={0.18} />
      <Win position={[wing.x - 0.535, 0.98, wing.z + 0.14]} size={[0.26, 0.36]} rotY={-Math.PI / 2} surround="wood" halo={0.26} />
      <Win position={[wing.x - 0.535, 0.98, wing.z - 0.23]} size={[0.23, 0.34]} rotY={-Math.PI / 2} surround="wood" halo={0.18} />
      <Win position={[wing.x, 0.98, wing.z - 0.543]} size={[0.3, 0.38]} rotY={Math.PI} shutters surround="wood" halo={0.18} />
      <Roof w={1.27} l={1.34} H={0.7} T={0.19} profile="gable" seed={7} position={[wing.x, 1.35, wing.z]} />
      <Icicles from={wing.x - 0.59} to={wing.x + 0.59} y={1.41} fixed={wing.z + 0.61} axis="x" count={9} seed={5} />
      <pointLight position={[wing.x, 0.95, wing.z + 1.05]} color="#ffb260" intensity={1.65} distance={2.8} decay={2} />

      <pointLight position={[0, 0.95, 1.5]} color="#ffb260" intensity={2.8} distance={4.0} decay={2} />
    </group>
  )
}

// ------------------------------------------------------------------ bakery / chalet
export function Bakery({ position, rotation }: { position: V3; rotation: number }) {
  const geos = useMemo(
    () => ({
      gable: gableGeometry(2.04, 1.2, 1.48),
      dormerWall: gableGeometry(0.5, 0.3, 0.5),
    }),
    [],
  )
  const lights = useMemo(() => {
    const out: V3[] = []
    for (let i = 0; i < 18; i++) {
      const t = i / 17
      out.push([-1.02 + t * 2.04, 1.475 - Math.sin(t * Math.PI) * 0.012, 0.805])
    }
    return out
  }, [])
  const gableLights = useMemo(() => {
    const out: V3[] = []
    for (let i = 0; i < 11; i++) {
      const t = i / 10
      out.push([-0.77 + t * 1.54, 2.07 + Math.sin(t * Math.PI) * 0.2, 0.797])
    }
    return out
  }, [])
  const dormers: { x: number; z: number; rot: number; seed: number }[] = [
    { x: 0.66, z: 0.1, rot: Math.PI / 2, seed: 31 },
    { x: -0.66, z: -0.1, rot: -Math.PI / 2, seed: 36 },
  ]

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* -------- masonry footing and timber-framed walls -------- */}
      <mesh position={[0, 0.15, 0]} material={M.stoneDark} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.3, 1.64]} />
      </mesh>
      <mesh position={[0, 0.94, 0]} material={M.plaster} castShadow receiveShadow>
        {/* Inset slightly from the stone base and corner timbers to avoid coplanar z-fighting while rotating. */}
        <boxGeometry args={[1.97, 0.96, 1.48]} />
      </mesh>
      <mesh position={[0, 0.57, 0]} material={M.stone} castShadow receiveShadow>
        <boxGeometry args={[2.07, 0.24, 1.52]} />
      </mesh>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <Beam key={`${sx}${sz}`} position={[sx * 0.95, 0.91, sz * 0.705]} size={[0.12, 0.98, 0.12]} material={M.woodDark} />
        )),
      )}
      {[0.72, 1.39].map((y) => (
        <Beam key={y} position={[0, y, 0]} size={[2.09, 0.085, 1.54]} material={M.woodDark} />
      ))}
      {[-0.78, 0, 0.78].map((x) => (
        <Beam key={`f${x}`} position={[x, 0.99, 0.746]} size={[x === 0 ? 0.075 : 0.095, 0.66, 0.045]} material={M.woodDark} />
      ))}
      {[-0.26, 0.34].map((z) => (
        <group key={`side${z}`}>
          <Beam position={[1.0, 0.99, z]} size={[0.045, 0.66, 0.09]} material={M.woodDark} />
          <Beam position={[-1.0, 0.99, z]} size={[0.045, 0.66, 0.09]} material={M.woodDark} />
        </group>
      ))}
      {[-0.77, 0.77].map((x) => (
        <group key={`rear${x}`}>
          <Beam position={[x, 0.99, -0.746]} size={[0.09, 0.66, 0.045]} material={M.woodDark} />
        </group>
      ))}
      {/* diagonal timber braces below the shop awning */}
      <Brace from={[-0.97, 0.76]} to={[-0.78, 1.28]} z={0.77} material={M.beam} thick={0.06} />
      <Brace from={[0.97, 0.76]} to={[0.78, 1.28]} z={0.77} material={M.beam} thick={0.06} />

      {/* -------- gable attic -------- */}
      <mesh geometry={geos.gable} position={[0, 1.42, 0]} material={M.plasterLight} castShadow receiveShadow />
      {[-1, 1].map((s) => (
        <group key={`g${s}`}>
          <Beam position={[s * 0.38, 1.83, 0.755]} size={[0.075, 0.79, 0.04]} material={M.woodDark} />
          <Beam position={[s * 0.72, 1.83, 0.755]} size={[0.075, 0.9, 0.04]} material={M.woodDark} />
          <Brace from={[s * 0.82, 1.48]} to={[s * 0.47, 1.99]} z={0.76} material={M.woodDark} thick={0.07} />
        </group>
      ))}
      <Beam position={[0, 1.45, 0.78]} size={[2.06, 0.09, 0.07]} material={M.woodDark} />
      <Win position={[0, 1.9, 0.747]} size={[0.3, 0.38]} surround="wood" halo={0.32} />
      <Wreath position={[0.69, 1.75, 0.777]} scale={0.72} />
      <Win position={[0, 1.9, -0.747]} size={[0.27, 0.34]} rotY={Math.PI} surround="wood" halo={0.18} />

      {/* -------- steep snow-covered roof, ridge along z -------- */}
      <Roof w={2.24} l={1.82} H={1.34} T={0.24} profile="gable" seed={8} position={[0, 1.42, 0]} />
      <mesh position={[0, 2.78, -0.86]} rotation={[0, 0, 0]} material={M.woodDark} castShadow>
        <boxGeometry args={[0.14, 0.16, 0.14]} />
      </mesh>
      <mesh position={[0, 2.8, 0.86]} material={M.woodDark} castShadow>
        <boxGeometry args={[0.14, 0.16, 0.14]} />
      </mesh>
      {/* -------- shop window, striped awning, and snowy sill -------- */}
      <Win position={[-0.48, 0.97, 0.756]} size={[0.64, 0.48]} surround="wood" halo={0.4} />
      <group position={[-0.48, 1.33, 0.77]} rotation={[0.44, 0, 0]}>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[-0.39 + i * 0.13, 0, 0.22]} material={i % 2 ? M.white : M.red} castShadow>
            <boxGeometry args={[0.13, 0.032, 0.48]} />
          </mesh>
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={`valance${i}`} position={[-0.39 + i * 0.13, -0.055, 0.45]} material={i % 2 ? M.white : M.red}>
            <boxGeometry args={[0.13, 0.1, 0.025]} />
          </mesh>
        ))}
        <mesh position={[0, 0.025, 0.22]} material={M.woodDark}>
          <boxGeometry args={[0.94, 0.045, 0.055]} />
        </mesh>
        <SnowMound position={[-0.2, 0.068, 0.18]} scale={[0.2, 0.035, 0.14]} seed={21} />
        <SnowMound position={[0.24, 0.062, 0.25]} scale={[0.17, 0.03, 0.1]} seed={22} />
      </group>
      <Icicles from={-0.9} to={0.9} y={1.24} fixed={1.2} axis="x" count={11} seed={18} />

      {/* -------- entrance door -------- */}
      <group position={[0.48, 0.79, 0.747]}>
        <mesh material={M.woodDark} castShadow>
          <boxGeometry args={[0.48, 0.86, 0.055]} />
        </mesh>
        <mesh position={[0, 0, 0.034]} material={M.wood}>
          <boxGeometry args={[0.39, 0.77, 0.035]} />
        </mesh>
        <Win position={[0, 0.14, 0.055]} size={[0.24, 0.28]} surround="wood" sill={false} halo={0.28} />
        <mesh position={[0.155, -0.11, 0.07]} material={M.gold}>
          <sphereGeometry args={[0.026, 7, 5]} />
        </mesh>
        <mesh position={[0, -0.25, 0.06]} material={M.woodLight}>
          <boxGeometry args={[0.35, 0.035, 0.025]} />
        </mesh>
        <Wreath position={[0, -0.19, 0.095]} scale={0.67} />
        <SnowMound position={[0, 0.47, 0.04]} scale={[0.29, 0.05, 0.13]} seed={5} />
        <Halo position={[0, 0.14, 0.22]} size={0.85} opacity={0.22} />
      </group>
      <group position={[0.48, 1.25, 0.748]}>
        <Win position={[0, 0, 0]} size={[0.24, 0.17]} surround="wood" halo={0.2} />
      </group>
      <mesh position={[0.48, 0.17, 0.96]} material={M.stoneLight} castShadow receiveShadow>
        <boxGeometry args={[0.64, 0.14, 0.32]} />
      </mesh>
      <mesh position={[0.48, 0.07, 1.13]} material={M.stone} castShadow receiveShadow>
        <boxGeometry args={[0.78, 0.13, 0.28]} />
      </mesh>
      <SnowMound position={[0.16, 0.25, 0.98]} scale={[0.1, 0.045, 0.15]} seed={14} />
      <SnowMound position={[0.84, 0.15, 1.1]} scale={[0.12, 0.04, 0.15]} seed={15} />
      <WallLantern position={[0.88, 1.16, 0.84]} />

      {/* -------- side and rear windows -------- */}
      <Win position={[1.0, 0.98, -0.36]} size={[0.31, 0.39]} rotY={Math.PI / 2} shutters surround="wood" halo={0.26} />
      <Win position={[1.0, 0.98, 0.33]} size={[0.3, 0.39]} rotY={Math.PI / 2} shutters surround="wood" halo={0.28} />
      <Win position={[-1.0, 0.98, -0.33]} size={[0.32, 0.4]} rotY={-Math.PI / 2} shutters surround="wood" halo={0.27} />
      <Win position={[-1.0, 0.98, 0.35]} size={[0.3, 0.4]} rotY={-Math.PI / 2} shutters surround="wood" halo={0.27} />
      <Win position={[-0.48, 0.98, -0.749]} size={[0.32, 0.4]} rotY={Math.PI} shutters surround="wood" halo={0.22} />
      <Win position={[0.47, 0.98, -0.749]} size={[0.32, 0.4]} rotY={Math.PI} shutters surround="wood" halo={0.22} />
      <Wreath position={[1.002, 1.43, 0.33]} scale={0.64} rotY={Math.PI / 2} />

      {/* -------- gable dormers with their own little snowy roofs -------- */}
      {dormers.map((d) => (
        <group key={d.seed} position={[d.x, 1.985, d.z]} rotation={[0, d.rot, 0]}>
          <mesh position={[0, 0.09, 0]} material={M.plasterLight} castShadow>
            <boxGeometry args={[0.48, 0.5, 0.46]} />
          </mesh>
          <Win position={[0, 0.16, 0.24]} size={[0.2, 0.25]} surround="wood" halo={0.26} />
          <mesh geometry={geos.dormerWall} position={[0, 0.34, 0]} scale={[1.02, 1, 0.96]} material={M.plasterLight} castShadow />
          <Roof w={0.65} l={0.7} H={0.32} T={0.13} profile="gable" seed={d.seed} position={[0, 0.33, 0]} />
        </group>
      ))}

      {/* -------- chimney and its snow cap -------- */}
      <mesh position={[0.56, 2.48, -0.31]} material={M.stone} castShadow>
        <boxGeometry args={[0.32, 0.9, 0.32]} />
      </mesh>
      <mesh position={[0.56, 2.965, -0.31]} material={M.stoneWarm} castShadow>
        <boxGeometry args={[0.4, 0.085, 0.4]} />
      </mesh>
      <SnowMound position={[0.56, 3.025, -0.31]} scale={[0.23, 0.07, 0.23]} seed={3} />
      <Smoke position={[0.56, 3.12, -0.31]} />

      {/* -------- warm string lights on the eaves and across the gable -------- */}
      <Beads points={lights} size={0.029} />
      <Beads points={gableLights} size={0.026} />
      <Icicles from={-0.86} to={0.86} y={1.5} fixed={0.84} axis="x" count={12} seed={9} />
      <Icicles from={-0.81} to={0.81} y={1.5} fixed={-0.84} axis="x" count={10} seed={10} />
      <Icicles from={-0.91} to={0.91} y={1.5} fixed={1.07} axis="z" count={12} seed={11} />
      <Icicles from={-0.91} to={0.91} y={1.5} fixed={-1.07} axis="z" count={12} seed={12} />

      {/* -------- sledding / market-day clutter -------- */}
      <Barrel position={[-1.25, 0.0, 0.78]} scale={0.9} />
      <Barrel position={[1.2, 0.0, 0.55]} scale={0.78} />
      <Crate position={[1.23, 0.0, -0.32]} rotY={0.38} scale={0.9} />
      <SnowMound position={[0.96, 0.035, -0.5]} scale={[0.62, 0.07, 0.46]} seed={16} />
      <pointLight position={[-0.28, 0.95, 1.62]} color="#ffb158" intensity={3.2} distance={4.2} decay={2} />
      <pointLight position={[1.55, 1.08, 0.15]} color="#ffb158" intensity={1.45} distance={3.3} decay={2} />
    </group>
  )
}

/** Puffy blanket that hugs the octagonal roof instead of hovering above it as a separate cap. */
function gazeboRoofSnow() {
  const SEG = 72
  const RINGS = 15
  const roofR = 1.49
  const roofBase = 1.33
  const roofH = 1.02
  const apexY = roofBase + roofH
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= RINGS + 1; i++) {
    const tucked = i === RINGS + 1
    const s = tucked ? 1.032 : i / RINGS
    for (let j = 0; j <= SEG; j++) {
      const a = (j / SEG) * Math.PI * 2
      // The eight scallops follow the roof corners and let the snow roll over each hip.
      const edgeR = 1.13 + 0.04 * Math.cos(8 * (a - Math.PI / 8)) + 0.018 * Math.sin(3 * a + 0.6) + 0.011 * Math.sin(7 * a - 1.0)
      const r = Math.max(0.0001, edgeR * s)
      const roofY = apexY - (r / roofR) * roofH
      const roll = Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(s, 1), 7)))
      const lumps = 1 + (0.095 * Math.sin(5 * a + s * 4.2) + 0.05 * Math.sin(9 * a - s * 6.0 + 1.7)) * Math.min(1, s * 2.5)
      const thickness = tucked ? 0.002 : 0.18 * (0.22 + 0.78 * roll) * lumps
      positions.push(r * Math.cos(a), roofY + thickness, r * Math.sin(a))
      uvs.push(j / SEG, s)
    }
  }

  const cols = SEG + 1
  for (let i = 0; i < RINGS + 1; i++) {
    for (let j = 0; j < SEG; j++) {
      const a = i * cols + j
      const b = (i + 1) * cols + j
      const c = a + 1
      const d = b + 1
      indices.push(a, c, b, c, d, b)
    }
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// ------------------------------------------------------------------ octagonal pavilion / gazebo
export function Gazebo({ position, rotation }: { position: V3; rotation: number }) {
  const R = 1.0
  const snowRoof = useMemo(() => gazeboRoofSnow(), [])
  const rails = useMemo(() => {
    const out: { x: number; z: number; rot: number; len: number }[] = []
    const chord = 2 * R * Math.sin(Math.PI / 8)
    const apothem = R * Math.cos(Math.PI / 8)
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4
      if (k === 2) continue // open entrance facing local +z
      out.push({ x: Math.cos(a) * apothem, z: Math.sin(a) * apothem, rot: -a + Math.PI / 2, len: chord })
    }
    return out
  }, [])
  const posts = useMemo(() => Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4 + Math.PI / 8), [])
  const ribs = useMemo(
    () =>
      Array.from({ length: 8 }, (_, k) => {
        const a = (k * Math.PI) / 4 + Math.PI / 8
        const low: V3 = [Math.cos(a) * 1.445, 1.39, Math.sin(a) * 1.445]
        const high: V3 = [Math.cos(a) * 0.96, 1.715, Math.sin(a) * 0.96]
        const dir = new THREE.Vector3(high[0] - low[0], high[1] - low[1], high[2] - low[2])
        const len = dir.length()
        const mid: V3 = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2]
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
        return { mid, len, q }
      }),
    [],
  )
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* octagonal masonry base, timber deck and plank seams */}
      <mesh position={[0, 0.085, 0]} rotation={[0, Math.PI / 8, 0]} material={M.stone} castShadow receiveShadow>
        <cylinderGeometry args={[1.18, 1.23, 0.17, 8]} />
      </mesh>
      <mesh position={[0, 0.205, 0]} rotation={[0, Math.PI / 8, 0]} material={M.woodLight} castShadow receiveShadow>
        <cylinderGeometry args={[1.11, 1.11, 0.085, 8]} />
      </mesh>
      {[
        [-0.55, 0.84],
        [-0.275, 0.97],
        [0, 0.98],
        [0.275, 0.97],
        [0.55, 0.84],
      ].map(([x, half]) => (
        <mesh key={x} position={[x, 0.252, 0]} material={M.woodDark}>
          <boxGeometry args={[0.018, 0.012, half * 2]} />
        </mesh>
      ))}
      {/* broad stone steps */}
      <mesh position={[0, 0.185, 1.085]} material={M.stoneLight} castShadow receiveShadow>
        <boxGeometry args={[0.66, 0.17, 0.3]} />
      </mesh>
      <mesh position={[0, 0.08, 1.3]} material={M.stone} castShadow receiveShadow>
        <boxGeometry args={[0.74, 0.15, 0.32]} />
      </mesh>
      <SnowMound position={[-0.31, 0.27, 1.09]} scale={[0.085, 0.04, 0.15]} seed={2} />
      <SnowMound position={[0.33, 0.17, 1.34]} scale={[0.085, 0.045, 0.14]} seed={4} />
      <SnowMound position={[-0.64, 0.285, 0.88]} scale={[0.27, 0.045, 0.13]} seed={6} />
      <SnowMound position={[0.67, 0.285, 0.86]} scale={[0.22, 0.045, 0.12]} seed={8} />

      {/* posts, bases and capital blocks */}
      {posts.map((a, i) => (
        <group key={i} position={[Math.cos(a) * R, 0, Math.sin(a) * R]}>
          <mesh position={[0, 0.77, 0]} material={M.wood} castShadow>
            <boxGeometry args={[0.11, 1.08, 0.11]} />
          </mesh>
          <mesh position={[0, 0.3, 0]} material={M.woodDark} castShadow>
            <boxGeometry args={[0.16, 0.1, 0.16]} />
          </mesh>
          <mesh position={[0, 1.285, 0]} material={M.woodDark} castShadow>
            <boxGeometry args={[0.16, 0.075, 0.16]} />
          </mesh>
          <mesh position={[0, 0.77, 0]} rotation={[0, 0, 0]} material={M.woodLight}>
            <boxGeometry args={[0.055, 0.98, 0.113]} />
          </mesh>
        </group>
      ))}

      {/* turned balustrades; snow sits on top of each rail */}
      {rails.map((r, i) => (
        <group key={i} position={[r.x, 0, r.z]} rotation={[0, r.rot, 0]}>
          <mesh position={[0, 0.75, 0]} material={M.woodLight} castShadow>
            <boxGeometry args={[r.len, 0.075, 0.085]} />
          </mesh>
          <mesh position={[0, 0.36, 0]} material={M.woodLight} castShadow>
            <boxGeometry args={[r.len, 0.055, 0.065]} />
          </mesh>
          {[-0.27, -0.09, 0.09, 0.27].map((x) => (
            <mesh key={x} position={[x, 0.55, 0]} material={M.wood} castShadow>
              <boxGeometry args={[0.042, 0.36, 0.042]} />
            </mesh>
          ))}
          <SnowMound position={[0, 0.8, 0]} scale={[r.len * 0.47, 0.045, 0.065]} seed={i + 3} />
        </group>
      ))}
      {/* little roof brackets at the posts */}
      {posts.map((a, i) => {
        const p: V3 = [Math.cos(a) * 0.92, 1.31, Math.sin(a) * 0.92]
        return (
          <mesh key={i} position={p} rotation={[0, -a, 0]} material={M.woodDark} castShadow>
            <boxGeometry args={[0.36, 0.08, 0.08]} />
          </mesh>
        )
      })}

      {/* octagonal entablature and shingled pagoda roof */}
      <mesh position={[0, 1.345, 0]} rotation={[0, Math.PI / 8, 0]} material={M.woodDark} castShadow>
        <cylinderGeometry args={[1.18, 1.18, 0.12, 8]} />
      </mesh>
      <mesh position={[0, 1.42, 0]} rotation={[0, Math.PI / 8, 0]} material={M.wood} castShadow>
        <cylinderGeometry args={[1.39, 1.34, 0.1, 8]} />
      </mesh>
      <mesh position={[0, 1.84, 0]} rotation={[0, Math.PI / 8, 0]} material={M.roof} castShadow receiveShadow>
        <coneGeometry args={[1.49, 1.02, 8]} />
      </mesh>
      {ribs.map((r, i) => (
        <mesh key={i} position={r.mid} quaternion={r.q} material={M.roofLight} castShadow>
          <cylinderGeometry args={[0.03, 0.03, r.len, 5]} />
        </mesh>
      ))}
      {/* thick snow follows the roof pitch and curls over the shingles in eight soft scallops */}
      <mesh geometry={snowRoof} material={M.snowS} castShadow receiveShadow />
      {/* octagonal cupola and gilded finial */}
      <mesh position={[0, 2.59, 0]} rotation={[0, Math.PI / 8, 0]} material={M.woodDark} castShadow>
        <cylinderGeometry args={[0.145, 0.17, 0.22, 8]} />
      </mesh>
      <mesh position={[0, 2.78, 0]} rotation={[0, Math.PI / 8, 0]} material={M.roof} castShadow>
        <coneGeometry args={[0.24, 0.23, 8]} />
      </mesh>
      <SnowMound position={[0, 2.87, 0]} scale={[0.17, 0.1, 0.17]} seed={31} />
      <mesh position={[0, 2.99, 0]} material={M.gold}>
        <sphereGeometry args={[0.055, 8, 6]} />
      </mesh>
      <mesh position={[0, 3.1, 0]} material={M.iron}>
        <cylinderGeometry args={[0.009, 0.012, 0.2, 4]} />
      </mesh>

      {/* hanging lantern and its warm pool of light */}
      <mesh position={[0, 1.2, 0]} material={M.iron}>
        <cylinderGeometry args={[0.013, 0.013, 0.3, 4]} />
      </mesh>
      <mesh position={[0, 1.02, 0]} material={M.lantern}>
        <boxGeometry args={[0.145, 0.18, 0.145]} />
      </mesh>
      <mesh position={[0, 1.125, 0]} rotation={[0, Math.PI / 4, 0]} material={M.iron}>
        <coneGeometry args={[0.145, 0.09, 4]} />
      </mesh>
      <Halo position={[0, 1.02, 0]} size={1.25} opacity={0.45} />
      <pointLight position={[0, 0.98, 0.12]} color="#ffb35c" intensity={2.6} distance={3.5} decay={2} />
    </group>
  )
}
