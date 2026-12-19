import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { POND, bridgeDeckHeight } from './Terrain'

type V3 = [number, number, number]

const matCache = new Map<string, THREE.MeshStandardMaterial>()

function mat(color: string, roughness = 0.84, metalness = 0, doubleSided = false) {
  const key = `${color}|${roughness}|${metalness}|${doubleSided}`
  let m = matCache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true, side: doubleSided ? THREE.DoubleSide : THREE.FrontSide })
    matCache.set(key, m)
  }
  return m
}

function shade(color: string, factor: number) {
  return `#${new THREE.Color(color).multiplyScalar(factor).getHexString()}`
}

const FACE = new THREE.IcosahedronGeometry(1, 1)
const SOFT = new THREE.IcosahedronGeometry(1, 1)
const HAT_DOME = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2)

// The reference figurines are noticeably tall and slender. Every prop keeps the
// model's vertical proportions while the complete figure is narrowed by this ratio.
const FIGURE_WIDTH = 0.82

// A softly tapered, faceted matryoshka silhouette.
const BODY_PROFILE: [number, number][] = [
  [0.004, 0],
  [0.078, 0.012],
  [0.132, 0.052],
  [0.164, 0.125],
  [0.176, 0.22],
  [0.172, 0.31],
  [0.159, 0.39],
  [0.138, 0.455],
  [0.108, 0.505],
  [0.072, 0.537],
  [0.004, 0.548],
]
const BODY_SEGMENTS = 14
const bodyRadius = (y: number) => {
  for (let i = 1; i < BODY_PROFILE.length; i++) {
    const [r1, y1] = BODY_PROFILE[i]
    const [r0, y0] = BODY_PROFILE[i - 1]
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0)
  }
  return BODY_PROFILE[BODY_PROFILE.length - 1][0]
}
const BODY_GEO = new THREE.LatheGeometry(
  BODY_PROFILE.map(([x, y]) => new THREE.Vector2(x, y)),
  BODY_SEGMENTS,
)
const HEM_GEO = new THREE.LatheGeometry(
  [...BODY_PROFILE.filter(([, y]) => y <= 0.158), [bodyRadius(0.158), 0.158] as [number, number]].map(
    ([x, y]) => new THREE.Vector2(x, y),
  ),
  BODY_SEGMENTS,
)
const CENTER_SEAM_GEO = new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(
    [0.16, 0.2, 0.26, 0.32, 0.38, 0.44, 0.49, 0.525, 0.54].map((y) => new THREE.Vector3(0, y, bodyRadius(y) + 0.0025)),
  ),
  28,
  0.0042,
  4,
  false,
)
const HEM_SEAM_GEO = new THREE.LatheGeometry(
  [
    [bodyRadius(0.154) * 0.999, 0.154],
    [bodyRadius(0.157) * 1.004, 0.157],
    [bodyRadius(0.16) * 1.004, 0.16],
    [bodyRadius(0.163) * 0.999, 0.163],
  ].map(([x, y]) => new THREE.Vector2(x, y)),
  BODY_SEGMENTS,
)
const hoodCordGeometry = (sign: number) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      [0.525, 0.505, 0.48, 0.455].map((y) => {
        const x = sign * 0.026
        return new THREE.Vector3(x, y, Math.sqrt(Math.max(0, bodyRadius(y) ** 2 - x * x)) + 0.004)
      }),
    ),
    10,
    0.0045,
    4,
    false,
  )
const HOOD_CORDS_GEO = [hoodCordGeometry(-1), hoodCordGeometry(1)]

