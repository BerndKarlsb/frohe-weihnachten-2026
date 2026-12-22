import type { Group, Object3D, Vector3 } from 'three'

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
  /** Start time and saved pose for the staged control intro. */
  introStartedAt: 0,
  introBase: { rotation: 0, zoom: 1, polar: 0.96 },
  /** The searching view to restore after closing an opened gift. */
  viewBeforeOpening: null as SavedView | null,
  /** True once the camera has finished zooming out for a gift opening. */
  openingCameraReady: true,
  /** Optional look-at point for the pre-composed Familienfoto staging. */
  photoTarget: null as Vector3 | null,
  /** Freezes the rim train at a chosen clock time while the Familienfoto is captured. */
  photoTrainTime: null as number | null,
  diorama: null as Group | null,
  gifts: new Map<number, Group>(),
  hitboxes: new Map<number, Object3D>(),
}
