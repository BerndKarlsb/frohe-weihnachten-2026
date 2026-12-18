import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type RoofProfile = 'gable' | 'pyramid' | 'cone'

interface SnowCapOpts {
  w: number // extent along x
  l: number // extent along z
  H: number // roof height at the ridge/peak
  T: number // snow thickness
  profile: RoofProfile
  lump?: number
  seed?: number
}

const hash = (x: number, y: number, z: number, s: number) => {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + s * 4.37) * 43758.5453
  return n - Math.floor(n)
}
const vnoise = (x: number, z: number, s: number) =>
  Math.sin(x * 5.1 + s) * Math.cos(z * 4.3 + s * 1.7) * 0.5 + Math.sin(x * 11.3 + z * 9.1 + s) * 0.25 + hash(Math.round(x * 6), 0, Math.round(z * 6), s) * 0.25

/**
 * A puffy, rounded slab of snow that follows a roof profile.
 * Built from a subdivided box that is bent over the roof shape; the rim rolls over like a thick snow blanket.
 */
export function snowCap({ w, l, H, T, profile, lump = 0.03, seed = 1 }: SnowCapOpts) {
  const sx = profile === 'gable' ? 22 : 26
  const sz = profile === 'gable' ? Math.max(14, Math.round(l * 16)) : 26
  let g: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1, sx, 3, sz)
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  g = mergeVertices(g, 1e-4)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    let ux = p.getX(i) * 2
    let uz = p.getZ(i) * 2
    if (profile === 'cone') {
      // map the square grid onto a disc
      const h = Math.hypot(ux, uz)
      if (h > 1e-6) {
        const f = Math.max(Math.abs(ux), Math.abs(uz)) / h
        ux *= f
        uz *= f
      }
    }
    const v = p.getY(i) + 0.5
    let prof: number
    let e: number
    if (profile === 'gable') {
      const d = Math.sqrt(ux * ux + 0.012)
      prof = Math.max(0, H * (1 - d))
      e = Math.max(Math.abs(ux), Math.abs(uz))
    } else if (profile === 'pyramid') {
      const d = Math.pow(Math.pow(Math.abs(ux), 8) + Math.pow(Math.abs(uz), 8), 1 / 8)
      prof = Math.max(0, H * (1 - d))
      e = Math.max(Math.abs(ux), Math.abs(uz))
    } else {
      const d = Math.hypot(ux, uz)
      prof = Math.max(0, H * (1 - d))
      e = d
    }
    const roll = Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, e), 5)))
    const thick = T * (0.25 + 0.75 * roll)
    const n = vnoise(ux * 2, uz * 2, seed) * lump * v * (0.4 + 0.6 * roll)
    p.setXYZ(i, ux * (w / 2), prof + v * thick + n, uz * (l / 2))
  }
  g.computeVertexNormals()
  return g
}

/**
 * A faceted conifer tier with a jagged, drooping skirt (alternating long/short branch tips).
 * Returns the geometry plus the outer tip positions (for snow clumps / lights).
 */
export function jaggedTier(R: number, H: number, n = 10, droop = 0.12, inner = 0.7, seed = 0) {
  const ring: THREE.Vector3[] = []
  const tips: THREE.Vector3[] = []
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + seed
    const outer = i % 2 === 0
    const j = 0.88 + hash(i, seed, 1, 3) * 0.24
    const r = outer ? R * j : R * inner
    const v = new THREE.Vector3(Math.cos(a) * r, outer ? -droop * j : 0.05, Math.sin(a) * r)
    ring.push(v)
    if (outer) tips.push(v.clone())
  }
  const apex = new THREE.Vector3(0, H, 0)
  const center = new THREE.Vector3(0, 0.02, 0)
  const pos: number[] = []
  const push = (...vs: THREE.Vector3[]) => vs.forEach((v) => pos.push(v.x, v.y, v.z))
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    push(apex, b, a)
    push(center, a, b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return { geo: g, tips }
}

/** Lumpy snow mound (flattened blob). */
export function mound(seed = 1) {
  let g: THREE.BufferGeometry = new THREE.SphereGeometry(1, 14, 9)
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  g = mergeVertices(g, 1e-4)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const k = 1 + vnoise(x * 3, z * 3, seed) * 0.18
    p.setXYZ(i, x * k, Math.max(y, -0.05) * k, z * k)
  }
  g.computeVertexNormals()
  return g
}
