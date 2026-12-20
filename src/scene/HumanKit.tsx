import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';

// ============================================================================
// 1. SIZE PRESETS (Matched to the 13 humans in the character sheet)
// ============================================================================

export interface HumanSizeSpec {
  bodyHeight: number;
  bodyRx: number;
  bodyRz: number;
  armLength: number;
  armRx: number;
  armRz: number;
  armAngle: number;
  handRx: number;
  handRy: number;
  handRz: number;
  headY: number;
  headScale: number;
}

export const HUMAN_SIZE_PRESETS = {
  /** Standard adult (Chars 01, 02, 04) — bald crown ~0.857, pom top ~0.904 */
  adult: {
    bodyHeight: 0.618,
    bodyRx: 0.142,
    bodyRz: 0.125,
    armLength: 0.284,
    armRx: 0.035,
    armRz: 0.041,
    armAngle: 0.23,
    handRx: 0.019,
    handRy: 0.028,
    handRz: 0.022,
    headY: 0.758,
    headScale: 1.0,
  },
  /** Tall, slimmer figure on top-right (Char 06) — beanie top ~0.896 */
  adultTallSlim: {
    bodyHeight: 0.654,
    bodyRx: 0.12,
    bodyRz: 0.107,
    armLength: 0.304,
    armRx: 0.031,
    armRz: 0.037,
    armAngle: 0.19,
    handRx: 0.018,
    handRy: 0.027,
    handRz: 0.021,
    headY: 0.788,
    headScale: 0.96,
  },
  /** Adult women (Chars 05, 07, 08) — beanie top ~0.814 */
  adultFemale: {
    bodyHeight: 0.576,
    bodyRx: 0.13,
    bodyRz: 0.115,
    armLength: 0.266,
    armRx: 0.032,
    armRz: 0.038,
    armAngle: 0.23,
    handRx: 0.018,
    handRy: 0.026,
    handRz: 0.021,
    headY: 0.708,
    headScale: 0.95,
  },
  /** Shorter grey-haired woman (Char 03) — hair crown ~0.734 */
  elderShort: {
    bodyHeight: 0.505,
    bodyRx: 0.13,
    bodyRz: 0.116,
    armLength: 0.234,
    armRx: 0.032,
    armRz: 0.038,
    armAngle: 0.24,
    handRx: 0.018,
    handRy: 0.025,
    handRz: 0.021,
    headY: 0.635,
    headScale: 0.94,
  },
  /** Boy 1 — ~1 head shorter than adult women (Char 09, top ~0.679) */
  kid1: {
    bodyHeight: 0.455,
    bodyRx: 0.114,
    bodyRz: 0.102,
    armLength: 0.214,
    armRx: 0.029,
    armRz: 0.034,
    armAngle: 0.24,
    handRx: 0.017,
    handRy: 0.023,
    handRz: 0.019,
    headY: 0.578,
    headScale: 0.9,
  },
  /** Boy 2 — step shorter (Char 10, top ~0.624) */
  kid2: {
    bodyHeight: 0.412,
    bodyRx: 0.106,
    bodyRz: 0.095,
    armLength: 0.194,
    armRx: 0.027,
    armRz: 0.032,
    armAngle: 0.24,
    handRx: 0.016,
    handRy: 0.022,
    handRz: 0.018,
    headY: 0.528,
    headScale: 0.86,
  },
  /** Boy 3 — step shorter (Char 11, top ~0.572) */
  kid3: {
    bodyHeight: 0.37,
    bodyRx: 0.099,
    bodyRz: 0.089,
    armLength: 0.175,
    armRx: 0.025,
    armRz: 0.03,
    armAngle: 0.24,
    handRx: 0.015,
    handRy: 0.02,
    handRz: 0.017,
    headY: 0.48,
    headScale: 0.82,
  },
  /** Boy 4 — shortest boy (Char 12, top ~0.514) */
  kid4: {
    bodyHeight: 0.326,
    bodyRx: 0.091,
    bodyRz: 0.082,
    armLength: 0.155,
    armRx: 0.023,
    armRz: 0.028,
    armAngle: 0.24,
    handRx: 0.014,
    handRy: 0.019,
    handRz: 0.016,
    headY: 0.428,
    headScale: 0.77,
  },
  /** Pink toddler girl (Char 13, pom top ~0.433) */
  toddler: {
    bodyHeight: 0.248,
    bodyRx: 0.077,
    bodyRz: 0.07,
    armLength: 0.118,
    armRx: 0.02,
    armRz: 0.024,
    armAngle: 0.26,
    handRx: 0.012,
    handRy: 0.016,
    handRz: 0.014,
    headY: 0.334,
    headScale: 0.68,
  },
} as const satisfies Record<string, HumanSizeSpec>;

export type HumanSizeKey = keyof typeof HUMAN_SIZE_PRESETS;

function resolveSizeSpec(size: HumanSizeKey | HumanSizeSpec): HumanSizeSpec {
  return typeof size === 'string' ? HUMAN_SIZE_PRESETS[size] : size;
}

// Canonical head radii at headScale = 1.0 (centered at local [0, 0, 0])
const HEAD_RX = 0.088;
const HEAD_RY = 0.099;
const HEAD_RZ = 0.09;

const DEFAULT_SKIN = '#e3bba0';

// ============================================================================
// 2. WATERTIGHT MANIFOLD LOFTING & ANALYTICAL SURFACE HELPERS
// ============================================================================

function pushTriangleOutward(
  out: number[],
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  outwardRef: THREE.Vector3
) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const acx = c.x - a.x;
  const acy = c.y - a.y;
  const acz = c.z - a.z;

  const cx = aby * acz - abz * acy;
  const cy = abz * acx - abx * acz;
  const cz = abx * acy - aby * acx;

  if (cx * outwardRef.x + cy * outwardRef.y + cz * outwardRef.z >= 0) {
    out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  } else {
    out.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
  }
}

function pushQuadOutward(
  out: number[],
  p00: THREE.Vector3,
  p10: THREE.Vector3,
  p11: THREE.Vector3,
  p01: THREE.Vector3,
  outwardRef: THREE.Vector3
) {
  pushTriangleOutward(out, p00, p10, p11, outwardRef);
  pushTriangleOutward(out, p00, p11, p01, outwardRef);
}

/**
 * Builds a closed, watertight 3D manifold mesh from ordered cross-section rings.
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
    const ringA = rings[r];
    const ringB = rings[r + 1];
    axisMid.addVectors(centroids[r], centroids[r + 1]).multiplyScalar(0.5);

    for (let j = 0; j < segCount; j++) {
      const jNext = (j + 1) % segCount;
      const p00 = ringA[j];
      const p10 = ringA[jNext];
      const p11 = ringB[jNext];
      const p01 = ringB[j];

      quadMid.copy(p00).add(p10).add(p11).add(p01).multiplyScalar(0.25);
      outward.subVectors(quadMid, axisMid);
      pushQuadOutward(positions, p00, p10, p11, p01, outward);
    }
  }

  // Start cap
  outward.subVectors(centroids[0], centroids[1]);
  if (outward.lengthSq() < 1e-9) outward.set(0, -1, 0);
  for (let j = 0; j < segCount; j++) {
    const jNext = (j + 1) % segCount;
    pushTriangleOutward(
      positions,
      centroids[0],
      rings[0][j],
      rings[0][jNext],
      outward
    );
  }

  // End cap
  const last = ringCount - 1;
  outward.subVectors(centroids[last], centroids[last - 1]);
  if (outward.lengthSq() < 1e-9) outward.set(0, 1, 0);
  for (let j = 0; j < segCount; j++) {
    const jNext = (j + 1) % segCount;
    pushTriangleOutward(
      positions,
      centroids[last],
      rings[last][j],
      rings[last][jNext],
      outward
    );
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Normalized radial profile r(t) for the seamless low-poly ellipsoid torso (t in [0, 1]).
 * Shared by HumanBody and Scarf so hanging scarf tails hug the exact chest curvature.
 */
