import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useGame } from '../store'
import { runtime } from '../runtime'
import { GIFT_W, GiftBox } from './GiftBox'
import { glowTex } from './materials'
import { fx } from './Effects'

const T_MOVE = 0.85
const T_DRUM = 0.65
const T_CLOSE = 0.5

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const easeOutBack = (x: number) => {
  const c1 = 1.4
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

const _v = new THREE.Vector3()
const _v2 = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()

/** The box that detaches from the village, flies to the foreground and pops open. */
export function FeaturedGift() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const group = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)
  const glow = useRef<THREE.Sprite>(null)
  const openRef = useRef(0)
  const warm = useRef(0)
  const active = useGame((s) => s.active)
  const closing = useGame((s) => s.closing)

  const st = useRef({
    on: false,
    t: 0,
    final: false,
    popped: false,
    revealed: false,
    closeT: -1,
    drum: false,
    startPos: new THREE.Vector3(),
    startQuat: new THREE.Quaternion(),
    startScale: 1,
    pos: new THREE.Vector3(),
  })

  useEffect(() => {
    const s = st.current
    const g = group.current!
    if (!active) {
      s.on = false
      fx.fireworks(false)
      return
    }
    const src = runtime.gifts.get(active.spot)
    if (src) {
      src.updateWorldMatrix(true, false)
      const sc = new THREE.Vector3()
      src.matrixWorld.decompose(s.startPos, s.startQuat, sc)
      s.startScale = sc.x
    }
    s.on = true
    s.t = 0
    s.final = active.final
    s.popped = false
    s.revealed = false
    s.closeT = -1
    s.drum = false
    openRef.current = 0
    g.visible = true
    g.position.copy(s.startPos)
    g.quaternion.copy(s.startQuat)
    g.scale.setScalar(s.startScale)
  }, [active?.spot, active?.memoryIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (closing && st.current.on && st.current.closeT < 0) {
      st.current.closeT = 0
      if (group.current) group.current.visible = true
      fx.puff(st.current.pos, 44)
    }
  }, [closing])

  useEffect(() => () => fx.fireworks(false), [])

  useFrame((_, dtRaw) => {
    const s = st.current
    const g = group.current!
    if (!s.on) {
      // stay (practically invisible) in the scene for a moment so its shaders are compiled up front
      if (warm.current < 45) warm.current++
      else g.visible = false
      return
    }
    // Once the real memory/gift image is shown, the enlarged box would compete
    // with the diorama behind it. Hide it until the user closes the overlay.
    if (useGame.getState().revealed && s.closeT < 0) {
      g.visible = false
      return
    }
    // The click first saves the user's view and pulls the camera back to the
    // full-village framing. Only then does the gift start its flight and pop.
    if (!runtime.openingCameraReady) return
    const dt = Math.min(dtRaw, 0.05)
    s.t += dt
    // target in front of camera, lower-centre of the screen
    const aspect = size.width / size.height
    const D = 11
    _v.set(0, -0.44, 0.5).unproject(camera).sub(camera.position).normalize()
    const targetPos = camera.position.clone().addScaledVector(_v, D)
    const visibleW = 2 * D * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect
    const targetScale = (0.42 * visibleW) / (GIFT_W * 1.2)
    _e.set(0.5, -0.22, 0)
    const targetQuat = camera.quaternion.clone().multiply(_q.setFromEuler(_e))

    const u = clamp01(s.t / T_MOVE)
    const e = easeInOut(u)
    const ctrl = _v2.copy(s.startPos).lerp(targetPos, 0.5).add(new THREE.Vector3(0, 3.5, 0))
    const a = s.startPos.clone().lerp(ctrl, e)
    const b = ctrl.clone().lerp(targetPos, e)
    g.position.copy(a.lerp(b, e))
    g.quaternion.slerpQuaternions(s.startQuat, targetQuat, e)
    let scale = THREE.MathUtils.lerp(s.startScale, targetScale, e)

    const tPop = T_MOVE + (s.final ? T_DRUM : 0.05)
    if (s.final && s.t > T_MOVE && s.t < tPop) {
      if (!s.drum) {
        s.drum = true
      }
      const k = (s.t - T_MOVE) / T_DRUM
      g.rotateZ(Math.sin(s.t * 70) * 0.07 * (0.4 + k))
      g.rotateX(Math.cos(s.t * 55) * 0.04 * k)
      scale *= 1 + Math.sin(s.t * 40) * 0.025 * k
      if (light.current) light.current.intensity = 4 * k
    }

    if (!s.popped && s.t >= tPop) {
      s.popped = true
      g.updateWorldMatrix(true, false)
      const top = new THREE.Vector3(0, 0.45, 0).applyMatrix4(g.matrixWorld)
      fx.sparkleBurst(top, s.final ? 140 : 80, s.final ? 1.5 : 1.15)
      fx.fountain(top, s.final ? 3.5 : 2.2, 1.6, 2.2)
      if (s.final) {
        fx.confetti(top, 200)
        fx.fireworks(true)
      }
    }

    if (s.popped) {
      const o = clamp01((s.t - tPop) / 0.55)
      openRef.current = easeOutBack(o)
      g.translateY(Math.sin(s.t * 2.2) * 0.05)
      if (!s.revealed && s.t - tPop > 0.22) {
        s.revealed = true
        useGame.getState().setRevealed()
      }
      if (light.current) light.current.intensity = 4.5 * Math.min(1, o * 1.5)
      if (glow.current) (glow.current.material as THREE.SpriteMaterial).opacity = 0.3 * o
    } else if (glow.current) {
      ;(glow.current.material as THREE.SpriteMaterial).opacity = s.final && s.t > T_MOVE ? 0.25 * ((s.t - T_MOVE) / T_DRUM) : 0
    }

    if (s.closeT >= 0) {
      s.closeT += dt
      const k = clamp01(s.closeT / T_CLOSE)
      scale *= Math.max(0.0001, 1 - k * k * k)
      g.rotateY(k * 0.4)
      if (k >= 1) {
        s.on = false
        g.visible = false
        useGame.getState().finishClose()
        return
      }
    }
    s.pos.copy(g.position)
    g.scale.setScalar(scale)
  })

  return (
    <group ref={group} scale={0.001} position={[0, 3, 0]}>
      <GiftBox openRef={openRef} />
      <pointLight ref={light} position={[0, 0.5, 0.1]} color="#ffc35a" intensity={0} distance={9} decay={2} />
      <sprite ref={glow} position={[0, 0.5, 0.05]} scale={[2.4, 2.4, 1]}>
        <spriteMaterial map={glowTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0} />
      </sprite>
    </group>
  )
}
