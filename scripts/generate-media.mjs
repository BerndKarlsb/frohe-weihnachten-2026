// Generates placeholder media for public/media (images, videos, gift cards).
// Run with: npm run media
import { mkdirSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import sharp from 'sharp'
import ffmpegPath from 'ffmpeg-static'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const memDir = join(root, 'public', 'media', 'memories')
const finalDir = join(root, 'public', 'media', 'final')
mkdirSync(memDir, { recursive: true })
mkdirSync(finalDir, { recursive: true })

const FONT = "Segoe UI, Helvetica, Arial, sans-serif"

const palettes = [
  ['#ff7e5f', '#feb47b'],
  ['#36d1dc', '#5b86e5'],
  ['#f093fb', '#f5576c'],
  ['#43e97b', '#38f9d7'],
  ['#fa709a', '#fee140'],
  ['#30cfd0', '#330867'],
  ['#a18cd1', '#fbc2eb'],
  ['#f6d365', '#fda085'],
  ['#667eea', '#764ba2'],
  ['#ff9a9e', '#fad0c4'],
]

function memorySvg(w, h, idx, label, pal) {
  const s = Math.min(w, h)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[1]}"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <circle cx="${w * 0.82}" cy="${h * 0.16}" r="${s * 0.16}" fill="#ffffff" opacity="0.28"/>
  <circle cx="${w * 0.15}" cy="${h * 0.85}" r="${s * 0.24}" fill="#ffffff" opacity="0.18"/>
  <rect x="${s * 0.04}" y="${s * 0.04}" width="${w - s * 0.08}" height="${h - s * 0.08}" rx="${s * 0.04}" fill="none" stroke="#fff" stroke-width="${s * 0.01}" opacity="0.7"/>
  <text x="${w / 2}" y="${h * 0.42}" font-family="${FONT}" font-weight="800" font-size="${s * 0.34}" fill="#fff" text-anchor="middle">#${idx}</text>
  <text x="${w / 2}" y="${h * 0.58}" font-family="${FONT}" font-weight="700" font-size="${s * 0.06}" fill="#fff" text-anchor="middle">Platzhalter #${idx}</text>
  <text x="${w / 2}" y="${h * 0.58 + s * 0.085}" font-family="${FONT}" font-size="${s * 0.05}" fill="#fff" text-anchor="middle">${label}</text>
  <text x="${w / 2}" y="${h * 0.58 + s * 0.16}" font-family="${FONT}" font-size="${s * 0.04}" fill="#fff" opacity="0.85" text-anchor="middle">${w}×${h}</text>
</svg>`
}

// idx, filename suffix, type, size, label
const memories = [
  [1, '01_portrait.svg', 'image', [540, 960], 'Hochformat Bild 9:16'],
  [2, '02_clip_portrait.mp4', 'video', [540, 960], 'Hochformat Video 9:16'],
  [3, '03_landscape.svg', 'image', [960, 540], 'Querformat Bild 16:9'],
  [4, '04_square.svg', 'image', [700, 700], 'Quadrat Bild 1:1'],
  [5, '05_clip_landscape.mp4', 'video', [960, 540], 'Querformat Video 16:9'],
  [6, '06_portrait.svg', 'image', [600, 800], 'Hochformat Bild 3:4'],
  [7, '07_landscape.svg', 'image', [800, 600], 'Querformat Bild 4:3'],
  [8, '08_clip_portrait.mp4', 'video', [540, 720], 'Hochformat Video 3:4'],
  [9, '09_portrait.svg', 'image', [540, 960], 'Hochformat Bild 9:16'],
  [10, '10_landscape.svg', 'image', [960, 540], 'Querformat Bild 16:9'],
]

for (const [idx, file, type, [w, h], label] of memories) {
  if (type === 'image') {
    writeFileSync(join(memDir, file), memorySvg(w, h, idx, label, palettes[idx - 1]))
    console.log('image', file)
  }
}

const FPS = 20
const SECONDS = 4
const FRAMES = FPS * SECONDS

async function makeVideo([idx, file, , [w, h], label]) {
  const tmp = mkdtempSync(join(tmpdir(), 'wb-vid-'))
  const pal = palettes[idx - 1]
  const s = Math.min(w, h)
  for (let f = 0; f < FRAMES; f++) {
    const t = f / FRAMES
    const a = t * Math.PI * 2
    const cx = w / 2 + Math.cos(a) * w * 0.28
    const cy = h * 0.28 + Math.sin(a) * h * 0.06
    const pulse = 1 + Math.sin(a * 2) * 0.1
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs><linearGradient id="g" x1="${0.5 + Math.cos(a) * 0.5}" y1="0" x2="${0.5 - Math.cos(a) * 0.5}" y2="1">
    <stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[1]}"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <circle cx="${cx}" cy="${cy}" r="${s * 0.12 * pulse}" fill="#fff" opacity="0.85"/>
  <text x="${w / 2}" y="${h * 0.55}" font-family="${FONT}" font-weight="800" font-size="${s * 0.3}" fill="#fff" text-anchor="middle">#${idx}</text>
  <text x="${w / 2}" y="${h * 0.66}" font-family="${FONT}" font-weight="700" font-size="${s * 0.055}" fill="#fff" text-anchor="middle">Platzhalter #${idx}</text>
  <text x="${w / 2}" y="${h * 0.66 + s * 0.08}" font-family="${FONT}" font-size="${s * 0.045}" fill="#fff" text-anchor="middle">${label}</text>
  <rect x="${s * 0.06}" y="${h - s * 0.09}" width="${(w - s * 0.12) * t}" height="${s * 0.02}" rx="${s * 0.01}" fill="#fff" opacity="0.9"/>
</svg>`
    await sharp(Buffer.from(svg)).png().toFile(join(tmp, `f${String(f).padStart(4, '0')}.png`))
  }
  const out = join(memDir, file)
  const freq = 330 + idx * 40
  const r = spawnSync(
    ffmpegPath,
    [
      '-y', '-loglevel', 'error',
      '-framerate', String(FPS), '-i', join(tmp, 'f%04d.png'),
      '-f', 'lavfi', '-i', `sine=frequency=${freq}:duration=${SECONDS}`,
      '-filter:a', 'volume=0.12,afade=t=in:d=0.2,afade=t=out:st=3.6:d=0.4',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-profile:v', 'main', '-crf', '28',
      '-c:a', 'aac', '-b:a', '64k', '-shortest', '-movflags', '+faststart',
      out,
    ],
    { stdio: 'inherit' },
  )
  rmSync(tmp, { recursive: true, force: true })
  if (r.status !== 0) throw new Error('ffmpeg failed for ' + file)
  console.log('video', file)
}