export function evalUnitBodyRadius(t: number): number {
  if (t <= 0 || t >= 1) return 0;
  // The original profile tapers to a point immediately below the collar. That
  // leaves the scarf coil and sleeve tops floating. Only the upper torso is
  // reshaped here: keep the lower/mid coat unchanged, then carry a fuller,
  // rounded shoulder line up beneath the scarf and the sleeve caps.
  if (t > 0.65) {
    const shoulderProfile: Array<[number, number]> = [
      [0.65, 0.9318],
      [0.7, 0.908],
      [0.75, 0.872],
      [0.794, 0.828],
      [0.82, 0.8],
      [0.85, 0.765],
      [0.875, 0.725],
      [0.895, 0.68],
      [0.91, 0.645],
      [0.925, 0.635],
      [0.94, 0.635],
      [0.95, 0.635],
      [0.956, 0.635],
      [0.964, 0.55],
      [0.972, 0.495],
      [0.98, 0.45],
      [0.987, 0.415],
      [0.993, 0.34],
      [0.997, 0.23],
      [1, 0],
    ];
    for (let i = 1; i < shoulderProfile.length; i++) {
      const [t1, r1] = shoulderProfile[i];
      if (t <= t1) {
        const [t0, r0] = shoulderProfile[i - 1];
        return r0 + ((r1 - r0) * (t - t0)) / (t1 - t0);
      }
    }
  }
  const s = Math.sin(Math.PI * Math.pow(t, 1.06));
  return Math.pow(Math.max(0, s), 0.78);
}

/**
 * Evaluates a point on the canonical earless ovoid head surface (centered at [0, 0, 0])
 * at local height `y` in [-HEAD_RY, +HEAD_RY] and azimuth `az` (0 = +Z front).
 */
function evalCanonicalHeadPoint(
  az: number,
  y: number,
  outsetX = 0,
  outsetZ = 0
): THREE.Vector3 {
  const ny = THREE.MathUtils.clamp(y / HEAD_RY, -0.992, 0.992);
  const dome = Math.sqrt(Math.max(0.006, 1 - ny * ny));

  // Subtle ovoid taper: gently fuller across mid-temples, softly tapered at chin & top crown
  const lowerT = ny < 0 ? Math.pow(-ny, 1.45) : 0;
  const upperT = ny > 0 ? Math.pow(ny, 1.8) : 0;
  const shapeScale = 1 - 0.065 * lowerT - 0.025 * upperT;

  const rx = HEAD_RX * dome * shapeScale + outsetX;
  const rz = HEAD_RZ * dome * shapeScale + outsetZ;
  const chinForward = 0.003 * lowerT * Math.max(0, Math.cos(az));

  return new THREE.Vector3(
    rx * Math.sin(az),
    y,
    rz * Math.cos(az) + chinForward
  );
}

function darkenHex(hex: string, factor = 0.88): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

// ============================================================================
// 3. CACHED PROCEDURAL GEOMETRY BUILDERS
// ============================================================================

let cachedUnitBodyGeo: THREE.BufferGeometry | null = null;
function getUnitBodyGeometry(): THREE.BufferGeometry {
  if (cachedUnitBodyGeo) return cachedUnitBodyGeo;
  const latSteps = 10;
  const ts: number[] = [];
  // Preserve the existing lower/mid rings exactly; add rings only around the
  // reshaped shoulders so their new round silhouette is actually resolved.
  for (let k = 0; k <= latSteps; k++) {
    const theta = (k / latSteps) * Math.PI;
    const t = 0.5 * (1 - Math.cos(theta));
    if (t <= 0.655) ts.push(t);
  }
  ts.push(0.7, 0.75, 0.794, 0.82, 0.85, 0.875, 0.895, 0.91, 0.925, 0.94, 0.95, 0.956, 0.964, 0.972, 0.98, 0.987, 0.993, 0.997, 1);
  const points = ts.map((t) => new THREE.Vector2(evalUnitBodyRadius(t), t));
  const geom = new THREE.LatheGeometry(points, 16);
  geom.computeVertexNormals();
  cachedUnitBodyGeo = geom;
  return geom;
}

let cachedUnitArmGeo: THREE.BufferGeometry | null = null;
function getUnitArmGeometry(): THREE.BufferGeometry {
  if (cachedUnitArmGeo) return cachedUnitArmGeo;
  const latSteps = 7;
  const points: THREE.Vector2[] = [];
  for (let k = 0; k <= latSteps; k++) {
    const theta = (k / latSteps) * Math.PI;
    const u = -Math.cos(theta); // -1 (wrist) to +1 (shoulder)
    const r = k === 0 || k === latSteps ? 0 : Math.pow(Math.max(0, 1 - u * u), 0.42);
    points.push(new THREE.Vector2(r, u));
  }
  const geom = new THREE.LatheGeometry(points, 10);
  geom.computeVertexNormals();
  cachedUnitArmGeo = geom;
  return geom;
}

let cachedUnitHandGeo: THREE.BufferGeometry | null = null;
function getUnitHandGeometry(): THREE.BufferGeometry {
  if (cachedUnitHandGeo) return cachedUnitHandGeo;
  const geom = new THREE.SphereGeometry(1, 8, 6);
  geom.computeVertexNormals();
  cachedUnitHandGeo = geom;
  return geom;
}

let cachedNeckGeo: THREE.BufferGeometry | null = null;
function getUnitNeckGeometry(): THREE.BufferGeometry {
  if (cachedNeckGeo) return cachedNeckGeo;
  const geom = new THREE.CylinderGeometry(0.043, 0.048, 0.068, 12);
  geom.scale(1, 1, 0.9);
  geom.computeVertexNormals();
  cachedNeckGeo = geom;
  return geom;
}

let cachedCanonicalHeadGeo: THREE.BufferGeometry | null = null;
function getCanonicalHeadGeometry(): THREE.BufferGeometry {
  if (cachedCanonicalHeadGeo) return cachedCanonicalHeadGeo;
  const segs = 16;
  const latSteps = 9;
  const rings: THREE.Vector3[][] = [];

  for (let r = 1; r < latSteps; r++) {
    const theta = (r / latSteps) * Math.PI;
    const y = -HEAD_RY * Math.cos(theta);
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k < segs; k++) {
      const az = (k / segs) * Math.PI * 2;
      ring.push(evalCanonicalHeadPoint(az, y));
    }
    rings.push(ring);
  }

  // Tiny closed pole rings at bottom chin (-HEAD_RY) and top crown (+HEAD_RY)
  const botPole: THREE.Vector3[] = [];
  const topPole: THREE.Vector3[] = [];
  for (let k = 0; k < segs; k++) {
    const az = (k / segs) * Math.PI * 2;
    botPole.push(new THREE.Vector3(0.004 * Math.sin(az), -HEAD_RY, 0.004 * Math.cos(az)));
    topPole.push(new THREE.Vector3(0.004 * Math.sin(az), HEAD_RY, 0.004 * Math.cos(az)));
  }

  cachedCanonicalHeadGeo = buildClosedLoft([botPole, ...rings, topPole]);
  return cachedCanonicalHeadGeo;
}

