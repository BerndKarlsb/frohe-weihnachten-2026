/** Timing and shared motion curve for the three-part control intro. */
export const INTRO_STEPS = [
  { id: 'turn', label: 'Drehen', duration: 2700 },
  { id: 'zoom', label: 'Zoomen', duration: 3000 },
  { id: 'pan', label: 'Kippen', duration: 2500 },
] as const

export type IntroStepId = (typeof INTRO_STEPS)[number]['id']

export const INTRO_TOTAL_MS = INTRO_STEPS.reduce((sum, step) => sum + step.duration, 0)

export interface IntroBaseView {
  rotation: number
  zoom: number
  polar: number
}

export interface IntroFrame {
  stepIndex: number
  stepId: IntroStepId
  label: string
  progress: number
  rotation: number
  zoom: number
  polar: number
  /** Normalized horizontal dot position: -1 (left) … +1 (right). */
  dotX: number
  /** Normalized vertical dot position: -1 (top) … +1 (bottom). */
  dotY: number
  /** Gap between the two pinch dots, in CSS pixels. */
  zoomGap: number
}

const ZOOM_GAP_NEAR = 18
const ZOOM_GAP_FAR = 38
const TURN_ANGLE = 0.5
const PAN_ANGLE = 0.22

function sweep(progress: number) {
  // 0 → 1 → 0 with zero velocity at both ends.
  return 0.5 - 0.5 * Math.cos(progress * Math.PI * 2)
}

/** Returns both the demo-dot positions and the matching real camera pose. */
export function getIntroFrame(elapsedMs: number, base: IntroBaseView): IntroFrame {
  let local = Math.max(0, Math.min(elapsedMs, INTRO_TOTAL_MS - 0.001))
  let stepIndex = 0
  for (let i = 0; i < INTRO_STEPS.length; i++) {
    const duration = INTRO_STEPS[i].duration
    if (local < duration) {
      stepIndex = i
      break
    }
    local -= duration
    stepIndex = i + 1
  }
  stepIndex = Math.min(stepIndex, INTRO_STEPS.length - 1)
  const step = INTRO_STEPS[stepIndex]
  if (stepIndex === INTRO_STEPS.length) local = step.duration
  const progress = Math.min(1, Math.max(0, local / step.duration))
  const u = sweep(progress)

  if (step.id === 'turn') {
    return {
      stepIndex,
      stepId: step.id,
      label: step.label,
      progress,
      rotation: base.rotation + TURN_ANGLE * u,
      zoom: base.zoom,
      polar: base.polar,
      dotX: u * 2 - 1,
      dotY: 0,
      zoomGap: ZOOM_GAP_NEAR,
    }
  }

  if (step.id === 'zoom') {
    const zoomGap = ZOOM_GAP_NEAR + (ZOOM_GAP_FAR - ZOOM_GAP_NEAR) * u
    return {
      stepIndex,
      stepId: step.id,
      label: step.label,
      progress,
      rotation: base.rotation,
      zoom: (base.zoom * ZOOM_GAP_NEAR) / zoomGap,
      polar: base.polar,
      dotX: 0,
      dotY: 0,
      zoomGap,
    }
  }

  // Upward finger motion raises the tilt angle. If there is little headroom
  // above the current view, the demo turns the other way instead.
  const direction = base.polar <= 1.02 ? 1 : -1
  return {
    stepIndex,
    stepId: step.id,
    label: step.label,
    progress,
    rotation: base.rotation,
    zoom: base.zoom,
    polar: base.polar + direction * PAN_ANGLE * u,
    dotX: 0,
    dotY: direction * (1 - 2 * u),
    zoomGap: ZOOM_GAP_NEAR,
  }
}