for (const m of memories) if (m[2] === 'video') await makeVideo(m)

function giftCardSvg(name, colors) {
  let snow = ''
  let seed = name.length * 7919
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 70; i++) {
    snow += `<circle cx="${rnd() * 1024}" cy="${rnd() * 1024}" r="${2 + rnd() * 6}" fill="#fff" opacity="${0.25 + rnd() * 0.5}"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7d27a"/><stop offset="1" stop-color="#d4952a"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  ${snow}
  <rect x="48" y="48" width="928" height="928" rx="40" fill="none" stroke="url(#gold)" stroke-width="12"/>
  <rect x="76" y="76" width="872" height="872" rx="28" fill="none" stroke="#f7d27a" stroke-width="3" opacity="0.7"/>
  <g transform="translate(512 300)">
    <rect x="-150" y="-20" width="300" height="220" rx="14" fill="#c91c22"/>
    <rect x="-165" y="-70" width="330" height="70" rx="12" fill="#e02a30"/>
    <rect x="-24" y="-70" width="48" height="270" fill="url(#gold)"/>
    <ellipse cx="-55" cy="-95" rx="55" ry="34" fill="none" stroke="url(#gold)" stroke-width="18" transform="rotate(-20 -55 -95)"/>
    <ellipse cx="55" cy="-95" rx="55" ry="34" fill="none" stroke="url(#gold)" stroke-width="18" transform="rotate(20 55 -95)"/>
  </g>
  <text x="512" y="610" font-family="${FONT}" font-weight="800" font-size="120" fill="#fff" text-anchor="middle">${name}</text>
  <text x="512" y="720" font-family="${FONT}" font-weight="800" font-size="104" fill="url(#gold)" text-anchor="middle">GUTSCHEIN</text>
  <text x="512" y="830" font-family="${FONT}" font-weight="600" font-size="44" fill="#fff" text-anchor="middle">(1024x1024 Platzhalter)</text>
  <text x="512" y="905" font-family="${FONT}" font-size="36" fill="#f7d27a" text-anchor="middle">Frohe Weihnachten 2026</text>
</svg>`
}

await sharp(Buffer.from(giftCardSvg('MAMA', ['#7a1f3d', '#2b0f24']))).png().toFile(join(finalDir, 'mama_gutschein_1024.png'))
await sharp(Buffer.from(giftCardSvg('PAPA', ['#12476b', '#0a1f33']))).png().toFile(join(finalDir, 'papa_gutschein_1024.png'))
console.log('gift cards done')