let cachedBeardGeos: { jaw: THREE.BufferGeometry; mustache: THREE.BufferGeometry } | null =
  null;
function getBeardGeometries() {
  if (cachedBeardGeos) return cachedBeardGeos;

  interface BeardStation {
    azAbs: number;
    yTop: number;
    yBevel: number;
    yBot: number;
    outX: number;
    outZTop: number;
    outZMid: number;
    outZBot: number;
  }

  const halfSpecs: BeardStation[] = [
    {
      azAbs: 0.0,
      yTop: -0.064,
      yBevel: -0.085,
      yBot: -0.103,
      outX: 0.004,
      outZTop: 0.006,
      outZMid: 0.0085,
      outZBot: 0.0055,
    },
    {
      azAbs: Math.PI / 8,
      yTop: -0.065,
      yBevel: -0.084,
      yBot: -0.1,
      outX: 0.0038,
      outZTop: 0.0058,
      outZMid: 0.008,
      outZBot: 0.0052,
    },
    {
      azAbs: Math.PI / 4,
      yTop: -0.048,
      yBevel: -0.072,
      yBot: -0.089,
      outX: 0.0034,
      outZTop: 0.0052,
      outZMid: 0.0068,
      outZBot: 0.0046,
    },
    {
      azAbs: 1.11,
      yTop: -0.028,
      yBevel: -0.052,
      yBot: -0.07,
      outX: 0.0024,
      outZTop: 0.0044,
      outZMid: 0.0054,
      outZBot: 0.0038,
    },
    {
      azAbs: 1.28,
      yTop: 0.009,
      yBevel: -0.024,
      yBot: -0.056,
      outX: 0.0018,
      outZTop: 0.0038,
      outZMid: 0.0046,
      outZBot: 0.0034,
    },
    {
      azAbs: 1.41,
      yTop: 0.004,
      yBevel: -0.022,
      yBot: -0.046,
      outX: 0.0015,
      outZTop: 0.0032,
      outZMid: 0.0038,
      outZBot: 0.003,
    },
  ];

  const fullSpecs: Array<BeardStation & { az: number }> = [];
  for (let i = halfSpecs.length - 1; i >= 1; i--) {
    fullSpecs.push({ ...halfSpecs[i], az: -halfSpecs[i].azAbs });
  }
  for (let i = 0; i < halfSpecs.length; i++) {
    fullSpecs.push({ ...halfSpecs[i], az: halfSpecs[i].azAbs });
  }

  const jawRings: THREE.Vector3[][] = fullSpecs.map((s) => [
    evalCanonicalHeadPoint(s.az, Math.max(-0.096, s.yBot + 0.006), -0.018, -0.02),
    evalCanonicalHeadPoint(s.az, s.yBot, s.outX * 0.9, s.outZBot),
    evalCanonicalHeadPoint(s.az, s.yBevel, s.outX, s.outZMid),
    evalCanonicalHeadPoint(s.az, s.yTop, s.outX * 0.92, s.outZTop),
    evalCanonicalHeadPoint(s.az, s.yTop - 0.003, -0.014, -0.014),
  ]);

  const musHalf = [
    { azAbs: 0.0, yTop: -0.034, yBot: -0.05, outX: 0.0045, outZ: 0.0074 },
    { azAbs: 0.25, yTop: -0.036, yBot: -0.052, outX: 0.0044, outZ: 0.0072 },
    { azAbs: 0.42, yTop: -0.046, yBot: -0.066, outX: 0.004, outZ: 0.0066 },
    { azAbs: Math.PI / 4, yTop: -0.05, yBot: -0.069, outX: 0.003, outZ: 0.005 },
  ];

  const musFull: Array<{
    az: number;
    yTop: number;
    yBot: number;
    outX: number;
    outZ: number;
  }> = [];
  for (let i = musHalf.length - 1; i >= 1; i--) {
    musFull.push({ ...musHalf[i], az: -musHalf[i].azAbs });
  }
  for (let i = 0; i < musHalf.length; i++) {
    musFull.push({ ...musHalf[i], az: musHalf[i].azAbs });
  }

  const musRings: THREE.Vector3[][] = musFull.map((s) => [
    evalCanonicalHeadPoint(s.az, s.yBot + 0.002, -0.012, -0.012),
    evalCanonicalHeadPoint(s.az, s.yBot, s.outX, s.outZ),
    evalCanonicalHeadPoint(s.az, s.yTop, s.outX * 0.9, s.outZ * 0.92),
    evalCanonicalHeadPoint(s.az, s.yTop - 0.002, -0.012, -0.012),
  ]);

  cachedBeardGeos = {
    jaw: buildClosedLoft(jawRings),
    mustache: buildClosedLoft(musRings),
  };
  return cachedBeardGeos;
}

let cachedGlassesGeos: {
  rim: THREE.BufferGeometry;
  bridge: THREE.BufferGeometry;
  templeLeft: THREE.BufferGeometry;
  templeRight: THREE.BufferGeometry;
} | null = null;

function getGlassesGeometries() {
  if (cachedGlassesGeos) return cachedGlassesGeos;

  const rim = new THREE.TorusGeometry(0.0215, 0.0036, 6, 10);
  rim.scale(1, 1, 0.75);
  rim.computeVertexNormals();

  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0135, 0.002, 0.0935),
    new THREE.Vector3(0.0, 0.0055, 0.096),
    new THREE.Vector3(0.0135, 0.002, 0.0935),
  ]);
  const bridge = new THREE.TubeGeometry(bridgeCurve, 4, 0.003, 5, false);

  const buildTemple = (side: 1 | -1) => {
    const makeRect = (x: number, y: number, z: number) => [
      new THREE.Vector3(side * (x - 0.002), y + 0.0026, z),
      new THREE.Vector3(side * (x + 0.002), y + 0.0026, z),
      new THREE.Vector3(side * (x + 0.002), y - 0.0026, z),
      new THREE.Vector3(side * (x - 0.002), y - 0.0026, z),
    ];
    return buildClosedLoft([
      makeRect(0.055, 0.001, 0.082),
      makeRect(0.076, 0.003, 0.048),
      makeRect(0.087, 0.003, 0.008),
      makeRect(0.085, -0.004, -0.012),
    ]);
  };

  cachedGlassesGeos = {
    rim,
    bridge,
    templeLeft: buildTemple(1),
    templeRight: buildTemple(-1),
  };
  return cachedGlassesGeos;
}

/**
 * Cut-ellipsoid brimless beanie dome with closed 3D underside rim wall.
 * Tilts naturally from forehead (+0.034 at +Z) down to back nape (-0.012 at -Z).
 */
