import type { Group, Object3D } from 'three'

/** Mutable per-frame state shared between the 3D scene parts (not React state). */
export const runtime = {
  rotation: 0,
  velocity: 0,
  dragging: false,
  polar: 0.96,
  zoom: 1,
  diorama: null as Group | null,
  gifts: new Map<number, Group>(),
  hitboxes: new Map<number, Object3D>(),
}