/** A cloth ribbon that lies on, rather than floating in front of, the rounded coat. */
const scarfTailGeometry = (sign: number, rows: number[][]) => {
  const thickness = 0.027
  const positions: number[] = []
  const indices: number[] = []
  for (const [y, bx, width] of rows) {
    const xc = sign * bx
    const xl = xc - width / 2
    const xr = xc + width / 2
    const zl = Math.sqrt(Math.max(0, bodyRadius(y) ** 2 - xl * xl)) + 0.008
    const zr = Math.sqrt(Math.max(0, bodyRadius(y) ** 2 - xr * xr)) + 0.008
    positions.push(xl, y, zl, xr, y, zr, xr, y, zr - thickness, xl, y, zl - thickness)
  }
  for (let j = 0; j < rows.length - 1; j++) {
    const a = j * 4
    const b = a + 4
    // front
    indices.push(a, b, b + 1, a, b + 1, a + 1)
    // back
    indices.push(a + 3, a + 2, b + 2, a + 3, b + 2, b + 3)
    // left and right edges
    indices.push(a, a + 3, b + 3, a, b + 3, b)
    indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
const TAIL_ROWS = [
  [0.535, 0.016, 0.074],
  [0.505, 0.025, 0.084],
  [0.45, 0.033, 0.083],
  [0.39, 0.038, 0.08],
  [0.32, 0.039, 0.078],
  [0.275, 0.041, 0.08],
  [0.236, 0.043, 0.086],
]
const SECOND_TAIL_ROWS = [
  [0.536, 0.04, 0.064],
  [0.51, 0.072, 0.075],
  [0.475, 0.093, 0.07],
  [0.443, 0.105, 0.064],
  [0.413, 0.108, 0.058],
]
const SCARF_TAIL_GEO = [scarfTailGeometry(-1, TAIL_ROWS), scarfTailGeometry(1, TAIL_ROWS)]
const SCARF_SECOND_TAIL_GEO = scarfTailGeometry(1, SECOND_TAIL_ROWS)

const scarfBottomZ = (x: number) => Math.sqrt(Math.max(0, bodyRadius(0.222) ** 2 - x * x)) + 0.014

type HairStyle = 'long' | 'bob' | 'short'

interface DollProps {
  id: string
  position: V3
  rotation?: number
  scale?: number
  coat: string
  skin?: string
  width?: number
  hat?: { color: string; pom?: boolean }
  hair?: { color: string; style: HairStyle; fringe?: boolean }
  beard?: { color: string; scale?: number }
  glasses?: string
  scarf?: { color: string; tail?: boolean; side?: number; second?: boolean }
  hood?: boolean
  cords?: boolean
}

/** A wooden, low-poly matryoshka-style family member. */
export function Doll({
  id,
  position,
  rotation = 0,
  scale = 1,
  coat,
  skin = '#d8a37e',
  width = 1,
  hat,
  hair,
  beard,
  glasses,
  scarf,
  hood = false,
  cords = true,
}: DollProps) {
  const h = 0.6
  const skinMat = mat(skin, 0.86)
  const coatDark = shade(coat, 0.79)
  const hairColor = hair?.color ?? '#5e4430'
  const hatColor = hat?.color ?? shade(coat, 1.08)

  return (
    <group name={id} position={position} rotation={[0, rotation, 0]} scale={[scale * FIGURE_WIDTH * width, scale, scale * FIGURE_WIDTH * width]}>
      <mesh geometry={BODY_GEO} material={mat(coat)} castShadow receiveShadow />
      <mesh geometry={HEM_GEO} material={mat(shade(coat, 0.88))} scale={[1.003, 1, 1.003]} receiveShadow />
      {/* narrow center seam, visible both front and back */}
      <mesh geometry={CENTER_SEAM_GEO} material={mat(shade(coat, 0.82))} />
      <mesh geometry={CENTER_SEAM_GEO} rotation={[0, Math.PI, 0]} material={mat(shade(coat, 0.82))} />
      <mesh geometry={HEM_SEAM_GEO} material={mat(shade(coat, 0.68))} />

      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.108, 0.474, 0.016]} geometry={SOFT} scale={[0.063, 0.071, 0.064]} material={mat(coat)} castShadow />
          <mesh position={[s * 0.153, 0.388, 0.022]} rotation={[0, 0, s * 0.33]} material={mat(coat)} castShadow>
            <cylinderGeometry args={[0.048, 0.06, 0.235, 8, 2]} />
          </mesh>
          <mesh position={[s * 0.192, 0.279, 0.027]} rotation={[0, 0, s * 0.33]} material={mat(coatDark)}>
            <cylinderGeometry args={[0.06, 0.062, 0.03, 8]} />
          </mesh>
          <mesh position={[s * 0.2, 0.252, 0.05]} geometry={SOFT} scale={[0.043, 0.051, 0.045]} material={skinMat} castShadow />
        </group>
      ))}

      <mesh position={[0, 0.543, 0.01]} material={skinMat}>
        <cylinderGeometry args={[0.051, 0.058, 0.075, 8]} />
      </mesh>

      {scarf && (
        <>
          <mesh position={[0, 0.532, 0.012]} rotation={[Math.PI / 2, 0, 0]} material={mat(scarf.color)} castShadow>
            <torusGeometry args={[0.086, 0.042, 6, 12]} />
          </mesh>
          {scarf.tail && (
            <>
              <mesh geometry={SCARF_TAIL_GEO[(scarf.side ?? 1) < 0 ? 0 : 1]} material={mat(scarf.color, 0.86, 0, true)} castShadow />
              {[-0.028, 0, 0.028].map((dx) => {
                const x = (scarf.side ?? 1) * 0.043 + dx
                return (
                <mesh
                  key={dx}
                  position={[x, 0.219, scarfBottomZ(x)]}
                  material={mat(shade(scarf.color, 0.93))}
                >
                  <boxGeometry args={[0.015, 0.037, 0.024]} />
                </mesh>
                )
              })}
            </>
          )}
          {scarf.second && (
            <mesh geometry={SCARF_SECOND_TAIL_GEO} material={mat(scarf.color, 0.86, 0, true)} castShadow />
          )}
        </>
      )}

      {hood && (
        <>
          <mesh position={[0, 0.507, 0.002]} rotation={[Math.PI / 2, 0, 0]} material={mat(shade(hatColor, 0.9))} castShadow>
            <torusGeometry args={[0.094, 0.037, 6, 12]} />
          </mesh>
          <mesh position={[0, 0.535, -0.048]} geometry={SOFT} scale={[0.122, 0.098, 0.076]} material={mat(shade(coat, 0.92))} />
          {cords &&
            [-1, 1].map((s) => (
              <mesh key={s} geometry={HOOD_CORDS_GEO[s < 0 ? 0 : 1]} material={mat('#dbc7a0', 0.92)} />
            ))}
        </>
      )}

      {hair && hair.style !== 'short' && (
        <>
          <mesh
            position={[0, h - (hair.style === 'long' ? 0.05 : -0.007), -0.03]}
            geometry={SOFT}
            scale={hair.style === 'long' ? [0.112, 0.13, 0.087] : [0.111, 0.12, 0.09]}
            material={mat(hair.color, 0.92)}
            castShadow
          />
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              position={[s * 0.089, h - (hair.style === 'long' ? 0.07 : 0.04), 0.018]}
              rotation={[0, 0, s * 0.06]}
              geometry={SOFT}
              scale={hair.style === 'long' ? [0.036, 0.122, 0.058] : [0.034, 0.085, 0.055]}
              material={mat(hair.color, 0.92)}
              castShadow
            />
          ))}
        </>
      )}
      {hair && hair.style === 'short' && (
        <>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.083, h + 0.009, 0.024]} geometry={SOFT} scale={[0.018, 0.028, 0.022]} material={mat(hair.color, 0.92)} />
          ))}
          <mesh position={[0, h + 0.012, -0.058]} geometry={SOFT} scale={[0.078, 0.035, 0.028]} material={mat(hair.color, 0.92)} />
        </>
      )}
      {hair?.fringe && (
        <mesh position={[0, h + 0.028, 0.084]} geometry={SOFT} scale={[0.064, 0.024, 0.029]} material={mat(hair.color, 0.92)} />
      )}

      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.091, h - 0.003, 0.008]} geometry={SOFT} scale={[0.022, 0.032, 0.022]} material={skinMat} />
      ))}
      <mesh position={[0, h, 0.012]} geometry={FACE} scale={[0.094, 0.103, 0.092]} material={skinMat} castShadow receiveShadow />

      {beard && (
        <group scale={[beard.scale ?? 1, beard.scale ?? 1, beard.scale ?? 1]}>
          <mesh position={[0, h - 0.06, 0.028]} geometry={SOFT} scale={[0.104, 0.079, 0.102]} material={mat(beard.color, 0.94)} castShadow />
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.032, h - 0.019, 0.111]} rotation={[0, 0, s * 0.22]} geometry={SOFT} scale={[0.039, 0.017, 0.024]} material={mat(shade(beard.color, 0.94), 0.94)} />
          ))}
        </group>
      )}

      {hat && (
        <>
          <mesh position={[0, h + 0.046, 0.004]} geometry={HAT_DOME} scale={[0.123, 0.105, 0.116]} material={mat(hat.color)} castShadow receiveShadow />
          <mesh position={[0, h + 0.045, 0.007]} rotation={[Math.PI / 2, 0, 0]} material={mat(shade(hat.color, 0.8))} castShadow>
            <torusGeometry args={[0.097, 0.023, 5, 12]} />
          </mesh>
          {hat.pom && (
            <mesh position={[0, h + 0.161, 0.004]} geometry={SOFT} scale={[0.035, 0.035, 0.035]} material={mat(shade(hat.color, 1.07))} castShadow />
          )}
        </>
      )}

      {glasses && (
        <group position={[0, h + 0.007, 0.106]}>
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * 0.04, 0, 0]} material={mat(glasses, 0.38, 0.3)}>
                <torusGeometry args={[0.03, 0.0065, 5, 12]} />
              </mesh>
              <mesh position={[s * 0.076, 0.002, -0.052]} material={mat(glasses, 0.38, 0.3)}>
                <boxGeometry args={[0.007, 0.007, 0.11]} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.002, 0]} material={mat(glasses, 0.38, 0.3)}>
            <boxGeometry args={[0.03, 0.007, 0.008]} />
          </mesh>
        </group>
      )}
    </group>
  )
}