let cachedBeanieFlatGeo: THREE.BufferGeometry | null = null;
function getBeanieFlatGeometry(): THREE.BufferGeometry {
  if (cachedBeanieFlatGeo) return cachedBeanieFlatGeo;

  const segs = 16;
  const beanieRx = 0.0975;
  const beanieRy = 0.113;
  const beanieRz = 0.0995;

  const rimY = (az: number) => 0.011 + 0.023 * Math.cos(az);

  const sampleBeanieRing = (v: number, radiusScale = 1.0): THREE.Vector3[] => {
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k < segs; k++) {
      const az = (k / segs) * Math.PI * 2;
      const y0 = rimY(az);
      const y = THREE.MathUtils.lerp(y0, beanieRy, v);
      const ny = THREE.MathUtils.clamp(y / beanieRy, -0.5, 0.996);
      const dome = Math.sqrt(Math.max(0.003, 1 - ny * ny));
      const rx = beanieRx * dome * radiusScale;
      const rz = beanieRz * dome * radiusScale;
      ring.push(new THREE.Vector3(rx * Math.sin(az), y, rz * Math.cos(az)));
    }
    return ring;
  };

  // Start inside the head just above the rim so the bottom edge is a closed solid 3D wall
  const innerTuckRing: THREE.Vector3[] = [];
  for (let k = 0; k < segs; k++) {
    const az = (k / segs) * Math.PI * 2;
    const y = rimY(az) + 0.005;
    innerTuckRing.push(evalCanonicalHeadPoint(az, y, -0.008, -0.008));
  }

  const rings: THREE.Vector3[][] = [
    innerTuckRing,
    sampleBeanieRing(0.0, 0.99),
    sampleBeanieRing(0.18, 1.0),
    sampleBeanieRing(0.42, 1.0),
    sampleBeanieRing(0.68, 0.99),
    sampleBeanieRing(0.88, 0.97),
    sampleBeanieRing(0.992, 0.95),
  ];

  cachedBeanieFlatGeo = buildClosedLoft(rings);
  return cachedBeanieFlatGeo;
}

let cachedPomBallGeo: THREE.BufferGeometry | null = null;
function getBeaniePomBallGeometry(): THREE.BufferGeometry {
  if (cachedPomBallGeo) return cachedPomBallGeo;
  const geom = new THREE.IcosahedronGeometry(0.025, 1);
  geom.scale(1, 0.88, 1);
  geom.computeVertexNormals();
  cachedPomBallGeo = geom;
  return geom;
}

/**
 * Kids' short hair cap + faceted asymmetric forehead bangs + temple tabs + nape hairline.
 * Upper crown sits at head + 0.0045 (strictly inside beanie shell so zero poke-through).
 */
let cachedKidsHairGeo: THREE.BufferGeometry | null = null;
function getKidsHairGeometry(): THREE.BufferGeometry {
  if (cachedKidsHairGeo) return cachedKidsHairGeo;

  const segs = 24;
  const hairlineY = (az: number): number => {
    const cosAz = Math.cos(az);
    if (cosAz > 0.25) {
      // Front bangs (+Z): 3 subtle low-poly triangular tufts sweeping across forehead
      const tuftWave = 0.0055 * Math.cos(az * 5.0 - 0.55) + 0.003 * Math.sin(az * 3.0);
      return 0.009 + tuftWave;
    }
    if (cosAz > -0.35) {
      // Temple tabs at ±X
      return -0.011 + 0.006 * Math.cos(az * 2.0);
    }
    // Neat back nape hairline peeking below back of beanie (-Z)
    return -0.026;
  };

  const innerRing: THREE.Vector3[] = [];
  const lowerLipRing: THREE.Vector3[] = [];
  const midFringeRing: THREE.Vector3[] = [];
  const upperRimRing: THREE.Vector3[] = [];
  const midCrownRing: THREE.Vector3[] = [];
  const topCrownRing: THREE.Vector3[] = [];

  for (let k = 0; k < segs; k++) {
    const az = (k / segs) * Math.PI * 2;
    const yBot = hairlineY(az);
    const isFront = Math.cos(az) > 0.15;
    const outBot = isFront ? 0.0065 : 0.0048;

    innerRing.push(evalCanonicalHeadPoint(az, yBot + 0.003, -0.008, -0.008));
    lowerLipRing.push(evalCanonicalHeadPoint(az, yBot, outBot, outBot));
    midFringeRing.push(
      evalCanonicalHeadPoint(az, THREE.MathUtils.lerp(yBot, 0.042, 0.5), 0.006, 0.006)
    );
    upperRimRing.push(evalCanonicalHeadPoint(az, 0.046, 0.0042, 0.0042));
    midCrownRing.push(evalCanonicalHeadPoint(az, 0.078, 0.004, 0.004));
    topCrownRing.push(
      new THREE.Vector3(0.005 * Math.sin(az), HEAD_RY + 0.0035, 0.005 * Math.cos(az))
    );
  }

  cachedKidsHairGeo = buildClosedLoft([
    innerRing,
    lowerLipRing,
    midFringeRing,
    upperRimRing,
    midCrownRing,
    topCrownRing,
  ]);
  return cachedKidsHairGeo;
}

/**
 * Women's center-parted (^) shoulder-length hair bob.
 * Works both uncovered (Character 03 grey hair) and cleanly underneath a beanie (Chars 05, 07, 08).
 */
let cachedWomenHairGeos: {
  crown: THREE.BufferGeometry;
  bob: THREE.BufferGeometry;
} | null = null;

function getWomenHairGeometries() {
  if (cachedWomenHairGeos) return cachedWomenHairGeos;

  // 1. Center-parted upper crown cap (sits at head + 0.0052, strictly inside beanie's ~0.0115 shell)
  const crownSegs = 24;
  const crownHairlineY = (az: number): number => {
    const absAz = Math.abs(((az + Math.PI) % (Math.PI * 2)) - Math.PI);
    if (absAz < 0.72) {
      // Inverted-V (^) center part framing the upper forehead
      const t = absAz / 0.72;
      return THREE.MathUtils.lerp(0.034, -0.004, Math.pow(t, 0.85));
    }
    return -0.006;
  };

  const cInner: THREE.Vector3[] = [];
  const cRim: THREE.Vector3[] = [];
  const cMid1: THREE.Vector3[] = [];
  const cMid2: THREE.Vector3[] = [];
  const cTop: THREE.Vector3[] = [];

  for (let k = 0; k < crownSegs; k++) {
    const az = (k / crownSegs) * Math.PI * 2;
    const absAz = Math.abs(((az + Math.PI) % (Math.PI * 2)) - Math.PI);
    // Subtle center-part crease along x = 0
    const partDip = absAz < 0.08 || Math.abs(absAz - Math.PI) < 0.08 ? -0.0018 : 0;
    const yBot = crownHairlineY(az);

    cInner.push(evalCanonicalHeadPoint(az, yBot + 0.003, -0.008, -0.008));
    cRim.push(evalCanonicalHeadPoint(az, yBot, 0.0054 + partDip, 0.0054 + partDip));
    cMid1.push(evalCanonicalHeadPoint(az, 0.044, 0.0052 + partDip, 0.0052 + partDip));
    cMid2.push(evalCanonicalHeadPoint(az, 0.078, 0.0048 + partDip, 0.0048 + partDip));
    cTop.push(
      new THREE.Vector3(
        0.005 * Math.sin(az),
        HEAD_RY + 0.0045 + partDip * 0.5,
        0.005 * Math.cos(az)
      )
    );
  }
  const crown = buildClosedLoft([cInner, cRim, cMid1, cMid2, cTop]);

  // 2. Shoulder-length C-shaped curtain bob wrapping left lock -> back -> right lock
  const arcSteps = 14;
  const levels = [
    { y: 0.018, azStart: 0.56, rInX: 0.078, rInZ: 0.08, rOutX: 0.095, rOutZ: 0.096 },
    { y: -0.014, azStart: 0.6, rInX: 0.081, rInZ: 0.082, rOutX: 0.102, rOutZ: 0.101 },
    { y: -0.048, azStart: 0.63, rInX: 0.08, rInZ: 0.08, rOutX: 0.107, rOutZ: 0.104 },
    { y: -0.082, azStart: 0.66, rInX: 0.086, rInZ: 0.083, rOutX: 0.109, rOutZ: 0.105 },
    { y: -0.106, azStart: 0.71, rInX: 0.092, rInZ: 0.088, rOutX: 0.106, rOutZ: 0.102 },
    { y: -0.118, azStart: 0.76, rInX: 0.095, rInZ: 0.091, rOutX: 0.101, rOutZ: 0.097 },
  ];

  const bobRings: THREE.Vector3[][] = levels.map((lv) => {
    const outerPts: THREE.Vector3[] = [];
    const innerPts: THREE.Vector3[] = [];

    // Sweep clockwise from +azStart (right cheek) around Math.PI (back) to 2*PI - azStart (left cheek)
    const span = (Math.PI - lv.azStart) * 2;
    for (let i = 0; i <= arcSteps; i++) {
      const az = lv.azStart + (i / arcSteps) * span;
      const sinA = Math.sin(az);
      const cosA = Math.cos(az);

      // Gentle bottom hemline rise across the very back so side locks frame slightly longer
      const backLift = Math.max(0, -cosA) * (lv.y < -0.09 ? 0.004 : 0);
      outerPts.push(new THREE.Vector3(lv.rOutX * sinA, lv.y + backLift, lv.rOutZ * cosA));
      innerPts.push(new THREE.Vector3(lv.rInX * sinA, lv.y + backLift, lv.rInZ * cosA));
    }

    // Closed C-polygon: outer wall forward, then inner wall reverse
    const closedSlice: THREE.Vector3[] = [...outerPts];
    for (let i = innerPts.length - 1; i >= 0; i--) {
      closedSlice.push(innerPts[i]);
    }
    return closedSlice;
  });

  const bob = buildClosedLoft(bobRings);
  cachedWomenHairGeos = { crown, bob };
  return cachedWomenHairGeos;
}

