import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';
import { M, glowTex } from './materials';

export const TRAIN_COLORS = {
  gold: '#dca232',
  goldDark: '#b37e1e',
  red: '#c6312b',
  redDark: '#98211d',
  silver: '#bcc5cc',
  silverDark: '#8e98a0',
  iron: '#2b3036',
  ironLight: '#434a52',
  coal: '#1c1f22',
  wood: '#8f5c34',
  woodDark: '#6e4524',
  windowGlow: '#f6cf86',
  wreathGreen: '#2f6e3b',
  bowRed: '#d9322c',
} as const;

// ============================================================================
// 1. PROCEDURAL GEOMETRY HELPERS
// ============================================================================

function buildArchedRoofGeo(width: number, rise: number, thickness: number, length: number) {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  const steps = 6;

  shape.moveTo(-hw, 0);
  for (let i = 0; i <= steps; i++) {
    const u = -1 + (2 * i) / steps;
    const x = u * hw;
    const y = thickness + rise * Math.cos(u * Math.PI * 0.46);
    shape.lineTo(x, y);
  }
  shape.lineTo(hw, 0);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    steps: 1,
  });
  geom.translate(0, 0, -length * 0.5);
  geom.computeVertexNormals();
  return geom;
}

function buildFlaredBinWallGeo(
  wBot: number,
  wTop: number,
  lenBot: number,
  lenTop: number,
  height: number
) {
  const geom = new THREE.CylinderGeometry(1, 1, height, 4, 1, false);
  geom.rotateY(Math.PI * 0.25);
  const pos = geom.attributes.position;
  const r2 = Math.SQRT1_2;

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const isTop = y > 0;
    const sx = (isTop ? wTop : wBot) * 0.5 / r2;
    const sz = (isTop ? lenTop : lenBot) * 0.5 / r2;
    pos.setX(i, pos.getX(i) * sx);
    pos.setZ(i, pos.getZ(i) * sz);
  }
  geom.computeVertexNormals();
  return geom;
}

// ============================================================================
// 2. SHARED REUSABLE HARDWARE (Bogies, Chassis, Couplers, Wreaths, Garlands)
// ============================================================================

function TrainWheel({
  radius = 0.04,
  width = 0.018,
  hubColor = TRAIN_COLORS.ironLight,
  ...props
}: ThreeElements['group'] & { radius?: number; width?: number; hubColor?: string }) {
  return (
    <group {...props}>
      <mesh rotation={[0, 0, Math.PI * 0.5]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, width, 12]} />
        <meshStandardMaterial color={TRAIN_COLORS.iron} roughness={0.62} metalness={0.25} flatShading />
      </mesh>
      <mesh rotation={[0, 0, Math.PI * 0.5]} castShadow>
        <cylinderGeometry args={[radius * 0.56, radius * 0.56, width + 0.004, 8]} />
        <meshStandardMaterial color={hubColor} roughness={0.5} metalness={0.35} flatShading />
      </mesh>
    </group>
  );
}

/** 2-axle, 4-wheel bogie truck with treads grounded strictly on y = 0.000 */
function WheelBogie({ trackWidth = 0.21, ...props }: ThreeElements['group'] & { trackWidth?: number }) {
  const r = 0.04;
  const xOff = trackWidth * 0.5;
  const zAxle = 0.052;

  return (
    <group {...props}>
      {([-zAxle, zAxle] as const).map((z) => (
        <React.Fragment key={z}>
          <TrainWheel radius={r} position={[-xOff, r, z]} />
          <TrainWheel radius={r} position={[xOff, r, z]} />
          <mesh position={[0, r, z]} rotation={[0, 0, Math.PI * 0.5]}>
            <cylinderGeometry args={[0.008, 0.008, trackWidth, 6]} />
            <meshStandardMaterial color={TRAIN_COLORS.iron} roughness={0.7} flatShading />
          </mesh>
        </React.Fragment>
      ))}
      {([-1, 1] as const).map((s) => (
        <mesh key={s} position={[s * (xOff + 0.008), r + 0.006, 0]} castShadow>
          <boxGeometry args={[0.012, 0.024, 0.148]} />
          <meshStandardMaterial color={TRAIN_COLORS.ironLight} roughness={0.68} flatShading />
        </mesh>
      ))}
      <mesh position={[0, r + 0.026, 0]}>
        <boxGeometry args={[trackWidth * 0.85, 0.022, 0.048]} />
        <meshStandardMaterial color={TRAIN_COLORS.iron} roughness={0.72} flatShading />
      </mesh>
    </group>
  );
}

