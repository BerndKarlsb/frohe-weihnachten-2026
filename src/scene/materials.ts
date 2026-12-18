import * as THREE from 'three'

const std = (color: string, opts: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...opts })

export function makeWoodTexture(base = '#a8743f', dark = '#6b4524', light = '#d6a263') {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = base
  g.fillRect(0, 0, 512, 512)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 160; i++) {
    const y = rnd() * 512
    g.strokeStyle = rnd() > 0.5 ? dark : light
    g.globalAlpha = 0.15 + rnd() * 0.3
    g.lineWidth = 1 + rnd() * 3
    g.beginPath()
    g.moveTo(0, y)
    for (let x = 0; x <= 512; x += 64) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 4 + (rnd() - 0.5) * 3)
    g.stroke()
  }
  g.globalAlpha = 1
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

function makeIceTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  const base = g.createLinearGradient(0, 0, 512, 512)
  base.addColorStop(0, '#b4e3ec')
  base.addColorStop(0.42, '#78c5db')
  base.addColorStop(1, '#3f91b2')
  g.fillStyle = base
  g.fillRect(0, 0, 512, 512)
  // Soft, sweeping highlights imitate wind-polished ice.
  for (let i = 0; i < 7; i++) {
    const gr = g.createRadialGradient(110 + i * 52, 170 + (i % 3) * 62, 0, 110 + i * 52, 170 + (i % 3) * 62, 110)
    gr.addColorStop(0, 'rgba(235,255,255,0.24)')
    gr.addColorStop(0.45, 'rgba(179,235,246,0.10)')
    gr.addColorStop(1, 'rgba(120,200,220,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 512, 512)
  }
  let seed = 23
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  g.lineCap = 'round'
  for (let i = 0; i < 17; i++) {
    let x = rnd() * 512
    let y = rnd() * 512
    g.strokeStyle = `rgba(224,250,255,${0.16 + rnd() * 0.24})`
    g.lineWidth = 0.8 + rnd() * 1.5
    g.beginPath()
    g.moveTo(x, y)
    let a = rnd() * Math.PI * 2
    for (let k = 0; k < 4; k++) {
      a += (rnd() - 0.5) * 1.25
      x += Math.cos(a) * (22 + rnd() * 35)
      y += Math.sin(a) * (18 + rnd() * 28)
      g.lineTo(x, y)
      if (rnd() > 0.55) {
        const sx = Math.cos(a + 0.8) * 18
        const sy = Math.sin(a + 0.8) * 18
        g.moveTo(x, y)
        g.lineTo(x + sx, y + sy)
        g.moveTo(x, y)
      }
    }
    g.stroke()
  }
  g.strokeStyle = 'rgba(240,253,255,0.19)'
  g.lineWidth = 12
  g.beginPath()
  g.ellipse(284, 248, 184, 70, -0.45, Math.PI * 0.9, Math.PI * 1.55)
  g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

const woodTex = makeWoodTexture('#90613b', '#4e301e', '#c49763')
woodTex.repeat.set(3, 1)
const iceTex = makeIceTexture()

export const M = {
  platter: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.5, metalness: 0.04, color: '#efd8bb' }),
  platterRim: std('#855731', { roughness: 0.43, flatShading: false }),
  snow: std('#e8eef8', { roughness: 0.94 }),
  snowS: std('#e3ebf7', { roughness: 0.93, flatShading: false, emissive: '#1a2c4c', emissiveIntensity: 0.13 }),
  snowGround: std('#d9e4f4', { roughness: 0.95, flatShading: false, emissive: '#1a2c4c', emissiveIntensity: 0.11 }),
  snowBright: std('#f0f4fb', { roughness: 0.9 }),
  snowShade: std('#a7b8d2', { roughness: 0.95 }),
  ice: new THREE.MeshPhysicalMaterial({
    map: iceTex,
    color: '#ffffff',
    roughness: 0.16,
    metalness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    emissive: '#10485f',
    emissiveIntensity: 0.32,
    flatShading: false,
    envMapIntensity: 1.7,
  }),
  iceGlint: new THREE.MeshBasicMaterial({ color: '#e7fbff', transparent: true, opacity: 0.6, toneMapped: false }),
  icicle: new THREE.MeshStandardMaterial({ color: '#c4e5f3', emissive: '#35637b', emissiveIntensity: 0.18, roughness: 0.12, metalness: 0.12 }),
  stone: std('#929aa7'),
  stoneLight: std('#b8bec8'),
  stoneDark: std('#676e7c'),
  stoneWarm: std('#9c9085'),
  cobble: std('#ffffff', { roughness: 0.82 }),
  wood: std('#875932'),
  woodDark: std('#50321f'),
  woodLight: std('#b17f4c'),
  roof: std('#70442a'),
  roofLight: std('#93613a'),
  tan: std('#c3945c'),
  plaster: std('#cc9f68'),
  plasterLight: std('#e1bd88'),
  plasterCream: std('#d7b487'),
  shutter: std('#385a50'),
  stonePath: std('#929aa5'),
  beam: std('#593720'),
  pine: std('#23513d'),
  pineDark: std('#183d31'),
  pineLight: std('#2f654d'),
  trunk: std('#513320'),
  red: new THREE.MeshStandardMaterial({ color: '#bd2025', roughness: 0.3, metalness: 0.04 }),
  redDark: std('#8f1218'),
  white: std('#ebe5d8'),
  gold: new THREE.MeshStandardMaterial({ color: '#dfaa48', metalness: 0.62, roughness: 0.25, envMapIntensity: 1.4 }),
  iron: std('#28272b', { metalness: 0.5, roughness: 0.5 }),
  clockFace: std('#e9ddbb'),
  window: new THREE.MeshStandardMaterial({
    color: '#ffd18a', emissive: '#ff9e3e', emissiveIntensity: 1.72, roughness: 0.36, flatShading: true,
  }),
  lantern: new THREE.MeshStandardMaterial({
    color: '#ffe0a0', emissive: '#ffab4d', emissiveIntensity: 2.15, roughness: 0.36, flatShading: true,
  }),
  fairy: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd486').multiplyScalar(1.25), toneMapped: false }),
  cable: std('#34251c', { roughness: 0.68, metalness: 0.05, flatShading: false }),
  smoke: new THREE.MeshStandardMaterial({ color: '#dfe5ee', transparent: true, opacity: 0.64, roughness: 1, flatShading: false, depthWrite: false }),
  green: std('#2c5c43'),
}

export function makeGlowTexture(inner = 'rgba(255,214,130,1)', mid = 'rgba(255,170,60,0.35)') {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, inner)
  gr.addColorStop(0.35, mid)
  gr.addColorStop(1, 'rgba(255,170,60,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export const glowTex = makeGlowTexture('rgba(255,211,137,0.95)', 'rgba(255,166,75,0.30)')
export const poolTex = makeGlowTexture('rgba(255,184,98,0.85)', 'rgba(255,150,66,0.25)')

export function gableGeometry(width: number, height: number, length: number) {
  const s = new THREE.Shape()
  s.moveTo(-width / 2, 0)
  s.lineTo(width / 2, 0)
  s.lineTo(0, height)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false })
  g.translate(0, 0, -length / 2)
  return g
}
