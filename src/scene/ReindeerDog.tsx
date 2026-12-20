import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';
import { glowTex } from './materials';

export const DOG_DEFAULT_COLORS = {
  coat: '#222528',
  eyes: '#101214',
  noseRed: '#e33537',
  noseDark: '#151719',
  antlers: '#7e593d',
  headband: '#4b3626',
} as const;

const NECK_PIVOT: [number, number, number] = [0, 0.255, 0.118];

function pushTriOutward(
  out: number[],
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  ref: THREE.Vector3
) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const acx = c.x - a.x;
  const acy = c.y - a.y;
  const acz = c.z - a.z;
  const nx = aby * acz - abz * acy;
  const ny = abz * acx - abx * acz;
  const nz = abx * acy - aby * acx;

  if (nx * ref.x + ny * ref.y + nz * ref.z >= 0) {
    out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  } else {
    out.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
  }
}

/**
 * Lofts a closed, watertight 3D manifold through ordered convex cross-section rings,
 * verifying outward triangle winding on every quad and end cap.
 */
function buildClosedLoft(rings: THREE.Vector3[][]): THREE.BufferGeometry {
  const positions: number[] = [];
  const ringCount = rings.length;
  const segCount = rings[0].length;

  const centroids = rings.map((ring) => {
    const c = new THREE.Vector3();
    for (const p of ring) c.add(p);
    return c.multiplyScalar(1 / ring.length);
  });

  const quadMid = new THREE.Vector3();
  const axisMid = new THREE.Vector3();
  const outward = new THREE.Vector3();

  for (let r = 0; r < ringCount - 1; r++) {
    const rA = rings[r];
    const rB = rings[r + 1];
    axisMid.addVectors(centroids[r], centroids[r + 1]).multiplyScalar(0.5);

    for (let j = 0; j < segCount; j++) {
      const jNext = (j + 1) % segCount;
      const p00 = rA[j];
      const p10 = rA[jNext];
      const p11 = rB[jNext];
      const p01 = rB[j];

      quadMid.copy(p00).add(p10).add(p11).add(p01).multiplyScalar(0.25);
      outward.subVectors(quadMid, axisMid);
      pushTriOutward(positions, p00, p10, p11, outward);
      pushTriOutward(positions, p00, p11, p01, outward);
    }
  }

  outward.subVectors(centroids[0], centroids[1]);
  if (outward.lengthSq() < 1e-10) outward.set(0, 0, -1);
  for (let j = 0; j < segCount; j++) {
    pushTriOutward(positions, centroids[0], rings[0][j], rings[0][(j + 1) % segCount], outward);
  }

  const last = ringCount - 1;
  outward.subVectors(centroids[last], centroids[last - 1]);
  if (outward.lengthSq() < 1e-10) outward.set(0, 0, 1);
  for (let j = 0; j < segCount; j++) {
    pushTriOutward(
      positions,
      centroids[last],
      rings[last][j],
      rings[last][(j + 1) % segCount],
      outward
    );
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

function shiftPivot(
  geom: THREE.BufferGeometry,
  pivot: [number, number, number]
): THREE.BufferGeometry {
  geom.translate(-pivot[0], -pivot[1], -pivot[2]);
  return geom;
}

/**
 * Lofts a multi-sided tube along a 3D spine `[x, y, z, rx, ry]` without twist.
 */
function buildSpineTube(
  nodes: Array<[number, number, number, number, number]>,
  sides: number,
  sideSign: 1 | -1 = 1,
  clampGround = false
): THREE.BufferGeometry {
  const rings: THREE.Vector3[][] = nodes.map((n, idx) => {
    const prev = nodes[Math.max(0, idx - 1)];
    const next = nodes[Math.min(nodes.length - 1, idx + 1)];
    const tangent = new THREE.Vector3(
      sideSign * (next[0] - prev[0]),
      next[1] - prev[1],
      next[2] - prev[2]
    ).normalize();

    const ref = Math.abs(tangent.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const axisU = new THREE.Vector3().crossVectors(ref, tangent).normalize();
    const axisV = new THREE.Vector3().crossVectors(tangent, axisU).normalize();
    const center = new THREE.Vector3(sideSign * n[0], n[1], n[2]);

    const ring: THREE.Vector3[] = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const p = center
        .clone()
        .addScaledVector(axisU, n[3] * Math.cos(a))
        .addScaledVector(axisV, n[4] * Math.sin(a));
      if (clampGround) p.y = Math.max(0, p.y);
      ring.push(p);
    }
    return ring;
  });

  return buildClosedLoft(rings);
}

// 1. Torso: [z, yBot, yTop, rx, shoulderFactor]
function buildDogTorso(): THREE.BufferGeometry {
  const slices: Array<[number, number, number, number, number]> = [
    [-0.332, 0.086, 0.146, 0.036, 0.55],
    [-0.296, 0.026, 0.2, 0.075, 0.62],
    [-0.222, 0.003, 0.228, 0.095, 0.65],
    [-0.125, 0.003, 0.24, 0.088, 0.6],
    [-0.015, 0.003, 0.266, 0.104, 0.64],
    [0.088, 0.008, 0.29, 0.11, 0.68],
    [0.16, 0.042, 0.26, 0.089, 0.6],
    [0.2, 0.096, 0.214, 0.046, 0.52],
  ];

  const rings = slices.map(([z, yBot, yTop, rx, sf]) => {
    const h = yTop - yBot;
    const yMid = 0.5 * (yBot + yTop);
    return [
      new THREE.Vector3(0, yTop, z),
      new THREE.Vector3(rx * sf, yTop - 0.13 * h, z),
      new THREE.Vector3(rx, yMid + 0.14 * h, z),
      new THREE.Vector3(rx * 0.92, yMid - 0.22 * h, z),
      new THREE.Vector3(rx * 0.48, yBot + 0.06 * h, z),
      new THREE.Vector3(0, yBot, z),
      new THREE.Vector3(-rx * 0.48, yBot + 0.06 * h, z),
      new THREE.Vector3(-rx * 0.92, yMid - 0.22 * h, z),
      new THREE.Vector3(-rx, yMid + 0.14 * h, z),
      new THREE.Vector3(-rx * sf, yTop - 0.13 * h, z),
    ];
  });

  return buildClosedLoft(rings);
}

// 2. Muscular front shoulders: [cx, cy, cz, rx, rz]
function buildFrontUpperLeg(side: 1 | -1): THREE.BufferGeometry {
  const specs: Array<[number, number, number, number, number]> = [
    [0.076, 0.236, 0.098, 0.034, 0.047],
    [0.088, 0.17, 0.09, 0.036, 0.045],
    [0.09, 0.1, 0.081, 0.032, 0.04],
    [0.086, 0.038, 0.075, 0.027, 0.034],
    [0.085, 0.018, 0.077, 0.022, 0.027],
  ];

  const rings = specs.map(([cx, cy, cz, rx, rz]) =>
    Array.from({ length: 8 }, (_, k) => {
      const a = (k / 8) * Math.PI * 2;
      return new THREE.Vector3(side * (cx + rx * Math.cos(a)), cy, cz + rz * Math.sin(a));
    })
  );

  return buildClosedLoft(rings);
}

// 3. Extended all-black forearm & paw grounded on y = 0.000: [cx, z, halfW, height]
function buildFrontForearmAndPaw(side: 1 | -1): THREE.BufferGeometry {
  const specs: Array<[number, number, number, number]> = [
    [0.085, 0.048, 0.022, 0.046],
    [0.086, 0.078, 0.028, 0.056],
    [0.088, 0.19, 0.025, 0.046],
    [0.09, 0.304, 0.023, 0.036],
    [0.092, 0.348, 0.027, 0.038],
    [0.093, 0.392, 0.026, 0.028],
    [0.093, 0.42, 0.017, 0.013],
  ];

  const rings = specs.map(([cx, z, hw, h]) => [
    new THREE.Vector3(side * (cx - hw * 0.78), 0, z),
    new THREE.Vector3(side * (cx + hw * 0.78), 0, z),
    new THREE.Vector3(side * (cx + hw), h * 0.45, z),
    new THREE.Vector3(side * (cx + hw * 0.68), h * 0.88, z),
    new THREE.Vector3(side * cx, h, z),
    new THREE.Vector3(side * (cx - hw * 0.68), h * 0.88, z),
    new THREE.Vector3(side * (cx - hw), h * 0.45, z),
  ]);

  return buildClosedLoft(rings);
}

// 4. Hind haunch / thigh: [xIn, xOut, yBot, yTop, z]
function buildHindThigh(side: 1 | -1): THREE.BufferGeometry {
  const specs: Array<[number, number, number, number, number]> = [
    [0.048, 0.086, 0.058, 0.188, -0.282],
    [0.056, 0.118, 0.03, 0.194, -0.215],
    [0.062, 0.123, 0.022, 0.172, -0.145],
    [0.068, 0.113, 0.022, 0.124, -0.082],
    [0.074, 0.098, 0.03, 0.088, -0.052],
  ];

  const rings = specs.map(([xIn, xOut, yBot, yTop, z]) => {
    const xMid = 0.5 * (xIn + xOut);
    const yMid = 0.5 * (yBot + yTop);
    return [
      new THREE.Vector3(side * xMid, yTop, z),
      new THREE.Vector3(side * (xOut - 0.006), yTop - 0.022, z),
      new THREE.Vector3(side * xOut, yMid + 0.008, z),
      new THREE.Vector3(side * (xOut - 0.005), yBot + 0.018, z),
      new THREE.Vector3(side * xMid, yBot, z),
      new THREE.Vector3(side * xIn, yMid, z),
    ];
  });

  return buildClosedLoft(rings);
}

// 5. Folded lower hind leg & paw grounded on y = 0.000: [cx, z, halfW, height]
function buildHindLowerLegAndPaw(side: 1 | -1): THREE.BufferGeometry {
  const specs: Array<[number, number, number, number]> = [
    [0.098, -0.292, 0.017, 0.036],
    [0.105, -0.252, 0.022, 0.044],
    [0.111, -0.172, 0.021, 0.034],
    [0.114, -0.106, 0.024, 0.033],
    [0.113, -0.066, 0.016, 0.013],
  ];

  const rings = specs.map(([cx, z, hw, h]) => [
    new THREE.Vector3(side * (cx - hw * 0.8), 0, z),
    new THREE.Vector3(side * (cx + hw * 0.8), 0, z),
    new THREE.Vector3(side * (cx + hw), h * 0.48, z),
    new THREE.Vector3(side * cx, h, z),
    new THREE.Vector3(side * (cx - hw), h * 0.48, z),
  ]);

  return buildClosedLoft(rings);
}

// 6. Grounded Labrador tail with lateral curl
function buildDogTail(tailCurl: number): THREE.BufferGeometry {
  return buildSpineTube(
    [
      [0, 0.128, -0.312, 0.027, 0.026],
      [0.01 * tailCurl, 0.092, -0.362, 0.025, 0.023],
      [0.028 * tailCurl, 0.05, -0.412, 0.022, 0.02],
      [0.052 * tailCurl, 0.02, -0.46, 0.019, 0.017],
      [0.076 * tailCurl, 0.013, -0.506, 0.015, 0.014],
      [0.094 * tailCurl, 0.008, -0.542, 0.009, 0.008],
    ],
    7,
    1,
    true
  );
}

// 7. Thick faceted neck
function buildDogNeck(): THREE.BufferGeometry {
  const levels: Array<[number, number, number, number]> = [
    [0.208, 0.094, 0.082, 0.085],
    [0.264, 0.115, 0.071, 0.075],
    [0.316, 0.133, 0.061, 0.065],
    [0.356, 0.145, 0.052, 0.055],
  ];

  const rings = levels.map(([y, cz, rx, rz]) =>
    Array.from({ length: 10 }, (_, k) => {
      const a = (k / 10) * Math.PI * 2;
      return new THREE.Vector3(rx * Math.sin(a), y, cz + rz * Math.cos(a));
    })
  );

  return shiftPivot(buildClosedLoft(rings), NECK_PIVOT);
}

// 8. Sculpted Labrador cranium, brow stop, muzzle & lower jaw: [z, yBot, yTop, rxCrown, rxCheek, rxJaw]
function buildDogHead(): THREE.BufferGeometry {
  const slices: Array<[number, number, number, number, number, number]> = [
    [0.082, 0.322, 0.382, 0.04, 0.044, 0.034],
    [0.112, 0.298, 0.404, 0.066, 0.07, 0.054],
    [0.152, 0.285, 0.41, 0.074, 0.077, 0.058],
    [0.194, 0.282, 0.397, 0.068, 0.071, 0.053],
    [0.216, 0.28, 0.353, 0.044, 0.059, 0.046],
    [0.258, 0.281, 0.345, 0.036, 0.046, 0.035],
    [0.298, 0.287, 0.337, 0.031, 0.038, 0.028],
    [0.324, 0.299, 0.329, 0.021, 0.025, 0.019],
  ];

  const rings = slices.map(([z, yBot, yTop, rxC, rxK, rxJ]) => {
    const h = yTop - yBot;
    const yMid = 0.5 * (yBot + yTop);
    return [
      new THREE.Vector3(0, yTop, z),
      new THREE.Vector3(rxC * 0.72, yTop - 0.08 * h, z),
      new THREE.Vector3(rxC, yMid + 0.2 * h, z),
      new THREE.Vector3(rxK, yMid - 0.12 * h, z),
      new THREE.Vector3(rxJ, yBot + 0.14 * h, z),
      new THREE.Vector3(0, yBot, z),
      new THREE.Vector3(-rxJ, yBot + 0.14 * h, z),
      new THREE.Vector3(-rxK, yMid - 0.12 * h, z),
      new THREE.Vector3(-rxC, yMid + 0.2 * h, z),
      new THREE.Vector3(-rxC * 0.72, yTop - 0.08 * h, z),
    ];
  });

  return shiftPivot(buildClosedLoft(rings), NECK_PIVOT);
}

// 9. Floppy triangular retriever ear lofted cleanly along its drape curve
function buildFloppyEar(side: 1 | -1): THREE.BufferGeometry {
  const geom = buildSpineTube(
    [
      [0.055, 0.376, 0.142, 0.019, 0.007],
      [0.081, 0.383, 0.145, 0.025, 0.008],
      [0.101, 0.357, 0.149, 0.029, 0.008],
      [0.11, 0.324, 0.152, 0.027, 0.007],
      [0.106, 0.296, 0.154, 0.017, 0.0055],
      [0.101, 0.283, 0.155, 0.007, 0.0035],
    ],
    6,
    side
  );
  return shiftPivot(geom, NECK_PIVOT);
}

// 10. Low-poly eye & Rudolph red nose bulb
function buildDogEye(side: 1 | -1): THREE.BufferGeometry {
  const geom = new THREE.IcosahedronGeometry(1, 0);
  geom.scale(0.008, 0.0075, 0.0085);
  geom.translate(side * 0.043, 0.366, 0.203);
  return shiftPivot(geom, NECK_PIVOT);
}

function buildNoseBulb(): THREE.BufferGeometry {
  const geom = new THREE.IcosahedronGeometry(1, 1);
  geom.scale(0.024, 0.021, 0.023);
  geom.translate(0, 0.326, 0.328);
  geom.computeVertexNormals();
  return shiftPivot(geom, NECK_PIVOT);
}

// 11. Antler headband & 4-point branched reindeer antlers
function buildAntlerHeadband(): THREE.BufferGeometry {
  const steps = 10;
  const cy = 0.342;
  const cz = 0.168;
  const hw = 0.008;

  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= steps; i++) {
    const phi = THREE.MathUtils.lerp(-1.14, 1.14, i / steps);
    const s = Math.sin(phi);
    const c = Math.cos(phi);
    const xIn = 0.071 * s;
    const yIn = cy + 0.064 * c;
    const xOut = 0.081 * s;
    const yOut = cy + 0.074 * c;
    const xMid = 0.5 * (xIn + xOut);
    const yMid = 0.5 * (yIn + yOut);

    rings.push([
      new THREE.Vector3(xIn, yIn, cz + hw * 0.8),
      new THREE.Vector3(xMid, yMid, cz + hw),
      new THREE.Vector3(xOut, yOut, cz + hw * 0.8),
      new THREE.Vector3(xOut, yOut, cz - hw * 0.8),
      new THREE.Vector3(xMid, yMid, cz - hw),
      new THREE.Vector3(xIn, yIn, cz - hw * 0.8),
    ]);
  }

  return shiftPivot(buildClosedLoft(rings), NECK_PIVOT);
}

function buildSideAntlerParts(side: 1 | -1): THREE.BufferGeometry[] {
  const branch = (pts: Array<[number, number, number, number]>) =>
    shiftPivot(
      buildSpineTube(
        pts.map(([x, y, z, r]) => [x, y, z, r, r]),
        6,
        side
      ),
      NECK_PIVOT
    );

  return [
    // Main sweeping antler beam (tips at y = 0.594)
    branch([
      [0.045, 0.398, 0.168, 0.0115],
      [0.074, 0.438, 0.163, 0.0105],
      [0.113, 0.482, 0.156, 0.0095],
      [0.142, 0.526, 0.152, 0.0085],
      [0.15, 0.564, 0.154, 0.0072],
      [0.139, 0.594, 0.158, 0.005],
    ]),
    // Lower inner brow tine
    branch([
      [0.075, 0.44, 0.163, 0.0082],
      [0.056, 0.474, 0.168, 0.0066],
      [0.044, 0.502, 0.172, 0.0046],
    ]),
    // Upper inner tine
    branch([
      [0.118, 0.489, 0.155, 0.0078],
      [0.101, 0.528, 0.16, 0.0062],
      [0.09, 0.559, 0.164, 0.0044],
    ]),
    // Outer fork tine
    branch([
      [0.138, 0.52, 0.152, 0.0072],
      [0.159, 0.544, 0.149, 0.0056],
      [0.171, 0.565, 0.147, 0.0042],
    ]),
  ];
}

export type ReindeerDogProps = ThreeElements['group'] & {
  coatColor?: string;
  eyeColor?: string;
  noseColor?: string;
  antlerColor?: string;
  headbandColor?: string;
  hasAntlers?: boolean;
  hasRedNose?: boolean;
  headTurnY?: number;
  tailCurl?: number;
  sheetPose?: boolean;
};

export function ReindeerDog({
  coatColor = DOG_DEFAULT_COLORS.coat,
  eyeColor = DOG_DEFAULT_COLORS.eyes,
  noseColor,
  antlerColor = DOG_DEFAULT_COLORS.antlers,
  headbandColor = DOG_DEFAULT_COLORS.headband,
  hasAntlers = true,
  hasRedNose = true,
  headTurnY,
  tailCurl,
  sheetPose = false,
  ...groupProps
}: ReindeerDogProps) {
  const resolvedHeadTurn = headTurnY ?? (sheetPose ? 0.24 : 0.0);
  const resolvedTailCurl = tailCurl ?? (sheetPose ? 0.95 : 0.45);
  const resolvedNose =
    noseColor ?? (hasRedNose ? DOG_DEFAULT_COLORS.noseRed : DOG_DEFAULT_COLORS.noseDark);

  const geos = useMemo(() => {
    const bodyParts = [
      buildDogTorso(),
      buildFrontUpperLeg(-1),
      buildFrontUpperLeg(1),
      buildFrontForearmAndPaw(-1),
      buildFrontForearmAndPaw(1),
      buildHindThigh(-1),
      buildHindThigh(1),
      buildHindLowerLegAndPaw(-1),
      buildHindLowerLegAndPaw(1),
    ];
    const headCoatParts = [
      buildDogNeck(),
      buildDogHead(),
      buildFloppyEar(-1),
      buildFloppyEar(1),
    ];
    const eyes = [buildDogEye(-1), buildDogEye(1)];
    const nose = buildNoseBulb();
    const headband = buildAntlerHeadband();
    const antlers = [...buildSideAntlerParts(-1), ...buildSideAntlerParts(1)];

    return { bodyParts, headCoatParts, eyes, nose, headband, antlers };
  }, []);

  const tailGeo = useMemo(() => buildDogTail(resolvedTailCurl), [resolvedTailCurl]);

  useEffect(() => {
    return () => {
      geos.bodyParts.forEach((g) => g.dispose());
      geos.headCoatParts.forEach((g) => g.dispose());
      geos.eyes.forEach((g) => g.dispose());
      geos.nose.dispose();
      geos.headband.dispose();
      geos.antlers.forEach((g) => g.dispose());
    };
  }, [geos]);

  useEffect(() => {
    return () => {
      tailGeo.dispose();
    };
  }, [tailGeo]);

  return (
    <group name="reindeer-dog" {...groupProps}>
      <group rotation={sheetPose ? [0, -0.68, 0] : [0, 0, 0]}>
        {geos.bodyParts.map((geo, idx) => (
          <mesh key={`body-${idx}`} geometry={geo} castShadow receiveShadow>
            <meshStandardMaterial
              color={coatColor}
              roughness={0.7}
              metalness={0.04}
              flatShading
            />
          </mesh>
        ))}

        <mesh geometry={tailGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color={coatColor}
            roughness={0.7}
            metalness={0.04}
            flatShading
          />
        </mesh>

        <group position={NECK_PIVOT} rotation={[0, resolvedHeadTurn, 0]}>
          {geos.headCoatParts.map((geo, idx) => (
            <mesh key={`head-${idx}`} geometry={geo} castShadow receiveShadow>
              <meshStandardMaterial
                color={coatColor}
                roughness={0.7}
                metalness={0.04}
                flatShading
              />
            </mesh>
          ))}

          {geos.eyes.map((geo, idx) => (
            <mesh key={`eye-${idx}`} geometry={geo}>
              <meshStandardMaterial
                color={eyeColor}
                roughness={0.22}
                metalness={0.1}
                flatShading
              />
            </mesh>
          ))}

          <mesh geometry={geos.nose} castShadow receiveShadow>
            <meshStandardMaterial
              color={resolvedNose}
              emissive={hasRedNose ? resolvedNose : '#000000'}
              emissiveIntensity={hasRedNose ? 2.4 : 0}
              roughness={0.45}
              metalness={0.05}
              flatShading
            />
          </mesh>
          {hasRedNose && (
            <sprite position={[0, 0.326 - NECK_PIVOT[1], 0.328 - NECK_PIVOT[2]]} scale={[0.24, 0.24, 0.24]}>
              <spriteMaterial
                map={glowTex}
                color="#ff2030"
                transparent
                opacity={0.92}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
              />
            </sprite>
          )}

          {hasAntlers && (
            <group name="accessory-reindeer-antlers">
              <mesh geometry={geos.headband} castShadow receiveShadow>
                <meshStandardMaterial
                  color={headbandColor}
                  roughness={0.82}
                  metalness={0.0}
                  flatShading
                />
              </mesh>
              {geos.antlers.map((geo, idx) => (
                <mesh key={`antler-${idx}`} geometry={geo} castShadow receiveShadow>
                  <meshStandardMaterial
                    color={antlerColor}
                    roughness={0.78}
                    metalness={0.0}
                    flatShading
                  />
                </mesh>
              ))}
            </group>
          )}
        </group>
      </group>
    </group>
  );
}

export const CharacterSheetDog = (props: ReindeerDogProps) => (
  <ReindeerDog sheetPose {...props} />
);

export const DogCharacter = ReindeerDog;
export default ReindeerDog;
