import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useGame } from '../store'
import { runtime } from '../runtime'
import { getIntroFrame } from '../intro'

// Wider vertical tilt range: high overhead views down to a low angle that looks under roofs.
const POLAR_MIN = Math.PI / 4.6
const POLAR_MAX = Math.PI / 2.45
const TAP_SLOP = 10
const ZOOM_MIN = 0.3 // closer
const ZOOM_MAX = 1.15 // slightly farther than the default framing
const IDLE_HINT_SECONDS = 8
const BASE_ASPECT = 9 / 16
const TARGET = new THREE.Vector3(0, 1.0, 0)

const idle = { t: 0 }
const raycaster = new THREE.Raycaster()

/** Camera framing (landing vs. gameplay) + turntable rotation + tap/drag input + idle hints. */
export function Controller() {
  const { camera, gl, size } = useThree()
  const cam = camera as THREE.PerspectiveCamera
  const rig = useRef({ dist: 36, zoom: 1, polar: 0.98, off: 0.15 })
  const swipeTimer = useRef(0)

  useEffect(() => {
    if (!location.search.includes('debug')) return
    ;(window as unknown as Record<string, unknown>).__dbg = { runtime, camera, useGame, THREE, pickGift, firstSolidDistance, giftCenter, raycaster }
  }, [camera])

  useEffect(() => {
    const el = gl.domElement
    const pts = new Map<number, { x: number; y: number }>()
    let down: { x: number; y: number; id: number } | null = null
    let last = { x: 0, y: 0, t: 0 }
    let moved = false
    let pinch: { d: number; zoom: number } | null = null
    let gestureLocked = false

    const pinchDist = () => {
      const [a, b] = [...pts.values()]
      return Math.hypot(a.x - b.x, a.y - b.y) || 1
    }

    const onDown = (e: PointerEvent) => {
      const s = useGame.getState()
      if (s.swipeHint) s.setSwipeHint(false)
      if (s.phase !== 'SEARCHING') return
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      el.setPointerCapture(e.pointerId)
      if (pts.size >= 2) {
        // second finger: switch from drag to pinch-zoom (never a tap)
        gestureLocked = true
        down = null
        runtime.dragging = false
        runtime.velocity = 0
        pinch = { d: pinchDist(), zoom: runtime.zoom }
        return
      }
      if (gestureLocked) return
      down = { x: e.clientX, y: e.clientY, id: e.pointerId }
      last = { x: e.clientX, y: e.clientY, t: performance.now() }
      moved = false
      runtime.dragging = true
      runtime.velocity = 0
    }
    const onMove = (e: PointerEvent) => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pinch && pts.size >= 2) {
        runtime.zoom = THREE.MathUtils.clamp((pinch.zoom * pinch.d) / pinchDist(), ZOOM_MIN, ZOOM_MAX)
        return
      }
      if (!down || e.pointerId !== down.id) return
      const now = performance.now()
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_SLOP) moved = true
      if (moved) {
        const k = 3.2 / Math.min(size.width, 520)
        const dRot = dx * k
        runtime.rotation += dRot
        const dtMs = Math.max(1, now - last.t)
        runtime.velocity = THREE.MathUtils.lerp(runtime.velocity, (dRot / dtMs) * 1000, 0.5)
        runtime.polar = THREE.MathUtils.clamp(runtime.polar - dy * 0.002, POLAR_MIN, POLAR_MAX)
      }
      last = { x: e.clientX, y: e.clientY, t: now }
    }
    const release = (e: PointerEvent) => {
      pts.delete(e.pointerId)
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
      if (pts.size < 2) pinch = null
      if (pts.size === 0) gestureLocked = false
    }
    const onUp = (e: PointerEvent) => {
      const mine = down && e.pointerId === down.id
      release(e)
      if (!mine) return
      const wasTap = !moved
      down = null
      runtime.dragging = false
      if (performance.now() - last.t > 90) runtime.velocity = 0
      if (wasTap && useGame.getState().phase === 'SEARCHING') {
        const rect = el.getBoundingClientRect()
        const spot = pickGift(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1, cam)
        if (spot !== null) {
          idle.t = 0
          useGame.getState().openBox(spot)
        }
      }
    }
    const onCancel = (e: PointerEvent) => {
      if (down && e.pointerId === down.id) {
        down = null
        runtime.dragging = false
      }
      release(e)
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (useGame.getState().phase !== 'SEARCHING') return
      runtime.zoom = THREE.MathUtils.clamp(runtime.zoom * Math.exp(e.deltaY * 0.0012), ZOOM_MIN, ZOOM_MAX)
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onCancel)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onCancel)
      el.removeEventListener('wheel', onWheel)
    }
  }, [gl, cam, size.width])
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const s = useGame.getState()

    // --- camera rig ---
    const intro = s.phase === 'INTRO'
    if (intro) {
      const frame = getIntroFrame(performance.now() - runtime.introStartedAt, runtime.introBase)
      runtime.rotation = frame.rotation
      runtime.zoom = frame.zoom
      runtime.polar = frame.polar
      runtime.velocity = 0
    }
    const aspect = size.width / size.height
    const fit = Math.max(1, BASE_ASPECT / aspect)
    const landing = s.phase === 'LANDING' || s.phase === 'LOADING'
    if (landing) runtime.zoom = 1
    const targetDist = (landing ? 29.4 : 27.9) * fit
    const targetPolar = landing ? 0.98 : runtime.polar
    const targetOff = landing ? 0.1 : 0.02
    const r = rig.current
    r.dist = THREE.MathUtils.damp(r.dist, targetDist, 2.5, dt)
    if (intro) {
      // Follow the intro's dot motion exactly instead of adding damping lag.
      r.zoom = runtime.zoom
      r.polar = runtime.polar
    } else {
      r.zoom = THREE.MathUtils.damp(r.zoom, runtime.zoom, 9, dt)
      r.polar = THREE.MathUtils.damp(r.polar, targetPolar, 3, dt)
    }
    const opening = s.phase === 'OPENING_DECOY' || s.phase === 'OPENING_FINAL'
    if (opening && !runtime.openingCameraReady && Math.abs(r.zoom - 1) < 0.012) {
      runtime.openingCameraReady = true
    }
    r.off = THREE.MathUtils.damp(r.off, targetOff, 2.5, dt)
    const aim = runtime.photoTarget ?? TARGET
    cam.position.set(aim.x, aim.y + r.dist * r.zoom * Math.cos(r.polar), aim.z + r.dist * r.zoom * Math.sin(r.polar))
    cam.lookAt(aim)
    cam.setViewOffset(size.width, size.height, 0, r.off * size.height, size.width, size.height)

    // --- turntable ---
    if (s.phase === 'LANDING') {
      runtime.rotation += 0.15 * dt
    } else if (s.phase === 'SEARCHING') {
      if (!runtime.dragging) {
        runtime.rotation += runtime.velocity * dt
        runtime.velocity *= Math.exp(-3.2 * dt)
        if (Math.abs(runtime.velocity) < 0.002) runtime.velocity = 0
      }
    } else {
      runtime.velocity = 0
    }
    if (runtime.diorama) runtime.diorama.rotation.y = runtime.rotation

    // --- idle hints ---
    if (s.phase === 'SEARCHING') {
      idle.t += dt
      if (idle.t >= IDLE_HINT_SECONDS) {
        idle.t = 0
        giveHint(cam)
      }
      if (s.swipeHint) {
        swipeTimer.current += dt
        if (swipeTimer.current > 4.5) s.setSwipeHint(false)
      } else swipeTimer.current = 0
    } else {
      idle.t = 0
      if (s.swipeHint) s.setSwipeHint(false)
    }
  })

  return null
}