const scarfGeoCache = new Map<
  string,
  {
    upperCoil: THREE.BufferGeometry;
    lowerCoil: THREE.BufferGeometry;
    longTail: THREE.BufferGeometry;
    shortTail: THREE.BufferGeometry;
  }
>();

function getScarfGeometries(spec: HumanSizeSpec) {
  const cacheKey = `${spec.bodyHeight.toFixed(4)}_${spec.bodyRx.toFixed(4)}_${spec.bodyRz.toFixed(4)}_${spec.headScale.toFixed(4)}`;
  const hit = scarfGeoCache.get(cacheKey);
  if (hit) return hit;

  const s = spec.headScale;
  const H = spec.bodyHeight;
  const Rx = spec.bodyRx;
  const Rz = spec.bodyRz;

  // Outer radii of neck wrap coils — stay narrower than women's hair curtain (0.104 * s)
  const wrapRx = Math.min(0.09 * s, Rx * 0.72);
  const wrapRz = Math.min(0.085 * s, Rz * 0.76);

  const buildNeckCoil = (
    yCenter: number,
    halfThickY: number,
    rxOuter: number,
    rzOuter: number,
    tiltZ: number
  ): THREE.BufferGeometry => {
    const segs = 14;
    const profile = [
      { dy: -halfThickY, rScale: 0.56 },
      { dy: -halfThickY * 0.85, rScale: 0.94 },
      { dy: 0, rScale: 1.0 },
      { dy: halfThickY * 0.85, rScale: 0.93 },
      { dy: halfThickY, rScale: 0.52 },
    ];

    const rings: THREE.Vector3[][] = profile.map(({ dy, rScale }) => {
      const ring: THREE.Vector3[] = [];
      for (let k = 0; k < segs; k++) {
        const az = (k / segs) * Math.PI * 2;
        const x = rxOuter * rScale * Math.sin(az);
        const z = rzOuter * rScale * Math.cos(az);
        const y = yCenter + dy + x * Math.sin(tiltZ);
        ring.push(new THREE.Vector3(x, y, z));
      }
      return ring;
    });

    return buildClosedLoft(rings);
  };

  const yLowerCoil = H - 0.008 * s;
  const yUpperCoil = H + 0.015 * s;

  const lowerCoil = buildNeckCoil(yLowerCoil, 0.016 * s, wrapRx * 1.03, wrapRz * 1.03, -0.04);
  const upperCoil = buildNeckCoil(yUpperCoil, 0.015 * s, wrapRx * 0.97, wrapRz * 0.97, 0.05);

  const chestZAt = (x: number, y: number): number => {
    const t = THREE.MathUtils.clamp(y / H, 0.05, 0.97);
    const rNorm = evalUnitBodyRadius(t);
    const xRatio = x / Math.max(0.001, Rx);
    const inside = Math.max(0.02, rNorm * rNorm - xRatio * xRatio);
    return Rz * Math.sqrt(inside);
  };

  const makeTailSlice = (
    xCenter: number,
    halfW: number,
    y: number,
    zClearance: number,
    thickZ: number
  ): THREE.Vector3[] => {
    const xL = xCenter - halfW;
    const xR = xCenter + halfW;
    const zBase = Math.max(chestZAt(xL, y), chestZAt(xCenter, y), chestZAt(xR, y)) + zClearance;
    const zFront = zBase + thickZ;
    const bevelW = halfW * 0.88;

    return [
      new THREE.Vector3(xCenter - bevelW, y, zFront),
      new THREE.Vector3(xCenter + bevelW, y, zFront),
      new THREE.Vector3(xR, y, zBase + thickZ * 0.45),
      new THREE.Vector3(xR, y, zBase),
      new THREE.Vector3(xL, y, zBase),
      new THREE.Vector3(xL, y, zBase + thickZ * 0.45),
    ];
  };

  const widthScale = Rx / 0.142;

  // 1. Longer vertical main front tail (center-right)
  const yTailStart = yLowerCoil - 0.004 * s;
  const yLongEnd = H * 0.56;
  const longStations = 6;
  const longRings: THREE.Vector3[][] = [];
  for (let i = 0; i < longStations; i++) {
    const u = i / (longStations - 1);
    const y = THREE.MathUtils.lerp(yTailStart, yLongEnd, u);
    const xC = (0.01 + 0.004 * u) * widthScale;
    const halfW = (0.018 + 0.0025 * u) * widthScale;
    longRings.push(makeTailSlice(xC, halfW, y, 0.0018 * s, 0.0095 * s));
  }
  const longTail = buildClosedLoft(longRings);

  // 2. Shorter angled outer secondary front tail
  const yShortEnd = H * 0.72;
  const shortStations = 5;
  const shortRings: THREE.Vector3[][] = [];
  for (let i = 0; i < shortStations; i++) {
    const u = i / (shortStations - 1);
    const y = THREE.MathUtils.lerp(yTailStart + 0.003 * s, yShortEnd, u);
    const xC = THREE.MathUtils.lerp(0.026, 0.045, u) * widthScale;
    const halfW = (0.016 + 0.002 * u) * widthScale;
    // Slightly prouder clearance near the top knot so it layers cleanly beside/over the long tail
    const clearance = THREE.MathUtils.lerp(0.0065, 0.0025, u) * s;
    shortRings.push(makeTailSlice(xC, halfW, y, clearance, 0.0095 * s));
  }
  const shortTail = buildClosedLoft(shortRings);

  const built = { upperCoil, lowerCoil, longTail, shortTail };
  scarfGeoCache.set(cacheKey, built);
  return built;
}

