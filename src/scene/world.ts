import * as THREE from 'three'

export const GY = 0.72 // snow ground height (diorama-local)
export const SNOW_R = 4.95

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function snowHeight(x: number, z: number) {
  const r = Math.hypot(x, z)
  const pond = Math.hypot((x + 2.4) / 1.65, (z + 1.55) / 1.2)
  const noise = (Math.sin(x * 1.3) * Math.cos(z * 1.1) * 0.045 + Math.sin(x * 2.7 + z * 1.9) * 0.02 + Math.sin(x * 0.7 - z * 0.9) * 0.03) * (1 - smoothstep(3.9, SNOW_R, r)) * smoothstep(0.95, 1.5, pond)
  // Gentle wind-sculpted banks around the open edges of the clearing.
  const bank = smoothstep(2.05, 2.9, r) * (1 - smoothstep(4.25, SNOW_R, r)) * smoothstep(0.9, 1.35, pond)
  const drift = (Math.sin(x * 1.7 + z * 0.65) * Math.cos(z * 1.35 - x * 0.25) * 0.05 + Math.sin(x * 2.4 - z * 1.8) * 0.022 + Math.sin(x * 3.5 + z * 2.8) * 0.007) * bank
  return GY + noise + drift - smoothstep(4.1, SNOW_R, r) * 0.03
}

export const faceCenter = (x: number, z: number) => Math.atan2(-x, -z)

export function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Spot {
  x: number
  y: number
  z: number
  rot: number
}

const sp = (x: number, z: number, rot: number, dy = 0, y?: number): Spot => ({
  x,
  z,
  rot,
  y: y ?? snowHeight(x, z) + dy,
})

// Order matters: with fewer memories the first N spots are used.
export const SPOTS: Spot[] = [
  sp(-2.1, 1.43, 0.4, 0, GY + 0.28), // inside the gazebo
  sp(-0.9, 0.55, -0.5), // under the tree (front left)
  sp(3.2, -0.55, 0.45), // in the open gap between the bakery and the clock tower
  sp(-0.615, 4.06, -1.73, 0.29), // seated in the sleigh by the front-left lamp
  sp(1.0, 0.6, 2.2), // under the tree (front right)
  sp(-0.85, -2.4, 0.9), // beside the stone bridge
  sp(1.55, -1.15, -0.4), // at the clocktower entrance
  sp(4.0, 2.3, 0.3), // behind the bakery (chimney side)
  sp(-3.45, 0.55, 1.2), // at the pond fence
  sp(-1.2, 1.9, -0.9), // beside the gazebo steps
  sp(3.1, -3.0, 0.6), // behind the clocktower
  sp(1.32, 4.05, -0.5), // front clearing, between the path and the right-hand pine
  sp(4.42, -0.15, 0.8), // right-hand rim, beyond the fence
  sp(-4.32, -0.72, 1.0), // snowy bank to the left of the pond
  sp(-2.3, -4.0, 0.72), // back rim, behind the fenced pines
  sp(-4.4, 1.45, -0.55), // left border, beside the gazebo
  sp(1.1, -4.5, 1.1), // back clearing, between the pine and the clock tower
  sp(2.25, 2.75, 0.6), // front-right snow, between the path, bakery and pines
]