function Bone({ a, b, r = 0.016 }: { a: V3; b: V3; r?: number }) {
  const va = new THREE.Vector3(...a)
  const vb = new THREE.Vector3(...b)
  const dir = vb.clone().sub(va)
  const len = dir.length()
  const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  return (
    <mesh position={mid} quaternion={q} material={mat('#875d3b', 0.8)} castShadow>
      <cylinderGeometry args={[r * 0.72, r, len, 5]} />
    </mesh>
  )
}

function Antler({ side }: { side: 1 | -1 }) {
  const s = side
  const segments: [V3, V3][] = [
    [[s * 0.068, 0.405, 0.308], [s * 0.108, 0.49, 0.31]],
    [[s * 0.108, 0.49, 0.31], [s * 0.174, 0.57, 0.315]],
    [[s * 0.174, 0.57, 0.315], [s * 0.262, 0.602, 0.322]],
    [[s * 0.108, 0.49, 0.31], [s * 0.092, 0.584, 0.318]],
    [[s * 0.092, 0.584, 0.318], [s * 0.076, 0.668, 0.326]],
    [[s * 0.174, 0.57, 0.315], [s * 0.183, 0.665, 0.325]],
    [[s * 0.183, 0.665, 0.325], [s * 0.168, 0.744, 0.333]],
    [[s * 0.262, 0.602, 0.322], [s * 0.314, 0.655, 0.328]],
    [[s * 0.314, 0.655, 0.328], [s * 0.334, 0.728, 0.335]],
  ]
  return (
    <group name={`antler-${side < 0 ? 'left' : 'right'}`}>
      {segments.map(([a, b], i) => (
        <Bone key={i} a={a} b={b} r={i === 0 ? 0.026 : 0.021} />
      ))}
    </group>
  )
}