// ============================================================================
// 4. REUSABLE CORE PRIMITIVE COMPONENTS (Body, Arms, Head)
// ============================================================================

export type HumanBodyProps = ThreeElements['group'] & {
  size?: HumanSizeKey | HumanSizeSpec;
  color?: string;
};

export function HumanBody({
  size = 'adult',
  color = '#7b858a',
  ...groupProps
}: HumanBodyProps) {
  const spec = resolveSizeSpec(size);
  const bodyGeo = useMemo(() => getUnitBodyGeometry(), []);

  return (
    <group name="human-body" {...groupProps}>
      <mesh
        geometry={bodyGeo}
        scale={[spec.bodyRx, spec.bodyHeight, spec.bodyRz]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={color}
          roughness={0.8}
          metalness={0.0}
          flatShading
        />
      </mesh>
    </group>
  );
}

export type HumanArmsProps = ThreeElements['group'] & {
  size?: HumanSizeKey | HumanSizeSpec;
  coatColor?: string;
  skinColor?: string;
};

export function HumanArms({
  size = 'adult',
  coatColor = '#7b858a',
  skinColor = DEFAULT_SKIN,
  ...groupProps
}: HumanArmsProps) {
  const spec = resolveSizeSpec(size);
  const armGeo = useMemo(() => getUnitArmGeometry(), []);
  const handGeo = useMemo(() => getUnitHandGeometry(), []);

  const halfL = spec.armLength * 0.5;
  const armCenterX = spec.bodyRx * 0.86;
  const armCenterY = spec.bodyHeight * 0.725;
  const handOffsetY = -halfL - spec.handRy * 0.48;

  return (
    <group name="human-arms" {...groupProps}>
      {/* Right Arm (-X, viewer left) */}
      <group
        position={[-armCenterX, armCenterY, 0]}
        rotation={[0, 0, -spec.armAngle]}
      >
        <mesh
          geometry={armGeo}
          scale={[spec.armRx, halfL, spec.armRz]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color={coatColor}
            roughness={0.8}
            metalness={0.0}
            flatShading
          />
        </mesh>
        <mesh
          geometry={handGeo}
          position={[0, handOffsetY, 0]}
          rotation={[0, 0, spec.armAngle * 0.75]}
          scale={[spec.handRx, spec.handRy, spec.handRz]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color={skinColor}
            roughness={0.78}
            metalness={0.0}
            flatShading
          />
        </mesh>
      </group>

      {/* Left Arm (+X, viewer right) */}
      <group
        position={[armCenterX, armCenterY, 0]}
        rotation={[0, 0, spec.armAngle]}
      >
        <mesh
          geometry={armGeo}
          scale={[spec.armRx, halfL, spec.armRz]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color={coatColor}
            roughness={0.8}
            metalness={0.0}
            flatShading
          />
        </mesh>
        <mesh
          geometry={handGeo}
          position={[0, handOffsetY, 0]}
          rotation={[0, 0, -spec.armAngle * 0.75]}
          scale={[spec.handRx, spec.handRy, spec.handRz]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color={skinColor}
            roughness={0.78}
            metalness={0.0}
            flatShading
          />
        </mesh>
      </group>
    </group>
  );
}

export type HumanHeadProps = ThreeElements['group'] & {
  size?: HumanSizeKey | HumanSizeSpec;
  skinColor?: string;
  neckColor?: string;
  children?: React.ReactNode;
};

export function HumanHead({
  size = 'adult',
  skinColor = DEFAULT_SKIN,
  neckColor,
  children,
  ...groupProps
}: HumanHeadProps) {
  const spec = resolveSizeSpec(size);
  const headGeo = useMemo(() => getCanonicalHeadGeometry(), []);
  const neckGeo = useMemo(() => getUnitNeckGeometry(), []);
  const resolvedNeckColor = useMemo(
    () => neckColor ?? darkenHex(skinColor, 0.88),
    [neckColor, skinColor]
  );

  return (
    <group
      name="human-head"
      position={[0, spec.headY, 0.004 * spec.headScale]}
      scale={spec.headScale}
      {...groupProps}
    >
      {/* Tucked Neck */}
      <mesh
        geometry={neckGeo}
        position={[0, -0.11, -0.004]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={resolvedNeckColor}
          roughness={0.82}
          metalness={0.0}
          flatShading
        />
      </mesh>

      {/* Earless Ovoid Faceted Head */}
      <mesh geometry={headGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color={skinColor}
          roughness={0.76}
          metalness={0.0}
          flatShading
        />
      </mesh>

      {/* Head-local accessories (Beard, Glasses, Beanies, Hair) mount cleanly here */}
      {children}
    </group>
  );
}

// ============================================================================
// 5. REUSABLE ACCESSORIES (Beard, Glasses, 2 Beanies, 2 Hair Sets, Scarf)
// ============================================================================

export type ColorAccessoryProps = ThreeElements['group'] & {
  color?: string;
};

/** 1. Reusable Beard (U-jaw, vertical sideburns, and gable mustache) */
export function Beard({ color = '#3e2b1f', ...groupProps }: ColorAccessoryProps) {
  const { jaw, mustache } = useMemo(() => getBeardGeometries(), []);

  return (
    <group name="accessory-beard" {...groupProps}>
      <mesh geometry={jaw} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.82}
          metalness={0.0}
          flatShading
        />
      </mesh>
      <mesh geometry={mustache} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.82}
          metalness={0.0}
          flatShading
        />
      </mesh>
    </group>
  );
}

/** 2. Reusable Low-Poly Round Glasses (3D rims, bridge arch, and side temples) */
export function Glasses({ color = '#2e241e', ...groupProps }: ColorAccessoryProps) {
  const { rim, bridge, templeLeft, templeRight } = useMemo(
    () => getGlassesGeometries(),
    []
  );

  return (
    <group name="accessory-glasses" {...groupProps}>
      <mesh
        geometry={rim}
        position={[-0.034, -0.001, 0.0885]}
        rotation={[0, -0.28, 0]}
        castShadow
      >
        <meshStandardMaterial
          color={color}
          roughness={0.55}
          metalness={0.1}
          flatShading
        />
      </mesh>
      <mesh
        geometry={rim}
        position={[0.034, -0.001, 0.0885]}
        rotation={[0, 0.28, 0]}
        castShadow
      >
        <meshStandardMaterial
          color={color}
          roughness={0.55}
          metalness={0.1}
          flatShading
        />
      </mesh>
      <mesh geometry={bridge} castShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.55}
          metalness={0.1}
          flatShading
        />
      </mesh>
      <mesh geometry={templeRight} castShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.55}
          metalness={0.1}
          flatShading
        />
      </mesh>
      <mesh geometry={templeLeft} castShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.55}
          metalness={0.1}
          flatShading
        />
      </mesh>
    </group>
  );
}

/** 3A. Reusable Cut-Ellipsoid Beanie WITHOUT Ball */
export function BeanieFlat({
  color = '#356f89',
  ...groupProps
}: ColorAccessoryProps) {
  const beanieGeo = useMemo(() => getBeanieFlatGeometry(), []);

  return (
    <group name="accessory-beanie-flat" {...groupProps}>
      <mesh geometry={beanieGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.84}
          metalness={0.0}
          flatShading
        />
      </mesh>
    </group>
  );
}

export type BeaniePomProps = ColorAccessoryProps & {
  pomColor?: string;
};

/** 3B. Reusable Cut-Ellipsoid Beanie WITH Ball (Pom-Pom) on Top */
export function BeaniePom({
  color = '#c88d4a',
  pomColor,
  ...groupProps
}: BeaniePomProps) {
  const beanieGeo = useMemo(() => getBeanieFlatGeometry(), []);
  const pomGeo = useMemo(() => getBeaniePomBallGeometry(), []);
  const ballColor = pomColor ?? color;

  return (
    <group name="accessory-beanie-pom" {...groupProps}>
      <mesh geometry={beanieGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.84}
          metalness={0.0}
          flatShading
        />
      </mesh>
      <mesh
        geometry={pomGeo}
        position={[0, 0.125, -0.005]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={ballColor}
          roughness={0.86}
          metalness={0.0}
          flatShading
        />
      </mesh>
    </group>
  );
}

/** 4. Reusable Kids' Hair (Bangs fringe + temple tabs + nape hairline under beanie) */
export function KidsHair({
  color = '#3b2a20',
  ...groupProps
}: ColorAccessoryProps) {
  const hairGeo = useMemo(() => getKidsHairGeometry(), []);

  return (
    <group name="accessory-kids-hair" {...groupProps}>
      <mesh geometry={hairGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.82}
          metalness={0.0}
          flatShading
        />
      </mesh>
    </group>
  );
}

/** 5. Reusable Women's Shoulder-Length Hair (Works standalone or under a beanie) */
export function WomenHair({
  color = '#dfc184',
  ...groupProps
}: ColorAccessoryProps) {
  const { crown, bob } = useMemo(() => getWomenHairGeometries(), []);

  return (
    <group name="accessory-women-hair" {...groupProps}>
      <mesh geometry={crown} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.82}
          metalness={0.0}
          flatShading
        />
      </mesh>
      <mesh geometry={bob} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.82}
          metalness={0.0}
          flatShading
        />
      </mesh>
    </group>
  );
}

export type ScarfProps = ThreeElements['group'] & {
  size?: HumanSizeKey | HumanSizeSpec;
  color?: string;
};

/** 6. Reusable Double-Wrapped Scarf with Two Chest-Conforming Front Tails */
export function Scarf({
  size = 'adult',
  color = '#e8dec8',
  ...groupProps
}: ScarfProps) {
  const spec = resolveSizeSpec(size);
  const { upperCoil, lowerCoil, longTail, shortTail } = useMemo(
    () => getScarfGeometries(spec),
    [spec]
  );

  return (
    <group name="accessory-scarf" {...groupProps}>
      <mesh geometry={lowerCoil} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.85}
          metalness={0.0}
          flatShading
        />
      </mesh>
      <mesh geometry={upperCoil} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.85}
          metalness={0.0}
          flatShading
        />
      </mesh>
      <mesh geometry={longTail} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.85}
          metalness={0.0}
          flatShading
        />
      </mesh>
      <mesh geometry={shortTail} castShadow receiveShadow>
        <meshStandardMaterial
          color={color}
          roughness={0.85}
          metalness={0.0}
          flatShading
        />
      </mesh>
    </group>
  );
}