function Coupler({ z, dir }: { z: number; dir: 1 | -1 }) {
  return (
    <group position={[0, 0.088, z]}>
      <mesh position={[0, 0, dir * 0.016]} castShadow>
        <boxGeometry args={[0.022, 0.016, 0.034]} />
        <meshStandardMaterial color={TRAIN_COLORS.iron} roughness={0.7} flatShading />
      </mesh>
      <mesh position={[0, 0, dir * 0.034]} castShadow>
        <cylinderGeometry args={[0.015, 0.015, 0.022, 6]} />
        <meshStandardMaterial color={TRAIN_COLORS.ironLight} roughness={0.65} flatShading />
      </mesh>
    </group>
  );
}

function WagonUnderframe({
  length,
  width = 0.25,
  bogieZ,
  hasCouplerFront = true,
  hasCouplerRear = true,
}: {
  length: number;
  width?: number;
  bogieZ: number;
  hasCouplerFront?: boolean;
  hasCouplerRear?: boolean;
}) {
  const hz = length * 0.5;
  return (
    <group>
      <WheelBogie position={[0, 0, bogieZ]} />
      <WheelBogie position={[0, 0, -bogieZ]} />
      <mesh position={[0, 0.098, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.032, length]} />
        <meshStandardMaterial color={TRAIN_COLORS.iron} roughness={0.72} metalness={0.18} flatShading />
      </mesh>
      {([-1, 1] as const).map((dir) => (
        <mesh key={dir} position={[0, 0.096, dir * (hz + 0.006)]} castShadow>
          <boxGeometry args={[width + 0.012, 0.038, 0.014]} />
          <meshStandardMaterial color={TRAIN_COLORS.ironLight} roughness={0.68} flatShading />
        </mesh>
      ))}
      {hasCouplerFront && <Coupler z={hz + 0.008} dir={1} />}
      {hasCouplerRear && <Coupler z={-hz - 0.008} dir={-1} />}
    </group>
  );
}