const TAIL_GEO = new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.085, 0.015, -0.045),
    new THREE.Vector3(0.17, 0.045, -0.04),
    new THREE.Vector3(0.228, 0.105, 0.012),
    new THREE.Vector3(0.232, 0.165, 0.078),
  ]),
  14,
  0.036,
  5,
  false,
)

/** The black family dog, lying down with branching antlers and a bright red nose. */
export function AntlerDog({
  position,
  rotation = 0,
  scale = 0.8,
  pitch = 0,
  animate = true,
}: {
  position: V3
  rotation?: number
  scale?: number
  pitch?: number
  animate?: boolean
}) {
  const tail = useRef<THREE.Group>(null)
  const fur = mat('#25282c', 0.95)
  const furMid = mat('#34383c', 0.94)
  const furDark = mat('#15171a', 0.96)
  const nose = new THREE.MeshStandardMaterial({ color: '#e03537', emissive: '#731317', emissiveIntensity: 0.55, roughness: 0.3, flatShading: true })

  useFrame(({ clock }) => {
    if (!tail.current) return
    tail.current.rotation.y = animate ? 0.18 + Math.sin(clock.elapsedTime * 3.4) * 0.2 : 0.18
  })

  return (
    <group name="antler-dog" position={position} rotation={[pitch, rotation, 0]} scale={scale}>
      {/* torso, raised chest and haunches */}
      <mesh position={[0, 0.205, -0.035]} geometry={SOFT} scale={[0.202, 0.18, 0.335]} material={fur} castShadow receiveShadow />
      <mesh position={[0, 0.236, 0.19]} geometry={SOFT} scale={[0.185, 0.2, 0.2]} material={furMid} castShadow />
      <mesh position={[0, 0.225, -0.235]} geometry={SOFT} scale={[0.195, 0.175, 0.18]} material={furMid} castShadow />
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* tucked hind legs and big front paws */}
          <mesh position={[s * 0.155, 0.11, -0.19]} geometry={SOFT} scale={[0.09, 0.115, 0.17]} material={fur} castShadow />
          <mesh position={[s * 0.182, 0.062, 0.035]} rotation={[0, s * -0.08, 0]} geometry={SOFT} scale={[0.073, 0.058, 0.165]} material={furDark} castShadow />
          <mesh position={[s * 0.102, 0.072, 0.4]} rotation={[0, s * -0.07, 0]} geometry={SOFT} scale={[0.067, 0.06, 0.185]} material={furMid} castShadow />
          {[-1, 1].map((toe) => (
            <mesh key={toe} position={[s * 0.102 + toe * 0.032, 0.052, 0.555]} rotation={[0, s * -0.07, 0]} geometry={SOFT} scale={[0.025, 0.027, 0.058]} material={furDark} />
          ))}
        </group>
      ))}

      {/* shaggy head and long muzzle */}
      <mesh position={[0, 0.31, 0.315]} geometry={SOFT} scale={[0.148, 0.14, 0.155]} material={furDark} castShadow />
      <mesh position={[0, 0.325, 0.29]} geometry={SOFT} scale={[0.164, 0.1, 0.135]} material={furMid} />
      <mesh position={[0, 0.276, 0.442]} geometry={SOFT} scale={[0.088, 0.073, 0.125]} material={furDark} castShadow />
      <mesh position={[0, 0.289, 0.559]} geometry={SOFT} scale={[0.053, 0.046, 0.042]} material={nose} castShadow />
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* folded ears */}
          <mesh position={[s * 0.134, 0.35, 0.295]} rotation={[0.1, 0, s * 0.3]} geometry={SOFT} scale={[0.056, 0.105, 0.065]} material={furDark} castShadow />
          {/* tiny watchful eyes */}
          <mesh position={[s * 0.064, 0.36, 0.421]} geometry={SOFT} scale={[0.019, 0.022, 0.016]} material={mat('#0b0c0d', 0.3)} />
          <mesh position={[s * 0.068, 0.367, 0.433]} geometry={SOFT} scale={[0.006, 0.006, 0.005]} material={mat('#d4b37d', 0.4)} />
        </group>
      ))}
      {/* cheek tufts */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.108, 0.265, 0.39]} rotation={[0, 0, s * 0.38]} geometry={SOFT} scale={[0.055, 0.068, 0.075]} material={fur} />
      ))}

      {/* the antler headband visible across the crown in the reference */}
      <mesh position={[0, 0.397, 0.303]} rotation={[Math.PI / 2, 0, 0]} material={mat('#704b30', 0.82)} castShadow>
        <torusGeometry args={[0.129, 0.014, 5, 12]} />
      </mesh>
      <Antler side={-1} />
      <Antler side={1} />

      <group ref={tail} position={[0.12, 0.125, -0.35]}>
        <mesh geometry={TAIL_GEO} material={furDark} castShadow />
        <mesh position={[0.232, 0.165, 0.078]} geometry={SOFT} scale={[0.045, 0.045, 0.045]} material={fur} />
      </group>
    </group>
  )
}