// ============================================================================
// 6. COMPOSABLE HUMAN CHARACTER & ALL 13 CHARACTER-SHEET PRESETS
// ============================================================================

export type BeanieVariant = 'none' | 'flat' | 'pom';
export type HairVariant = 'none' | 'kids' | 'women';

export interface HumanCharacterConfig {
  size: HumanSizeKey | HumanSizeSpec;
  coatColor: string;
  skinColor?: string;
  scarfColor?: string;
  hasScarf?: boolean;
  beanieType?: BeanieVariant;
  beanieColor?: string;
  pomColor?: string;
  hairType?: HairVariant;
  hairColor?: string;
  hasBeard?: boolean;
  beardColor?: string;
  hasGlasses?: boolean;
  glassesColor?: string;
}

export const CHARACTER_SHEET_HUMANS = {
  /** Top Row 1: Bald bearded man in slate-grey coat */
  char01: {
    size: 'adult',
    coatColor: '#7b858a',
    hasBeard: true,
    beardColor: '#3e2b1f',
    beanieType: 'none',
    hairType: 'none',
    hasGlasses: false,
    hasScarf: true,
    scarfColor: '#616b70',
  },
  /** Top Row 2: Bearded man with glasses & pom-pom beanie in ochre coat */
  char02: {
    size: 'adult',
    coatColor: '#c48845',
    hasBeard: true,
    beardColor: '#433022',
    beanieType: 'pom',
    beanieColor: '#c88d4a',
    hasGlasses: true,
    glassesColor: '#2c221b',
    hairType: 'none',
    hasScarf: true,
    scarfColor: '#a66f32',
  },
  /** Top Row 3: Shorter woman with shoulder-length grey hair & cream scarf */
  char03: {
    size: 'elderShort',
    coatColor: '#b9533c',
    beanieType: 'none',
    hairType: 'women',
    hairColor: '#9c9994',
    hasScarf: true,
    scarfColor: '#e8dec8',
  },
  /** Top Row 4: Man in teal-blue coat with flat blue beanie, glasses & blue scarf */
  char04: {
    size: 'adult',
    coatColor: '#2e637b',
    beanieType: 'flat',
    beanieColor: '#356f89',
    hasGlasses: true,
    glassesColor: '#473629',
    hairType: 'none',
    hasScarf: true,
    scarfColor: '#255266',
  },
  /** Top Row 5: Blonde woman in golden-ochre coat & flat beanie */
  char05: {
    size: 'adultFemale',
    coatColor: '#d49b4b',
    beanieType: 'flat',
    beanieColor: '#d9a152',
    hairType: 'women',
    hairColor: '#dfc184',
    hasScarf: true,
    scarfColor: '#b88035',
  },
  /** Top Row 6: Taller, slimmer green coat character with flat green beanie */
  char06: {
    size: 'adultTallSlim',
    coatColor: '#608c6a',
    beanieType: 'flat',
    beanieColor: '#679471',
    hairType: 'none',
    hasScarf: true,
    scarfColor: '#4b7354',
  },
  /** Bottom Row 1: Brown-haired woman in warm yellow-gold coat & flat beanie */
  char07: {
    size: 'adultFemale',
    coatColor: '#dfa84e',
    beanieType: 'flat',
    beanieColor: '#e3ae56',
    hairType: 'women',
    hairColor: '#5c3c28',
    hasScarf: true,
    scarfColor: '#c28b37',
  },
  /** Bottom Row 2: Black-haired woman in rich amber coat & flat beanie */
  char08: {
    size: 'adultFemale',
    coatColor: '#cf8c3c',
    beanieType: 'flat',
    beanieColor: '#d59343',
    hairType: 'women',
    hairColor: '#23201e',
    hasScarf: true,
    scarfColor: '#ad6f27',
  },
  /** Bottom Row 3: Tallest boy in teal-blue coat, flat beanie & dark brown bangs */
  char09: {
    size: 'kid1',
    coatColor: '#2f657d',
    beanieType: 'flat',
    beanieColor: '#36718b',
    hairType: 'kids',
    hairColor: '#3b2a20',
    hasScarf: true,
    scarfColor: '#245064',
  },
  /** Bottom Row 4: Second boy in sage-green coat, flat beanie & blonde bangs */
  char10: {
    size: 'kid2',
    coatColor: '#5d8b67',
    beanieType: 'flat',
    beanieColor: '#64946e',
    hairType: 'kids',
    hairColor: '#dfc07e',
    hasScarf: true,
    scarfColor: '#497052',
  },
  /** Bottom Row 5: Third boy in rust-orange coat, flat tan-orange beanie & blonde bangs */
  char11: {
    size: 'kid3',
    coatColor: '#bd6033',
    beanieType: 'flat',
    beanieColor: '#d68738',
    hairType: 'kids',
    hairColor: '#dfc07e',
    hasScarf: true,
    scarfColor: '#9b4a22',
  },
  /** Bottom Row 6: Fourth boy in slate-blue coat, flat slate beanie & black bangs */
  char12: {
    size: 'kid4',
    coatColor: '#5e7384',
    beanieType: 'flat',
    beanieColor: '#495b6b',
    hairType: 'kids',
    hairColor: '#242220',
    hasScarf: true,
    scarfColor: '#465766',
  },
  /** Bottom Row 7: Hairless toddler girl in pink coat & pink pom-pom beanie */
  char13: {
    size: 'toddler',
    coatColor: '#df839b',
    beanieType: 'pom',
    beanieColor: '#e48aa2',
    hairType: 'none',
    hasScarf: true,
    scarfColor: '#c46880',
  },
} as const satisfies Record<string, HumanCharacterConfig>;