function MiniWreath({ radius = 0.034, ...props }: ThreeElements['group'] & { radius?: number }) {
  return (
    <group {...props}>
      <mesh castShadow>
        <torusGeometry args={[radius, radius * 0.34, 5, 9]} />
        <meshStandardMaterial color={TRAIN_COLORS.wreathGreen} roughness={0.82} flatShading />
      </mesh>
      <mesh position={[0, radius * 0.92, radius * 0.2]} castShadow>
        <icosahedronGeometry args={[radius * 0.3, 0]} />
        <meshStandardMaterial color={TRAIN_COLORS.bowRed} roughness={0.65} flatShading />
      </mesh>
      {([-1, 1] as const).map((s) => (
        <mesh
          key={s}
          position={[s * radius * 0.32, radius * 0.62, radius * 0.22]}
          rotation={[0, 0, s * -0.45]}
        >
          <boxGeometry args={[radius * 0.24, radius * 0.5, radius * 0.16]} />
          <meshStandardMaterial color={TRAIN_COLORS.bowRed} roughness={0.65} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function SideGarlands({
  xAbs,
  y,
  zSpan,
  bays = 4,
}: {
  xAbs: number;
  y: number;
  zSpan: number;
  bays?: number;
}) {
  const step = zSpan / bays;
  const startZ = -zSpan * 0.5;

  return (
    <group>
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          {Array.from({ length: bays }, (_, i) => {
            const zMid = startZ + (i + 0.5) * step;
            return (
              <group key={i} position={[side * xAbs, y, zMid]}>
                <mesh rotation={[0, Math.PI * 0.5, Math.PI]} castShadow>
                  <torusGeometry args={[step * 0.46, 0.009, 5, 6, Math.PI]} />
                  <meshStandardMaterial color={TRAIN_COLORS.wreathGreen} roughness={0.84} flatShading />
                </mesh>
              </group>
            );
          })}
          {Array.from({ length: bays + 1 }, (_, i) => (
            <mesh key={`bow-${i}`} position={[side * (xAbs + 0.004), y + 0.004, startZ + i * step]}>
              <icosahedronGeometry args={[0.012, 0]} />
              <meshStandardMaterial color={TRAIN_COLORS.bowRed} roughness={0.65} flatShading />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// ============================================================================
// 3. WAGON 1: GOLD STEAM ENGINE WITH RED CABIN & SILVER ROOF (Max y = 0.61)
// ============================================================================

export function TrainSteamEngine(props: ThreeElements['group']) {
  const cabRoofGeo = useMemo(() => buildArchedRoofGeo(0.296, 0.048, 0.016, 0.246), []);
  const headlightTarget = useMemo(() => new THREE.Object3D(), []);

  const cowcatcherSlats = [-0.084, -0.056, -0.028, 0, 0.028, 0.056, 0.084];

  return (
    <group name="train-steam-engine" {...props}>
      {/* Main Iron Running Frame & Rear Coupler */}
      <mesh position={[0, 0.112, -0.03]} castShadow receiveShadow>
        <boxGeometry args={[0.23, 0.036, 0.58]} />
        <meshStandardMaterial color={TRAIN_COLORS.iron} roughness={0.72} metalness={0.2} flatShading />
      </mesh>
      <mesh position={[0, 0.132, 0.05]} castShadow receiveShadow>
        <boxGeometry args={[0.268, 0.014, 0.44]} />
        <meshStandardMaterial color={TRAIN_COLORS.goldDark} roughness={0.44} metalness={0.38} flatShading />
      </mesh>
      <Coupler z={-0.32} dir={-1} />

      {/* Rear Driving Wheels (r = 0.068 -> y = 0.000) & Front Pilot Wheels (r = 0.040 -> y = 0.000) */}
      {([-0.155, 0.015] as const).map((z) => (
        <React.Fragment key={z}>
          <TrainWheel radius={0.068} width={0.022} hubColor={TRAIN_COLORS.gold} position={[-0.116, 0.068, z]} />
          <TrainWheel radius={0.068} width={0.022} hubColor={TRAIN_COLORS.gold} position={[0.116, 0.068, z]} />
          <mesh position={[0, 0.068, z]} rotation={[0, 0, Math.PI * 0.5]}>
            <cylinderGeometry args={[0.011, 0.011, 0.23, 6]} />
            <meshStandardMaterial color={TRAIN_COLORS.iron} roughness={0.7} flatShading />
          </mesh>
        </React.Fragment>
      ))}
      <TrainWheel radius={0.04} width={0.018} hubColor={TRAIN_COLORS.gold} position={[-0.106, 0.04, 0.185]} />
      <TrainWheel radius={0.04} width={0.04 * 0.45} hubColor={TRAIN_COLORS.gold} position={[0.106, 0.04, 0.185]} />

      {/* Gold Steam Cylinders & Red Side Connecting Rods */}
      {([-1, 1] as const).map((s) => (
        <group key={s}>
          <mesh position={[s * 0.124, 0.088, 0.135]} rotation={[Math.PI * 0.5, 0, 0]} castShadow>
            <cylinderGeometry args={[0.032, 0.032, 0.082, 8]} />
            <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.38} metalness={0.42} flatShading />
          </mesh>
          <mesh position={[s * 0.134, 0.068, -0.07]} castShadow>
            <boxGeometry args={[0.01, 0.014, 0.19]} />
            <meshStandardMaterial color={TRAIN_COLORS.red} roughness={0.6} flatShading />
          </mesh>
          <mesh position={[s * 0.132, 0.078, 0.065]} rotation={[0.14, 0, 0]} castShadow>
            <boxGeometry args={[0.008, 0.011, 0.13]} />
            <meshStandardMaterial color={TRAIN_COLORS.silver} roughness={0.45} metalness={0.35} flatShading />
          </mesh>
        </group>
      ))}

      {/* Gold Cowcatcher / Front Pilot */}
      <group position={[0, 0, 0.255]}>
        <mesh position={[0, 0.108, 0.008]} castShadow>
          <boxGeometry args={[0.256, 0.032, 0.032]} />
          <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.38} metalness={0.42} flatShading />
        </mesh>
        <mesh position={[0, 0.024, 0.072]} castShadow>
          <boxGeometry args={[0.24, 0.016, 0.028]} />
          <meshStandardMaterial color={TRAIN_COLORS.goldDark} roughness={0.42} metalness={0.38} flatShading />
        </mesh>
        {cowcatcherSlats.map((x) => (
          <mesh key={x} position={[x, 0.066, 0.044]} rotation={[-0.64, 0, 0]} castShadow>
            <boxGeometry args={[0.013, 0.106, 0.012]} />
            <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.38} metalness={0.42} flatShading />
          </mesh>
        ))}
      </group>

      {/* Gold Cylindrical Boiler, Bands, Smokebox Front & Wreath */}
      <mesh position={[0, 0.252, 0.075]} rotation={[Math.PI * 0.5, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.106, 0.106, 0.35, 12]} />
        <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.36} metalness={0.44} flatShading />
      </mesh>
      {([-0.03, 0.075, 0.175] as const).map((z) => (
        <mesh key={z} position={[0, 0.252, z]} rotation={[Math.PI * 0.5, 0, 0]}>
          <cylinderGeometry args={[0.11, 0.11, 0.014, 12]} />
          <meshStandardMaterial color={TRAIN_COLORS.goldDark} roughness={0.42} metalness={0.4} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 0.252, 0.252]} rotation={[Math.PI * 0.5, 0, 0]} castShadow>
        <cylinderGeometry args={[0.094, 0.106, 0.018, 12]} />
        <meshStandardMaterial color={TRAIN_COLORS.goldDark} roughness={0.4} metalness={0.4} flatShading />
      </mesh>
      <MiniWreath radius={0.046} position={[0, 0.252, 0.268]} />

      {/* Headlamp, Flared Smokestack (top y = 0.61), Bell & Steam Dome */}
      <group position={[0, 0.384, 0.228]}>
        <mesh castShadow>
          <boxGeometry args={[0.048, 0.052, 0.044]} />
          <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.38} metalness={0.42} flatShading />
        </mesh>
        <mesh position={[0, 0, 0.023]} rotation={[Math.PI * 0.5, 0, 0]} material={M.lantern}>
          <cylinderGeometry args={[0.016, 0.016, 0.006, 8]} />
        </mesh>
        <sprite position={[0, 0, 0.035]} scale={[0.15, 0.15, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#ffd18a"
            transparent
            opacity={0.68}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
        {/* A small forward beam: the source sits just ahead of the boiler so the lamp doesn't wash out the engine. */}
        <primitive object={headlightTarget} position={[0, 0, 1.15]} />
        <spotLight
          position={[0, 0, 0.28]}
          target={headlightTarget}
          color="#ffd08a"
          intensity={1.8}
          distance={2.6}
          angle={0.34}
          penumbra={0.85}
          decay={2}
        />
      </group>

      {/* Smokestack */}
      <group position={[0, 0.35, 0.175]}>
        <mesh position={[0, 0.09, 0]} castShadow>
          <cylinderGeometry args={[0.032, 0.04, 0.19, 10]} />
          <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.36} metalness={0.44} flatShading />
        </mesh>
        <mesh position={[0, 0.205, 0]} castShadow>
          <cylinderGeometry args={[0.054, 0.032, 0.045, 10]} />
          <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.36} metalness={0.44} flatShading />
        </mesh>
        <mesh position={[0, 0.242, 0]} castShadow>
          <cylinderGeometry args={[0.038, 0.054, 0.032, 10]} />
          <meshStandardMaterial color={TRAIN_COLORS.goldDark} roughness={0.4} metalness={0.4} flatShading />
        </mesh>
      </group>

      {/* Bell & Steam Dome */}
      <mesh position={[0, 0.386, 0.088]} castShadow>
        <cylinderGeometry args={[0.014, 0.026, 0.038, 8]} />
        <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.34} metalness={0.48} flatShading />
      </mesh>
      <group position={[0, 0.352, 0.002]}>
        <mesh position={[0, 0.032, 0]} castShadow>
          <cylinderGeometry args={[0.044, 0.048, 0.068, 10]} />
          <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.36} metalness={0.44} flatShading />
        </mesh>
        <mesh position={[0, 0.066, 0]} castShadow>
          <icosahedronGeometry args={[0.043, 1]} />
          <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.36} metalness={0.44} flatShading />
        </mesh>
      </group>

      {/* Red Driver Cabin (-0.31 .. -0.09) with Genuine 3D Open Windows & Gold Trim */}
      <group position={[0, 0, -0.2]}>
        {/* Lower solid red cab walls */}
        <mesh position={[0, 0.235, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.272, 0.19, 0.218]} />
          <meshStandardMaterial color={TRAIN_COLORS.red} roughness={0.72} flatShading />
        </mesh>
        {/* Gold belt trim around cab waist */}
        <mesh position={[0, 0.332, 0]}>
          <boxGeometry args={[0.28, 0.014, 0.224]} />
          <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.4} metalness={0.4} flatShading />
        </mesh>
        {/* Upper red corner & center window pillars (leaves 2 open side windows per side + rear entry) */}
        {([-1, 1] as const).map((sx) => (
          <React.Fragment key={sx}>
            {([-0.094, 0, 0.094] as const).map((zP) => (
              <mesh key={zP} position={[sx * 0.124, 0.422, zP]} castShadow>
                <boxGeometry args={[0.024, 0.17, 0.028]} />
                <meshStandardMaterial color={TRAIN_COLORS.red} roughness={0.72} flatShading />
              </mesh>
            ))}
            {/* Gold window frames around the two side cab windows */}
            {([-0.047, 0.047] as const).map((zW) => (
              <group key={zW} position={[sx * 0.137, 0.42, zW]}>
                <mesh position={[0, 0.068, 0]}>
                  <boxGeometry args={[0.008, 0.01, 0.072]} />
                  <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.4} metalness={0.4} flatShading />
                </mesh>
                <mesh position={[0, -0.068, 0]}>
                  <boxGeometry args={[0.008, 0.01, 0.072]} />
                  <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.4} metalness={0.4} flatShading />
                </mesh>
                {/* Warm glass set just behind the open frame, so the cab windows glow like the village windows. */}
                <mesh position={[-sx * 0.005, 0, 0]} material={M.window}>
                  <boxGeometry args={[0.004, 0.13, 0.064]} />
                </mesh>
              </group>
            ))}
          </React.Fragment>
        ))}
        {/* Upper red header lintel under roof */}
        <mesh position={[0, 0.498, 0]} castShadow>
          <boxGeometry args={[0.272, 0.026, 0.218]} />
          <meshStandardMaterial color={TRAIN_COLORS.red} roughness={0.72} flatShading />
        </mesh>
        {/* Arched Silver Cab Roof (apex y = 0.574) */}
        <mesh geometry={cabRoofGeo} position={[0, 0.51, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={TRAIN_COLORS.silver} roughness={0.44} metalness={0.34} flatShading />
        </mesh>
      </group>
    </group>
  );
}

// ============================================================================
// 4. WAGON 2: SILVER OPEN COAL WAGON (Max y = 0.42)
// ============================================================================

export function TrainCoalWagon(props: ThreeElements['group']) {
  const flaredBinGeo = useMemo(
    () => buildFlaredBinWallGeo(0.236, 0.276, 0.41, 0.46, 0.21),
    []
  );

  // Deterministic faceted coal heap filling the open tender top
  const coalChunks = useMemo(() => {
    const items: Array<{ pos: [number, number, number]; scale: [number, number, number]; rot: [number, number, number] }> = [];
    for (let ix = -2; ix <= 2; ix++) {
      for (let iz = -4; iz <= 4; iz++) {
        const nx = ix / 2.2;
        const nz = iz / 4.3;
        const mound = Math.max(0, 1 - 0.55 * nx * nx - 0.65 * nz * nz);
        const hash = Math.sin(ix * 12.9898 + iz * 78.233) * 43758.5453;
        const frac = hash - Math.floor(hash);
        const y = 0.318 + mound * 0.072 + (frac - 0.5) * 0.016;
        const r = 0.026 + (1 - Math.abs(nx) * 0.3) * 0.01 + frac * 0.008;
        items.push({
          pos: [ix * 0.044 + (frac - 0.5) * 0.014, y, iz * 0.044 + (frac - 0.5) * 0.012],
          scale: [r * 1.15, r * 0.92, r * 1.1],
          rot: [frac * 3.1, frac * 5.2, frac * 2.4],
        });
      }
    }
    return items;
  }, []);

  return (
    <group name="train-coal-wagon" {...props}>
      <WagonUnderframe length={0.44} width={0.236} bogieZ={0.125} />

      {/* Flared Silver Tender Body */}
      <mesh geometry={flaredBinGeo} position={[0, 0.218, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={TRAIN_COLORS.silver} roughness={0.45} metalness={0.35} flatShading />
      </mesh>

      {/* Raised Top Rim Molding around Open Bin Perimeter */}
      {([-1, 1] as const).map((s) => (
        <React.Fragment key={s}>
          <mesh position={[s * 0.138, 0.33, 0]} castShadow>
            <boxGeometry args={[0.018, 0.018, 0.476]} />
            <meshStandardMaterial color={TRAIN_COLORS.silverDark} roughness={0.48} metalness={0.32} flatShading />
          </mesh>
          <mesh position={[0, 0.33, s * 0.23]} castShadow>
            <boxGeometry args={[0.292, 0.018, 0.018]} />
            <meshStandardMaterial color={TRAIN_COLORS.silverDark} roughness={0.48} metalness={0.32} flatShading />
          </mesh>
        </React.Fragment>
      ))}

      {/* Subtle Holly Accents on Silver Sides */}
      {([-1, 1] as const).map((sx) =>
        ([-0.145, 0.145] as const).map((zH) => (
          <group key={`${sx}-${zH}`} position={[sx * 0.133, 0.265, zH]}>
            <mesh position={[0, -0.008, -0.009]} rotation={[0.4, 0, 0]}>
              <boxGeometry args={[0.008, 0.022, 0.012]} />
              <meshStandardMaterial color={TRAIN_COLORS.wreathGreen} roughness={0.8} flatShading />
            </mesh>
            <mesh position={[0, -0.008, 0.009]} rotation={[-0.4, 0, 0]}>
              <boxGeometry args={[0.008, 0.022, 0.012]} />
              <meshStandardMaterial color={TRAIN_COLORS.wreathGreen} roughness={0.8} flatShading />
            </mesh>
            <mesh position={[sx * 0.003, 0.003, 0]}>
              <icosahedronGeometry args={[0.008, 0]} />
              <meshStandardMaterial color={TRAIN_COLORS.bowRed} roughness={0.6} flatShading />
            </mesh>
          </group>
        ))
      )}

      {/* Dark Coal Base Floor & Low-Poly Faceted Black Coal Chunks */}
      <mesh position={[0, 0.312, 0]}>
        <boxGeometry args={[0.256, 0.02, 0.44]} />
        <meshStandardMaterial color={TRAIN_COLORS.coal} roughness={0.9} flatShading />
      </mesh>
      {coalChunks.map((c, idx) => (
        <mesh key={idx} position={c.pos} rotation={c.rot} scale={c.scale} castShadow receiveShadow>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={TRAIN_COLORS.coal} roughness={0.86} metalness={0.05} flatShading />
        </mesh>
      ))}
    </group>
  );
}

// ============================================================================
// 5. WAGONS 3 & 4: SHARED PASSENGER COACH + SILVER ARCHED vs RED FLAT ROOF
// ============================================================================

function PassengerCoachBase({
  roofType,
  ...props
}: ThreeElements['group'] & { roofType: 'archedSilver' | 'flatRed' }) {
  const archedRoofGeo = useMemo(() => buildArchedRoofGeo(0.296, 0.062, 0.018, 0.596), []);
  const windowZ = [-0.165, -0.055, 0.055, 0.165];

  return (
    <group {...props}>
      <WagonUnderframe length={0.58} width={0.256} bogieZ={0.165} />

      {/* End Veranda Platforms & Iron Safety Railings (±Z) */}
      {([-1, 1] as const).map((dir) => {
        const zRail = dir * 0.284;
        return (
          <group key={dir}>
            <mesh position={[0, 0.2, zRail]} castShadow>
              <boxGeometry args={[0.246, 0.012, 0.012]} />
              <meshStandardMaterial color={TRAIN_COLORS.ironLight} roughness={0.68} flatShading />
            </mesh>
            {([-0.116, -0.044, 0.044, 0.116] as const).map((xP) => (
              <mesh key={xP} position={[xP, 0.156, zRail]} castShadow>
                <boxGeometry args={[0.01, 0.088, 0.01]} />
                <meshStandardMaterial color={TRAIN_COLORS.iron} roughness={0.7} flatShading />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Red Passenger Cabin Body (-0.235 .. +0.235) */}
      <mesh position={[0, 0.286, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.264, 0.344, 0.47]} />
        <meshStandardMaterial color={TRAIN_COLORS.red} roughness={0.72} flatShading />
      </mesh>

      {/* Gold Horizontal Waist Belt & Lower Trim */}
      <mesh position={[0, 0.262, 0]}>
        <boxGeometry args={[0.272, 0.014, 0.476]} />
        <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.42} metalness={0.38} flatShading />
      </mesh>
      <mesh position={[0, 0.124, 0]}>
        <boxGeometry args={[0.27, 0.014, 0.476]} />
        <meshStandardMaterial color={TRAIN_COLORS.redDark} roughness={0.76} flatShading />
      </mesh>

      {/* End Bulkhead Doors with Warm Window Panes (±Z) */}
      {([-1, 1] as const).map((dir) => (
        <group key={dir} position={[0, 0.268, dir * 0.237]}>
          <mesh>
            <boxGeometry args={[0.088, 0.256, 0.008]} />
            <meshStandardMaterial color={TRAIN_COLORS.redDark} roughness={0.75} flatShading />
          </mesh>
          <mesh position={[0, 0.052, dir * 0.004]} material={M.window}>
            <boxGeometry args={[0.058, 0.088, 0.006]} />
          </mesh>
        </group>
      ))}

      {/* 4 Warm-Lit Gold-Framed Windows per Side + Muntin Crossbars */}
      {([-1, 1] as const).map((sx) =>
        windowZ.map((zW) => (
          <group key={`${sx}-${zW}`} position={[sx * 0.134, 0.344, zW]}>
            <mesh>
              <boxGeometry args={[0.008, 0.104, 0.082]} />
              <meshStandardMaterial color={TRAIN_COLORS.gold} roughness={0.42} metalness={0.36} flatShading />
            </mesh>
            <mesh position={[sx * 0.003, 0, 0]} material={M.window}>
              <boxGeometry args={[0.005, 0.086, 0.066]} />
            </mesh>
            <mesh position={[sx * 0.006, 0, 0]}>
              <boxGeometry args={[0.004, 0.088, 0.007]} />
              <meshStandardMaterial color={TRAIN_COLORS.goldDark} roughness={0.45} flatShading />
            </mesh>
            <mesh position={[sx * 0.006, 0, 0]}>
              <boxGeometry args={[0.004, 0.007, 0.068]} />
              <meshStandardMaterial color={TRAIN_COLORS.goldDark} roughness={0.45} flatShading />
            </mesh>
          </group>
        ))
      )}

      {/* Festive Side Garlands under Eaves & Center Side Wreaths */}
      <SideGarlands xAbs={0.137} y={0.436} zSpan={0.44} bays={4} />
      <MiniWreath radius={0.032} position={[-0.14, 0.195, 0]} rotation={[0, -Math.PI * 0.5, 0]} />
      <MiniWreath radius={0.032} position={[0.14, 0.195, 0]} rotation={[0, Math.PI * 0.5, 0]} />

      {/* Roof Variant */}
      {roofType === 'archedSilver' ? (
        <group>
          <mesh geometry={archedRoofGeo} position={[0, 0.458, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={TRAIN_COLORS.silver} roughness={0.44} metalness={0.34} flatShading />
          </mesh>
          {([-0.13, 0.13] as const).map((zV) => (
            <mesh key={zV} position={[0, 0.544, zV]} castShadow>
              <cylinderGeometry args={[0.018, 0.022, 0.022, 8]} />
              <meshStandardMaterial color={TRAIN_COLORS.silverDark} roughness={0.48} metalness={0.32} flatShading />
            </mesh>
          ))}
        </group>
      ) : (
        /* Flat All-Red Roof (max y = 0.495) */
        <group position={[0, 0.458, 0]}>
          <mesh position={[0, 0.01, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.298, 0.02, 0.596]} />
            <meshStandardMaterial color={TRAIN_COLORS.redDark} roughness={0.74} flatShading />
          </mesh>
          <mesh position={[0, 0.028, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.284, 0.018, 0.582]} />
            <meshStandardMaterial color={TRAIN_COLORS.red} roughness={0.7} flatShading />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** Wagon 3: Red Passenger Wagon with Arched Silver Roof (Max y = 0.555) */
export function TrainPassengerSilverRoof(props: ThreeElements['group']) {
  return <PassengerCoachBase name="train-passenger-silver-roof" roofType="archedSilver" {...props} />;
}

/** Wagon 4: All-Red Passenger Wagon with Flat Red Roof (Max y = 0.495) */
export function TrainPassengerRedFlatRoof(props: ThreeElements['group']) {
  return <PassengerCoachBase name="train-passenger-red-flat-roof" roofType="flatRed" {...props} />;
}

// ============================================================================
// 6. WAGON 5: EMPTY WOODEN FENCED CARGO WAGON (Open Top, Max y = 0.375)
// ============================================================================

export function TrainCargoWagon(props: ThreeElements['group']) {
  const plankXs = [-0.105, -0.07, -0.035, 0, 0.035, 0.07, 0.105];
  const sidePostZs = [-0.238, -0.08, 0.08, 0.238];
  const slatYs = [0.186, 0.26, 0.334];
  const braceBays: Array<{ zMid: number; tilt: number }> = [
    { zMid: -0.159, tilt: 0.92 },
    { zMid: 0, tilt: -0.92 },
    { zMid: 0.159, tilt: 0.92 },
  ];

  return (
    <group name="train-cargo-wagon" {...props}>
      <WagonUnderframe length={0.51} width={0.252} bogieZ={0.145} />

      {/* Planked Open-Top Wooden Cargo Floor (y = 0.114 .. 0.132, completely empty above) */}
      {plankXs.map((x, idx) => (
        <mesh key={x} position={[x, 0.123, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.031, 0.018, 0.492]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? TRAIN_COLORS.wood : TRAIN_COLORS.woodDark}
            roughness={0.86}
            flatShading
          />
        </mesh>
      ))}

      {/* Perimeter Timber Bed Sill */}
      {([-1, 1] as const).map((s) => (
        <React.Fragment key={s}>
          <mesh position={[s * 0.13, 0.126, 0]} castShadow>
            <boxGeometry args={[0.016, 0.026, 0.506]} />
            <meshStandardMaterial color={TRAIN_COLORS.woodDark} roughness={0.86} flatShading />
          </mesh>
          <mesh position={[0, 0.126, s * 0.246]} castShadow>
            <boxGeometry args={[0.276, 0.026, 0.016]} />
            <meshStandardMaterial color={TRAIN_COLORS.woodDark} roughness={0.86} flatShading />
          </mesh>
        </React.Fragment>
      ))}

      {/* Long Side Fences (±X): 4 Vertical Stake Posts, 3 Horizontal Slats & 3 Diagonal Braces */}
      {([-1, 1] as const).map((sx) => (
        <group key={sx}>
          {sidePostZs.map((zP) => (
            <mesh key={zP} position={[sx * 0.132, 0.254, zP]} castShadow receiveShadow>
              <boxGeometry args={[0.018, 0.242, 0.02]} />
              <meshStandardMaterial color={TRAIN_COLORS.woodDark} roughness={0.86} flatShading />
            </mesh>
          ))}
          {slatYs.map((yS) => (
            <mesh key={yS} position={[sx * 0.125, yS, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.012, 0.032, 0.488]} />
              <meshStandardMaterial color={TRAIN_COLORS.wood} roughness={0.84} flatShading />
            </mesh>
          ))}
          {braceBays.map(({ zMid, tilt }) => (
            <mesh
              key={zMid}
              position={[sx * 0.131, 0.258, zMid]}
              rotation={[sx * tilt, 0, 0]}
              castShadow
            >
              <boxGeometry args={[0.01, 0.022, 0.188]} />
              <meshStandardMaterial color={TRAIN_COLORS.wood} roughness={0.84} flatShading />
            </mesh>
          ))}
        </group>
      ))}

      {/* Front & Rear End Fences (±Z): 2 Inner Stake Posts & 3 Horizontal Slats */}
      {([-1, 1] as const).map((sz) => (
        <group key={sz}>
          {([-0.048, 0.048] as const).map((xP) => (
            <mesh key={xP} position={[xP, 0.254, sz * 0.244]} castShadow receiveShadow>
              <boxGeometry args={[0.02, 0.242, 0.018]} />
              <meshStandardMaterial color={TRAIN_COLORS.woodDark} roughness={0.86} flatShading />
            </mesh>
          ))}
          {slatYs.map((yS) => (
            <mesh key={yS} position={[0, yS, sz * 0.238]} castShadow receiveShadow>
              <boxGeometry args={[0.252, 0.032, 0.012]} />
              <meshStandardMaterial color={TRAIN_COLORS.wood} roughness={0.84} flatShading />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// Numbered aliases for lab harness routes (e.g. /?lab=wagon01)
export const Wagon01 = TrainSteamEngine;
export const Wagon02 = TrainCoalWagon;
export const Wagon03 = TrainPassengerSilverRoof;
export const Wagon04 = TrainPassengerRedFlatRoof;
export const Wagon05 = TrainCargoWagon;

/** Optional full coupled 5-unit Christmas train lined up along +Z */
export function ChristmasTrainConsist(props: ThreeElements['group']) {
  return (
    <group name="christmas-train-consist" {...props}>
      <TrainSteamEngine position={[0, 0, 1.19]} />
      <TrainCoalWagon position={[0, 0, 0.595]} />
      <TrainPassengerSilverRoof position={[0, 0, 0.02]} />
      <TrainPassengerRedFlatRoof position={[0, 0, -0.61]} />
      <TrainCargoWagon position={[0, 0, -1.21]} />
    </group>
  );
}

export default ChristmasTrainConsist;