type DollCast = Omit<DollProps, 'position' | 'rotation'> & { dx: number; dz: number }

const frontKids: DollCast[] = [
    { id: 'dark-haired-girl-amber-coat', dx: -1.088, dz: -0.36, scale: 0.75, width: 0.90, coat: '#b16d38', skin: '#d6a27e', hat: { color: '#bd8a45' }, hair: { color: '#2d2827', style: 'bob', fringe: true } },
    { id: 'blue-hoodie-boy', dx: -0.66, dz: -0.36, scale: 0.65, width: 0.94, coat: '#2e6481', skin: '#dcaa86', hat: { color: '#3a7895' }, hood: true, hair: { color: '#3d3029', style: 'short', fringe: true } },
    { id: 'green-hoodie-boy', dx: -0.252, dz: -0.36, scale: 0.61, width: 0.95, coat: '#528165', skin: '#d9a681', hat: { color: '#639475' }, hood: true, hair: { color: '#8b6a45', style: 'short', fringe: true } },
    { id: 'pink-baby', dx: 0.123, dz: -0.36, scale: 0.43, width: 1.07, coat: '#cb7596', skin: '#e0b18f', hat: { color: '#dd8ca8', pom: true }, hood: true, cords: false },
    { id: 'orange-hoodie-boy', dx: 0.493, dz: -0.36, scale: 0.58, width: 0.96, coat: '#a6532e', skin: '#d8a681', hat: { color: '#bf6d34' }, hood: true, hair: { color: '#6a4930', style: 'short', fringe: true } },
    { id: 'blonde-girl-gold-coat', dx: 0.909, dz: -0.36, scale: 0.75, width: 0.90, coat: '#ba8640', skin: '#ddab87', hat: { color: '#c5924d' }, hair: { color: '#a97b46', style: 'long', fringe: true } },
    { id: 'gray-hoodie-boy', dx: 1.318, dz: -0.36, scale: 0.53, width: 0.99, coat: '#4a5d6e', skin: '#d8a480', hat: { color: '#4a5d70' }, hood: true, hair: { color: '#3d3028', style: 'short', fringe: true } },
  ]