export type CharacterPresetId = keyof typeof CHARACTER_SHEET_HUMANS;

export type HumanCharacterProps = ThreeElements['group'] &
  Partial<HumanCharacterConfig> & {
    preset?: CharacterPresetId;
  };

/**
 * Modular human assembler. Pick any `preset` ("char01"…"char13") and override
 * any color or accessory prop on the fly, or configure a custom character from scratch.
 */
export function HumanCharacter({
  preset,
  size,
  coatColor,
  skinColor,
  scarfColor,
  hasScarf,
  beanieType,
  beanieColor,
  pomColor,
  hairType,
  hairColor,
  hasBeard,
  beardColor,
  hasGlasses,
  glassesColor,
  ...groupProps
}: HumanCharacterProps) {
  const base: HumanCharacterConfig = preset
    ? CHARACTER_SHEET_HUMANS[preset]
    : CHARACTER_SHEET_HUMANS.char01;

  const resolvedSize = size ?? base.size;
  const resolvedCoat = coatColor ?? base.coatColor;
  const resolvedSkin = skinColor ?? base.skinColor ?? DEFAULT_SKIN;
  const resolvedShowScarf = hasScarf ?? base.hasScarf ?? true;
  const resolvedScarfColor =
    scarfColor ?? base.scarfColor ?? darkenHex(resolvedCoat, 0.82);

  const resolvedBeanieType = beanieType ?? base.beanieType ?? 'none';
  const resolvedBeanieColor = beanieColor ?? base.beanieColor ?? resolvedCoat;
  const resolvedPomColor = pomColor ?? base.pomColor ?? resolvedBeanieColor;

  const resolvedHairType = hairType ?? base.hairType ?? 'none';
  const resolvedHairColor = hairColor ?? base.hairColor ?? '#5c3c28';

  const resolvedShowBeard = hasBeard ?? base.hasBeard ?? false;
  const resolvedBeardColor = beardColor ?? base.beardColor ?? '#3e2b1f';

  const resolvedShowGlasses = hasGlasses ?? base.hasGlasses ?? false;
  const resolvedGlassesColor = glassesColor ?? base.glassesColor ?? '#2e241e';

  return (
    <group name={preset ?? 'human-character'} {...groupProps}>
      <HumanBody size={resolvedSize} color={resolvedCoat} />
      <HumanArms
        size={resolvedSize}
        coatColor={resolvedCoat}
        skinColor={resolvedSkin}
      />

      {resolvedShowScarf && (
        <Scarf size={resolvedSize} color={resolvedScarfColor} />
      )}

      <HumanHead size={resolvedSize} skinColor={resolvedSkin}>
        {resolvedShowBeard && <Beard color={resolvedBeardColor} />}
        {resolvedShowGlasses && <Glasses color={resolvedGlassesColor} />}

        {resolvedHairType === 'kids' && <KidsHair color={resolvedHairColor} />}
        {resolvedHairType === 'women' && <WomenHair color={resolvedHairColor} />}

        {resolvedBeanieType === 'flat' && (
          <BeanieFlat color={resolvedBeanieColor} />
        )}
        {resolvedBeanieType === 'pom' && (
          <BeaniePom color={resolvedBeanieColor} pomColor={resolvedPomColor} />
        )}
      </HumanHead>
    </group>
  );
}

// Individual convenience exports for direct single-character lab testing at origin (0,0,0)
export const Character01 = (p: HumanCharacterProps) => <HumanCharacter preset="char01" {...p} />;
export const Character02 = (p: HumanCharacterProps) => <HumanCharacter preset="char02" {...p} />;
export const Character03 = (p: HumanCharacterProps) => <HumanCharacter preset="char03" {...p} />;
export const Character04 = (p: HumanCharacterProps) => <HumanCharacter preset="char04" {...p} />;
export const Character05 = (p: HumanCharacterProps) => <HumanCharacter preset="char05" {...p} />;
export const Character06 = (p: HumanCharacterProps) => <HumanCharacter preset="char06" {...p} />;
export const Character07 = (p: HumanCharacterProps) => <HumanCharacter preset="char07" {...p} />;
export const Character08 = (p: HumanCharacterProps) => <HumanCharacter preset="char08" {...p} />;
export const Character09 = (p: HumanCharacterProps) => <HumanCharacter preset="char09" {...p} />;
export const Character10 = (p: HumanCharacterProps) => <HumanCharacter preset="char10" {...p} />;
export const Character11 = (p: HumanCharacterProps) => <HumanCharacter preset="char11" {...p} />;
export const Character12 = (p: HumanCharacterProps) => <HumanCharacter preset="char12" {...p} />;
export const Character13 = (p: HumanCharacterProps) => <HumanCharacter preset="char13" {...p} />;

/**
 * Optional full cast showcase arranging all 13 humans in two rows on y = 0.
 */
export function HumanCastShowcase(props: ThreeElements['group']) {
  const topRow: CharacterPresetId[] = [
    'char01',
    'char02',
    'char03',
    'char04',
    'char05',
    'char06',
  ];
  const bottomRow: CharacterPresetId[] = [
    'char07',
    'char08',
    'char09',
    'char10',
    'char11',
    'char12',
    'char13',
  ];

  return (
    <group name="human-cast-showcase" {...props}>
      {topRow.map((id, idx) => (
        <HumanCharacter
          key={id}
          preset={id}
          position={[(idx - 2.5) * 0.44, 0, -0.28]}
        />
      ))}
      {bottomRow.map((id, idx) => (
        <HumanCharacter
          key={id}
          preset={id}
          position={[(idx - 3) * 0.4, 0, 0.28]}
        />
      ))}
    </group>
  );
}

export default HumanCharacter;
