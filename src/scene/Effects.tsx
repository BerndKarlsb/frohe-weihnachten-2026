import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

const VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aAlpha > 0.001 ? max(1.0, aSize * uScale / -mv.z) : 0.0;
  gl_Position = projectionMatrix * mv;
}
`

const FRAG = (square: boolean) => /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float a;
  ${
    square
      ? 'a = step(max(abs(p.x), abs(p.y)), 0.38);'
      : `float d = length(p) * 2.0;
  a = pow(max(0.0, 1.0 - d), 1.6);
  float star = max(0.0, 1.0 - abs(p.x) * 9.0) * max(0.0, 1.0 - abs(p.y) * 2.2) + max(0.0, 1.0 - abs(p.y) * 9.0) * max(0.0, 1.0 - abs(p.x) * 2.2);
  a = clamp(a + star * 0.55, 0.0, 1.0);`
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a * vAlpha);
}
`

export interface EmitOpts {
  pos: THREE.Vector3
  vel: THREE.Vector3
  life: number
  color: THREE.Color
  size: number
}

class Pool {
  points: THREE.Points
  uniforms = { uScale: { value: 500 } }
  private n: number
  private pos: Float32Array
  private vel: Float32Array
  private col: Float32Array
  private size: Float32Array
  private alpha: Float32Array
  private life: Float32Array
  private maxLife: Float32Array
  private baseSize: Float32Array
  private cursor = 0

  constructor(n: number, public gravity: number, public drag: number, additive: boolean, square: boolean, public fade = 1) {
    this.n = n
    this.pos = new Float32Array(n * 3)
    this.vel = new Float32Array(n * 3)
    this.col = new Float32Array(n * 3)
    this.size = new Float32Array(n)
    this.baseSize = new Float32Array(n)
    this.alpha = new Float32Array(n)
    this.life = new Float32Array(n)
    this.maxLife = new Float32Array(n)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5)
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG(square),
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
    this.points = new THREE.Points(g, mat)
    this.points.frustumCulled = false
    this.points.renderOrder = 10
  }

  emit(o: EmitOpts) {
    const i = this.cursor
    this.cursor = (this.cursor + 1) % this.n
    this.pos.set([o.pos.x, o.pos.y, o.pos.z], i * 3)
    this.vel.set([o.vel.x, o.vel.y, o.vel.z], i * 3)
    this.col.set([o.color.r, o.color.g, o.color.b], i * 3)
    this.life[i] = o.life
    this.maxLife[i] = o.life
    this.baseSize[i] = o.size
  }

  update(dt: number) {
    const dragK = Math.exp(-this.drag * dt)
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) {
        this.alpha[i] = 0
        continue
      }
      this.life[i] -= dt
      const k = Math.max(0, this.life[i] / this.maxLife[i])
      const i3 = i * 3
      this.vel[i3] *= dragK
      this.vel[i3 + 1] = this.vel[i3 + 1] * dragK + this.gravity * dt
      this.vel[i3 + 2] *= dragK
      this.pos[i3] += this.vel[i3] * dt
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt
      this.alpha[i] = Math.min(1, k * 2.2 * this.fade + (1 - this.fade))
      this.size[i] = this.baseSize[i] * (0.5 + 0.5 * k)
    }
    const a = this.points.geometry.attributes
    a.position.needsUpdate = a.aColor.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true
  }
}

interface Emitter {
  pos: THREE.Vector3
  time: number
  rate: number
  acc: number
  sizeMul: number
  spread: number
}

const GOLDS = ['#ffe9a8', '#ffd05a', '#fff3c9', '#ffb938'].map((c) => new THREE.Color(c))
const CONFETTI = ['#f4c542', '#e8454b', '#ffffff', '#52c27a', '#4aa8e8', '#f08ac1'].map((c) => new THREE.Color(c))
const FIREWORK = ['#ffd45a', '#ff6b6b', '#6bd6ff', '#9dff8a', '#ff9be6', '#ffffff'].map((c) => new THREE.Color(c))

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(arr: T[]) => arr[(Math.random() * arr.length) | 0]

