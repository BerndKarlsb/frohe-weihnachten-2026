import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { HumanCharacter, type CharacterPresetId } from './HumanKit'
import { ADULT_ROUTE, KID_ROUTE, type LoopPoint } from './characterRoutes'
import { POND, bridgeDeckHeight } from './Terrain'
import { snowHeight } from './world'

const ADULTS: CharacterPresetId[] = ['char01', 'char02', 'char03', 'char04', 'char05', 'char06', 'char07', 'char08']
const KIDS: CharacterPresetId[] = ['char09', 'char10', 'char11', 'char12', 'char13']

const ADULT_SPEED = 0.15
const KID_SPEED = 0.115

// Chosen for a pleasing spread around each loop and to reduce close passes on
// the loops' narrow return sections. All members of a group travel at the same
// speed, so the spacing stays stable for the whole lap.
const ADULT_PHASE = 0.9725
const KID_PHASE = 0.0675

const BRIDGE_Z = POND.z + 0.02
const BRIDGE_EDGE = 1.81
const BRIDGE_DECK_HALF_WIDTH = 0.43

type Walker = {
  preset: CharacterPresetId
  route: readonly LoopPoint[]
  phase: number
  speed: number
  seed: number
}

const WALKERS: Walker[] = [
  ...ADULTS.map((preset, i) => ({
    preset,
    route: ADULT_ROUTE,
    phase: ADULT_PHASE + i / ADULTS.length,
    speed: ADULT_SPEED,
    seed: 0.7 + i * 1.31,
  })),
  ...KIDS.map((preset, i) => ({
    preset,
    route: KID_ROUTE,
    phase: KID_PHASE + i / KIDS.length,
    speed: KID_SPEED,
    seed: 4.1 + i * 1.17,
  })),
]

/** Sample a closed, evenly arc-resampled loop at a normalized phase. */
function sampleRoute(route: readonly LoopPoint[], phase: number): [number, number] {
  const n = route.length
  const wrapped = ((phase % 1) + 1) % 1
  const u = wrapped * n
  const i = Math.floor(u) % n
  const j = (i + 1) % n
  const a = route[i]
  const b = route[j]
  const t = u - Math.floor(u)
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

function walkHeight(x: number, z: number) {
  // The blue loop crosses the bridge. Keep its walkers on the raised deck
  // instead of letting their feet sink into the pond / snow.
  const onBridge =
    Math.abs(z - BRIDGE_Z) <= BRIDGE_DECK_HALF_WIDTH &&
    Math.abs(x - POND.x) <= BRIDGE_EDGE
  return (onBridge ? bridgeDeckHeight(x) : snowHeight(x, z)) + 0.004
}

function poseAt(walker: Walker, seconds: number) {
  const phase = walker.phase + (seconds * walker.speed) / (walker.route.length * 0.04)
  const [x, z] = sampleRoute(walker.route, phase)
  const [ax, az] = sampleRoute(walker.route, phase + 0.012)
  return { x, z, yaw: Math.atan2(ax - x, az - z) }
}

const TAU = Math.PI * 2

function WalkerFigure({ walker }: { walker: Walker }) {
  const root = useRef<THREE.Group>(null)
  const tilt = useRef<THREE.Group>(null)
  const start = poseAt(walker, 0)
  const height = useRef(walkHeight(start.x, start.z))

  useFrame(({ clock }, dt) => {
    const g = root.current
    const t = tilt.current
    if (!g || !t) return

    const time = clock.elapsedTime
    const phase = walker.phase + (time * walker.speed) / (walker.route.length * 0.04)
    const [x, z] = sampleRoute(walker.route, phase)
    const [ax, az] = sampleRoute(walker.route, phase + 0.012)

    // Smoothly ride the bridge hump and step down at its ends.
    const targetY = walkHeight(x, z)
    height.current = THREE.MathUtils.damp(height.current, targetY, 5.5, Math.min(dt, 0.05))
    g.position.set(x, height.current, z)

    const yaw = Math.atan2(ax - x, az - z)
    const dyaw = Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y))
    g.rotation.y += dyaw * (1 - Math.exp(-11 * Math.min(dt, 0.05)))

    // Soft hover + a little fore-aft rock and side-to-side waddle. The tilt is
    // local to the walker, so it always reads correctly while they face around
    // the loop. Scales/heights themselves stay exactly as approved in HumanKit.
    const stride = time * (6.4 + (walker.seed % 0.5)) + walker.seed
    t.position.y = 0.045 + Math.sin(stride) * 0.026 + Math.sin(stride * 0.5 + 0.8) * 0.008
    t.rotation.x = Math.sin(stride + 0.75) * 0.036
    t.rotation.z = Math.sin(stride * 0.5 + 0.35) * 0.052
    t.rotation.y = Math.sin(stride * 0.5 + 1.1) * 0.025
  })

  return (
    <group
      ref={root}
      name={`walker-${walker.preset}`}
      position={[start.x, walkHeight(start.x, start.z), start.z]}
      rotation={[0, start.yaw, 0]}
      userData={{ skipOcclusion: true }}
    >
      <group ref={tilt} position={[0, 0.045, 0]}>
        <HumanCharacter preset={walker.preset} />
      </group>
    </group>
  )
}

/** The 13 HumanKit figures walking the two annotated loops. */
export function VillageCharacters() {
  return (
    <group name="village-characters">
      {WALKERS.map((walker) => (
        <WalkerFigure key={walker.preset} walker={walker} />
      ))}
    </group>
  )
}