function presentSpots() {
  const s = useGame.getState()
  const out: number[] = []
  runtime.hitboxes.forEach((_, i) => {
    if (!s.opened.includes(i) && s.active?.spot !== i) out.push(i)
  })
  return out
}

const _c = new THREE.Vector3()
const HIT_RADIUS = 0.85 // world units, generous vs. the ~0.4 visual box
const OCCLUSION_SLACK = 0.7

const isSkipped = (o: THREE.Object3D) => {
  for (let p: THREE.Object3D | null = o; p && p !== runtime.diorama; p = p.parent) if (p.userData.skipOcclusion) return true
  return false
}

/** Distance along the current raycaster ray to the first solid village mesh (ignoring gifts/markers). */
function firstSolidDistance() {
  if (!runtime.diorama) return Infinity
  for (const h of raycaster.intersectObject(runtime.diorama, true)) {
    const o = h.object as THREE.Mesh
    if (!o.isMesh || !o.visible || (o.material as THREE.Material).transparent || isSkipped(o)) continue
    return h.distance
  }
  return Infinity
}

function giftCenter(i: number, out: THREE.Vector3) {
  runtime.gifts.get(i)!.getWorldPosition(out)
  out.y += 0.3
  return out
}

function pickGift(nx: number, ny: number, camera: THREE.PerspectiveCamera): number | null {
  const spots = presentSpots()
  if (!spots.length) return null
  raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera)
  const ray = raycaster.ray
  const cands: { i: number; d2: number; t: number }[] = []
  for (const i of spots) {
    giftCenter(i, _c)
    const d2 = ray.distanceSqToPoint(_c)
    if (d2 > HIT_RADIUS * HIT_RADIUS) continue
    cands.push({ i, d2, t: _c.clone().sub(ray.origin).dot(ray.direction) })
  }
  if (!cands.length) return null
  cands.sort((a, b) => a.d2 - b.d2)
  const solid = firstSolidDistance()
  const hit = cands.find((c) => solid >= c.t - OCCLUSION_SLACK)
  return hit ? hit.i : null
}

function isVisible(i: number, camera: THREE.PerspectiveCamera) {
  giftCenter(i, _c)
  const ndc = _c.clone().project(camera)
  if (Math.abs(ndc.x) > 0.9 || ndc.y < -0.8 || ndc.y > 0.85) return false
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera)
  return firstSolidDistance() >= _c.clone().sub(raycaster.ray.origin).length() - OCCLUSION_SLACK
}

/** Idle hint: only tells the player to spin the village when no unopened gift is in view (no highlighting). */
function giveHint(camera: THREE.PerspectiveCamera) {
  const spots = presentSpots()
  if (!spots.length) return
  if (!spots.some((i) => isVisible(i, camera))) useGame.getState().setSwipeHint(true)
}
