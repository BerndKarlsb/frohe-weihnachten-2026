import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mulberry } from './world'

/** Painted midnight backdrop: indigo sky, warm distant lights and a soft amber horizon. */
export function Background() {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 1024
    const g = c.getContext('2d')!
    const sky = g.createLinearGradient(0, 0, 0, 1024)
    sky.addColorStop(0, '#07121f')
    sky.addColorStop(0.3, '#10243a')
    sky.addColorStop(0.53, '#19293b')
    sky.addColorStop(0.67, '#2c2d36')
    sky.addColorStop(0.79, '#3b2c2a')
    sky.addColorStop(0.92, '#30211d')
    sky.addColorStop(1, '#1c1616')
    g.fillStyle = sky
    g.fillRect(0, 0, 512, 1024)

    // a faint moonlit breath behind the tower
    const moon = g.createRadialGradient(150, 300, 6, 150, 300, 270)
    moon.addColorStop(0, 'rgba(86,126,172,0.22)')
    moon.addColorStop(0.5, 'rgba(54,92,139,0.11)')
    moon.addColorStop(1, 'rgba(22,48,80,0)')
    g.fillStyle = moon
    g.fillRect(0, 0, 512, 700)

    // distant amber lights on the horizon
    g.globalCompositeOperation = 'lighter'
    const glow = (x: number, y: number, r: number, rgb: string, alpha: number) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r)
      gr.addColorStop(0, `rgba(${rgb},${alpha})`)
      gr.addColorStop(0.45, `rgba(${rgb},${alpha * 0.42})`)
      gr.addColorStop(1, `rgba(${rgb},0)`)
      g.fillStyle = gr
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
    }
    glow(250, 600, 310, '205,112,54', 0.18)
    glow(420, 520, 200, '226,132,56', 0.15)
    glow(56, 520, 170, '184,102,46', 0.16)
    const rnd = mulberry(109)
    for (let i = 0; i < 27; i++) {
      const x = 20 + rnd() * 472
      const y = 45 + rnd() * 540
      const r = 10 + rnd() * 26
      const warm = rnd() > 0.25 ? '246,176,92' : '255,222,164'
      glow(x, y, r * 2.15, warm, 0.065 + rnd() * 0.08)
      glow(x, y, r * 0.78, '255,209,134', 0.22 + rnd() * 0.2)
    }
    g.globalCompositeOperation = 'source-over'
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.minFilter = THREE.LinearFilter
    t.magFilter = THREE.LinearFilter
    scene.background = t
    return () => {
      scene.background = null
      t.dispose()
    }
  }, [scene])
  return null
}

const SNOW_VERT = /* glsl */ `
attribute vec4 aData; // x phase, y speed, z size, w drift
attribute float aKind;
uniform float uTime;
uniform float uScale;
varying float vAlpha;
varying float vKind;
void main() {
  vec3 p = position;
  float H = 26.0;
  p.y = mod(p.y - uTime * aData.y, H) - 2.0;
  p.x += sin(uTime * 0.6 + aData.x * 6.28) * aData.w;
  p.z += cos(uTime * 0.5 + aData.x * 6.28) * aData.w;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float size = aData.z * uScale / max(1.0, -mv.z);
  gl_PointSize = min(aKind > 0.5 ? 58.0 : 46.0, size * (aKind > 0.5 ? 1.35 : 1.0));
  float edgeFade = smoothstep(-2.0, 0.8, p.y) * (1.0 - smoothstep(21.0, 24.0, p.y));
  vAlpha = edgeFade * (0.42 + 0.48 * aData.x) * mix(0.85, 0.95, aKind);
  vKind = aKind;
  gl_Position = projectionMatrix * mv;
}
`
const SNOW_FRAG = /* glsl */ `
varying float vAlpha;
varying float vKind;
float snowflake(vec2 p) {
  float m = 0.0;
  for (int i = 0; i < 3; i++) {
    float a = float(i) * 1.04719755;
    float c = cos(a);
    float s = sin(a);
    vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    float ax = abs(q.x);
    float ay = abs(q.y);
    float shaft = (1.0 - smoothstep(0.009, 0.024, ay)) * (1.0 - smoothstep(0.37, 0.44, ax));
    // two little V-shaped side branches on each arm
    float branchY = 0.17 + (ax - 0.2) * 0.68;
    float branch = (1.0 - smoothstep(0.008, 0.022, abs(ay - branchY))) * smoothstep(0.19, 0.22, ax) * (1.0 - smoothstep(0.31, 0.36, ax));
    m = max(m, shaft);
    m = max(m, branch * 0.86);
  }
  float r = length(p);
  // tiny hexagonal heart
  float heart = 1.0 - smoothstep(0.035, 0.065, r);
  return max(m * (1.0 - smoothstep(0.43, 0.49, r)), heart * 0.9);
}
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float a;
  if (vKind > 0.5) {
    a = snowflake(p);
  } else {
    float d = length(p) * 2.0;
    a = pow(max(0.0, 1.0 - d), 1.45);
  }
  a *= vAlpha;
  if (a < 0.012) discard;
  gl_FragColor = vec4(0.93, 0.965, 1.0, a);
}
`