const middleAdults: DollCast[] = [
    { id: 'blonde-mother', dx: -0.453, dz: 0.0, scale: 0.70, width: 0.90, coat: '#b78140', skin: '#dcaa86', hat: { color: '#c5914e' }, hair: { color: '#a27643', style: 'long' } },
    { id: 'father-mustard-beanie', dx: 0.123, dz: 0.0, scale: 0.73, width: 0.94, coat: '#b37f40', skin: '#d7a27d', hat: { color: '#bd8948', pom: true }, hood: true, hair: { color: '#5c4431', style: 'short', fringe: true }, beard: { color: '#4d382a', scale: 0.98 }, glasses: '#493426' },
    { id: 'green-beanie-young-man', dx: 0.688, dz: 0.0, scale: 0.80, width: 0.74, coat: '#4b7b60', skin: '#d8a783', hat: { color: '#5a8c6d' }, hair: { color: '#8c6a46', style: 'short', fringe: true } },
  ]

const backGrandparents: DollCast[] = [
    { id: 'grandfather-slate-beard', dx: -0.92, dz: 0.36, scale: 0.77, width: 0.89, coat: '#566572', skin: '#d5a07c', beard: { color: '#594e43', scale: 1.02 } },
    { id: 'grandmother-cream-scarf', dx: -0.3, dz: 0.36, scale: 0.63, width: 1.02, coat: '#a9513b', skin: '#d7a17d', hair: { color: '#a9a7a3', style: 'bob' }, scarf: { color: '#d9c6a2', tail: true, side: 1, second: true } },
    { id: 'grandfather-blue-scarf', dx: 1.02, dz: 0.36, scale: 0.77, width: 0.88, coat: '#285b6d', skin: '#d3a07c', hair: { color: '#7b6957', style: 'short' }, glasses: '#49372b', scarf: { color: '#34758b', tail: true, side: -1 } },
  ]

/** The complete cast as it also appears, one by one, in the white character lab. */
export const CHARACTER_CAST = [...frontKids, ...middleAdults, ...backGrandparents]
export const CHARACTER_IDS = ['antler-dog', ...CHARACTER_CAST.map((c) => c.id)] as const

/** A single figure at model scale, used by the white-background review lab. */
export function CharacterFigure({ id }: { id: string }) {
  if (id === 'antler-dog') return <AntlerDog position={[0, 0, 0]} scale={1} animate={false} />
  const spec = CHARACTER_CAST.find((c) => c.id === id)
  if (!spec) return null
  const { dx: _dx, dz: _dz, scale: _scale, ...look } = spec
  return <Doll {...look} position={[0, 0, 0]} rotation={0} scale={1} />
}

/** All 13 people from the reference stand in a three-row family group on the bridge, dog included. */
export function VillageCharacters() {
  const bridgeZ = POND.z + 0.02
  // The whole group faces straight out over the bridge's front parapet.
  const facing = Math.PI
  const onBridge = (dx: number, dz: number, scale: number) => {
    const x = POND.x + dx
    return {
      position: [x, bridgeDeckHeight(x) + 0.004, bridgeZ + dz] as V3,
      rotation: facing,
      scale,
    }
  }

  // The antlered dog takes the end of the bridge, sitting beside the family in the middle row.
  const dogX = POND.x - 1.52
  const dogScale = 0.72

  return (
    <group name="village-characters">
      {CHARACTER_CAST.map(({ dx, dz, scale, ...look }) => (
        <Doll key={look.id} {...look} {...onBridge(dx, dz, scale ?? 1)} />
      ))}
      <AntlerDog position={[dogX, bridgeDeckHeight(dogX) + 0.004, bridgeZ + 0.26]} rotation={facing} scale={dogScale} />
    </group>
  )
}
