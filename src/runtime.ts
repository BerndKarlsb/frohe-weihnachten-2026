import type { Group, Object3D } from 'three'

export interface SavedView {
  zoom: number
  polar: number
  rotation: number
}

/** Mutable per-frame state shared between the 3D scene parts (not React state). */
export const runtime = {
  rotation: 0,
  velocity: 0,
  dragging: false,
  polar: 0.96,
  zoom: 1,
  /** The searching view to restore after closing an opened gift. */
  viewBeforeOpening: null as SavedView | null,
  /** True once the camera has finished zooming out for a gift opening. */
  openingCameraReady: true,
  diorama: null as Group | null,
  gifts: new Map<number, Group>(),
  hitboxes: new Map<number, Object3D>(),
}