export function Snow({ count = 1400 }: { count?: number }) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const { geo, mat } = useMemo(() => {
    const rnd = mulberry(5)
    const pos = new Float32Array(count * 3)
    const data = new Float32Array(count * 4)
    const kind = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * 34
      pos[i * 3 + 1] = rnd() * 26
      pos[i * 3 + 2] = (rnd() - 0.5) * 34 + 4
      const flake = rnd() < 0.19
      data[i * 4] = rnd()
      data[i * 4 + 1] = 0.55 + rnd() * 1.05
      data[i * 4 + 2] = flake ? 0.085 + Math.pow(rnd(), 1.8) * 0.17 : 0.038 + Math.pow(rnd(), 2.6) * 0.13
      data[i * 4 + 3] = 0.16 + rnd() * 0.42
      kind[i] = flake ? 1 : 0
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aData', new THREE.BufferAttribute(data, 4))
    g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5)
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 500 } },
      vertexShader: SNOW_VERT,
      fragmentShader: SNOW_FRAG,
      transparent: true,
      depthWrite: false,
    })
    return { geo: g, mat: m }
  }, [count])

  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uScale.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
  })

  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
}

const BOKEH_VERT = /* glsl */ `
attribute vec4 aData; // phase, size, hue, speed
uniform float uTime;
uniform float uScale;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec3 p = position;
  p.y += sin(uTime * aData.w + aData.x * 6.28) * 0.35;
  p.x += cos(uTime * aData.w * 0.7 + aData.x * 6.28) * 0.25;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = aData.y * uScale / max(1.0, -mv.z);
  vAlpha = 0.58 + 0.32 * sin(uTime * aData.w * 1.1 + aData.x * 12.0);
  vColor = mix(vec3(1.0, 0.54, 0.17), vec3(1.0, 0.74, 0.36), aData.z);
  gl_Position = projectionMatrix * mv;
}
`
const BOKEH_FRAG = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float disc = smoothstep(1.0, 0.58, d);
  float rim = smoothstep(0.7, 0.94, d) * (1.0 - smoothstep(0.94, 1.0, d));
  float soft = exp(-d * d * 3.4);
  float a = (disc * (0.2 + 0.055 * rim) + soft * 0.1) * vAlpha;
  gl_FragColor = vec4(vColor * 1.34, a);
}
`

/** Sparse, softly-focussed amber lights drifting in the distance. */
export function Bokeh({ count = 18 }: { count?: number }) {
  const group = useRef<THREE.Group>(null)
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const { geo, mat } = useMemo(() => {
    const rnd = mulberry(11)
    const pos = new Float32Array(count * 3)
    const data = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const z = -(56 + rnd() * 32)
      pos[i * 3] = (rnd() - 0.5) * 2 * Math.abs(z) * 0.22
      pos[i * 3 + 1] = (rnd() - 0.19) * 2 * Math.abs(z) * 0.3
      pos[i * 3 + 2] = z
      data[i * 4] = rnd()
      data[i * 4 + 1] = 0.48 + rnd() * 1.08
      data[i * 4 + 2] = rnd()
      data[i * 4 + 3] = 0.14 + rnd() * 0.3
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aData', new THREE.BufferAttribute(data, 4))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5)
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 500 } },
      vertexShader: BOKEH_VERT,
      fragmentShader: BOKEH_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    return { geo: g, mat: m }
  }, [count])

  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uScale.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
    if (group.current) {
      group.current.position.copy(camera.position)
      group.current.quaternion.copy(camera.quaternion)
    }
  })

  return (
    <group ref={group}>
      <points geometry={geo} material={mat} frustumCulled={false} renderOrder={-1} />
    </group>
  )
}