/** Imperative API for particle effects, valid once <Effects /> is mounted. */
export const fx = {
  sparkleBurst(pos: THREE.Vector3, count = 70, power = 1) {
    pools?.sparkle.burst(pos, count, power)
  },
  fountain(pos: THREE.Vector3, seconds: number, sizeMul = 1, spread = 1) {
    emitters.push({ pos: pos.clone(), time: seconds, rate: 60, acc: 0, sizeMul, spread })
  },
  puff(pos: THREE.Vector3, count = 36) {
    if (!pools) return
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const s = rnd(0.4, 1.3)
      pools.puff.emit({
        pos: pos.clone().add(new THREE.Vector3(rnd(-0.2, 0.2), rnd(-0.1, 0.2), rnd(-0.2, 0.2))),
        vel: new THREE.Vector3(Math.cos(a) * s, rnd(0.2, 1.1), Math.sin(a) * s),
        life: rnd(0.6, 1.1),
        color: new THREE.Color('#ffffff'),
        size: rnd(0.14, 0.3),
      })
    }
  },
  confetti(pos: THREE.Vector3, count = 160) {
    if (!pools) return
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const up = rnd(0.5, 1)
      const s = rnd(1.5, 4.2)
      pools.confetti.emit({
        pos: pos.clone(),
        vel: new THREE.Vector3(Math.cos(a) * s * (1 - up * 0.4), up * rnd(3, 6.5), Math.sin(a) * s * (1 - up * 0.4)),
        life: rnd(1.6, 2.8),
        color: pick(CONFETTI),
        size: rnd(0.09, 0.15),
      })
    }
  },
  fireworks(on: boolean) {
    fireworksOn = on
    fwTimer = 0
  },
}

let pools: {
  sparkle: Pool & { burst: (p: THREE.Vector3, n: number, power: number) => void }
  confetti: Pool
  puff: Pool
  firework: Pool
} | null = null
const emitters: Emitter[] = []
let fireworksOn = false
let fwTimer = 0

export function Effects() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)

  const p = useMemo(() => {
    const sparkle = new Pool(900, -3.2, 0.6, true, false) as Pool & { burst: (p: THREE.Vector3, n: number, power: number) => void }
    sparkle.burst = (pos, n, power) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const sp = rnd(1.0, 4.2) * power
        sparkle.emit({
          pos: pos.clone(),
          vel: new THREE.Vector3(Math.cos(a) * sp * 0.7, rnd(1.2, 3.8) * power, Math.sin(a) * sp * 0.7),
          life: rnd(1.0, 2.2),
          color: pick(GOLDS).clone().multiplyScalar(1.6),
          size: rnd(0.12, 0.28),
        })
      }
    }
    const confetti = new Pool(500, -5.5, 0.9, false, true, 0.5)
    const puff = new Pool(240, -0.3, 1.4, false, false)
    const firework = new Pool(1600, -2.2, 0.9, true, false)
    return { sparkle, confetti, puff, firework }
  }, [])

  useEffect(() => {
    pools = p
    return () => {
      pools = null
      emitters.length = 0
      fireworksOn = false
    }
  }, [p])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const scale = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
    for (const pool of [p.sparkle, p.confetti, p.puff, p.firework]) {
      pool.uniforms.uScale.value = scale
      pool.update(dt)
    }
    for (let i = emitters.length - 1; i >= 0; i--) {
      const e = emitters[i]
      e.time -= dt
      e.acc += dt * e.rate
      while (e.acc >= 1) {
        e.acc -= 1
        const a = Math.random() * Math.PI * 2
        const s = rnd(0.1, 0.7) * e.spread
        p.sparkle.emit({
          pos: e.pos.clone().add(new THREE.Vector3(rnd(-0.1, 0.1), 0, rnd(-0.1, 0.1))),
          vel: new THREE.Vector3(Math.cos(a) * s, rnd(2.2, 4.2), Math.sin(a) * s),
          life: rnd(0.7, 1.4),
          color: pick(GOLDS).clone().multiplyScalar(1.6),
          size: rnd(0.07, 0.15) * e.sizeMul,
        })
      }
      if (e.time <= 0) emitters.splice(i, 1)
    }
    if (fireworksOn) {
      fwTimer -= dt
      if (fwTimer <= 0) {
        fwTimer = rnd(0.35, 0.9)
        const center = new THREE.Vector3(rnd(-7, 7), rnd(5, 13), -34).applyMatrix4(camera.matrixWorld)
        const base = pick(FIREWORK)
        const alt = pick(FIREWORK)
        const n = 90
        for (let i = 0; i < n; i++) {
          const u = Math.random() * 2 - 1
          const t = Math.random() * Math.PI * 2
          const r = Math.sqrt(1 - u * u)
          const sp = rnd(5, 8.5)
          p.firework.emit({
            pos: center,
            vel: new THREE.Vector3(r * Math.cos(t) * sp, u * sp, r * Math.sin(t) * sp * 0.4).applyQuaternion(camera.quaternion),
            life: rnd(1.1, 1.9),
            color: (i % 3 ? base : alt).clone().multiplyScalar(2.4),
            size: rnd(0.5, 0.9),
          })
        }
      }
    }
  })

  return (
    <>
      <primitive object={p.sparkle.points} />
      <primitive object={p.confetti.points} />
      <primitive object={p.puff.points} />
      <primitive object={p.firework.points} />
    </>
  )
}
