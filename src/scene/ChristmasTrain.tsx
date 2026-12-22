import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime } from '../runtime'
import {
  TRAIN_COLORS,
  TrainCargoWagon,
  TrainCoalWagon,
  TrainPassengerRedFlatRoof,
  TrainPassengerSilverRoof,
  TrainSteamEngine,
} from './TrainKit'

/** Centreline of the narrow flat wooden band between the snow and the outer lip. */
const TRACK_RADIUS = 5.275
const RIM_Y = 0.625
const TIE_COUNT = 128
const TIE_HEIGHT = 0.026
const TRAIN_SCALE = 2
const TIE_LENGTH = 0.37 * TRAIN_SCALE
const GAUGE = 0.111 * TRAIN_SCALE
const RAIL_RADIUS = 0.012
const RAIL_Y = RIM_Y + TIE_HEIGHT + RAIL_RADIUS
const TRAIN_Y = RAIL_Y + RAIL_RADIUS

// One continuous lap takes roughly a minute and a half.
const TRAIN_SPEED = 0.38
const TRAIN_START = -0.22

const RAIL_RADII = [TRACK_RADIUS - GAUGE, TRACK_RADIUS + GAUGE]

/** Wagons follow the same circular path independently, so every car is tangent to its own arc. */
const WAGONS = [
  { Component: TrainSteamEngine, z: 1.19 },
  { Component: TrainCoalWagon, z: 0.595 },
  { Component: TrainPassengerSilverRoof, z: 0.02 },
  { Component: TrainPassengerRedFlatRoof, z: -0.61 },
  { Component: TrainCargoWagon, z: -1.21 },
] as const

const Y_AXIS = new THREE.Vector3(0, 1, 0)

function Track() {
  const ties = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ties.current
    if (!mesh) return
    const matrix = new THREE.Matrix4()
    const position = new THREE.Vector3()
    const quaternion = new THREE.Quaternion()
    const scale = new THREE.Vector3(1, 1, 1)

    for (let i = 0; i < TIE_COUNT; i++) {
      const angle = (i / TIE_COUNT) * Math.PI * 2
      position.set(Math.sin(angle) * TRACK_RADIUS, RIM_Y + TIE_HEIGHT / 2, Math.cos(angle) * TRACK_RADIUS)
      quaternion.setFromAxisAngle(Y_AXIS, angle)
      matrix.compose(position, quaternion, scale)
      mesh.setMatrixAt(i, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [])

  return (
    <group name="rim-railway-track">
      <instancedMesh ref={ties} args={[undefined, undefined, TIE_COUNT]} castShadow receiveShadow>
        <boxGeometry args={[0.062, TIE_HEIGHT, TIE_LENGTH]} />
        <meshStandardMaterial color="#5c3d23" roughness={0.86} metalness={0.02} flatShading />
      </instancedMesh>
      {RAIL_RADII.map((radius) => (
        <mesh key={radius} position={[0, RAIL_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <torusGeometry args={[radius, RAIL_RADIUS, 5, 180]} />
          <meshStandardMaterial
            color={TRAIN_COLORS.gold}
            roughness={0.34}
            metalness={0.48}
            flatShading
          />
        </mesh>
      ))}
    </group>
  )
}

function trainAngle(zOffset: number, time: number) {
  return TRAIN_START + (time * TRAIN_SPEED + zOffset * TRAIN_SCALE) / TRACK_RADIUS
}

function placeOnRim(group: THREE.Group, angle: number) {
  group.position.set(Math.sin(angle) * TRACK_RADIUS, TRAIN_Y, Math.cos(angle) * TRACK_RADIUS)
  // Model forward is +Z. At this yaw it points along the tangent of increasing angle.
  group.rotation.y = angle + Math.PI / 2
}

/** A low-poly Christmas train circling the wooden rim of the village platter. */
export function ChristmasTrain() {
  const units = useRef<Array<THREE.Group | null>>([])

  useFrame(({ clock }) => {
    const time = runtime.photoTrainTime ?? clock.elapsedTime
    for (let i = 0; i < WAGONS.length; i++) {
      const group = units.current[i]
      if (!group) continue
      placeOnRim(group, trainAngle(WAGONS[i].z, time))
    }
  })

  return (
    <group name="rim-christmas-train" userData={{ skipOcclusion: true }}>
      <Track />
      {WAGONS.map(({ Component, z }, i) => (
        <group
          key={i}
          ref={(group) => {
            units.current[i] = group
          }}
          scale={TRAIN_SCALE}
        >
          <Component />
        </group>
      ))}
    </group>
  )
}
