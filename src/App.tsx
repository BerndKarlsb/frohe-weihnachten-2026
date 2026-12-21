import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { loadConfig, type MemoryItem, type Parent } from './config'
import { useGame } from './store'

const Scene = lazy(() => import('./scene/Scene'))

const isIOS = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

async function saveImage(url: string, filename: string) {
  try {
    const blob = await (await fetch(url)).blob()
    const file = new File([blob], filename, { type: blob.type || 'image/png' })
    if (isIOS() && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  } catch {
    window.open(url, '_blank')
  }
}

function Landing() {
  const phase = useGame((s) => s.phase)
  const start = useGame((s) => s.start)
  const config = useGame((s) => s.config)

  const choose = (p: Parent) => {
    if (config) {
      const img = new Image()
      img.src = config.finalGifts[p].image
    }
    start(p)
  }

  return (
    <div className={`card glass ${phase === 'LANDING' ? '' : 'hidden'}`}>
      <h1>
        Frohe Weihnachten,
        <br />
        Mama und Papa <span className="heart">❤️</span>
      </h1>
      <p className="greeting-sub">und viel Glück dabei, das richtige Geschenk zu finden ;)</p>
      <div className="row">
        <button className="btn" onClick={() => choose('mama')}>
          Für Mama
        </button>
        <button className="btn" onClick={() => choose('papa')}>
          Für Papa
        </button>
      </div>
    </div>
  )
}

function ScreenshotButton() {
  const phase = useGame((s) => s.phase)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => setSaved(false), 1800)
    return () => window.clearTimeout(timer)
  }, [saved])

  const takeScreenshot = () => {
    const canvas = document.querySelector<HTMLCanvasElement>('.phone canvas')
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) return
      const now = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      const filename = `Weihnachtsdorf_${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}.png`
      const url = URL.createObjectURL(blob)
      void saveImage(url, filename).finally(() => window.setTimeout(() => URL.revokeObjectURL(url), 10000))
      setSaved(true)
    }, 'image/png')
  }

  return (
    <button
      type="button"
      className={`snapshot glass ${phase === 'SEARCHING' ? '' : 'hidden'}`}
      onClick={takeScreenshot}
      aria-label="Bildschirmfoto der aktuellen Dorfansicht speichern"
      aria-live="polite"
    >
      {saved ? '✓ Gespeichert' : 'Bildschirmfoto'}
    </button>
  )
}

function FamilyPhotoButton() {
  const phase = useGame((s) => s.phase)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => setSaved(false), 1800)
    return () => window.clearTimeout(timer)
  }, [saved])

  const downloadFamilyPhoto = () => {
    void saveImage('./media/familienfoto.png', 'Weihnachtsdorf_Familienfoto.png').then(() => setSaved(true))
  }

  return (
    <button
      type="button"
      className={`snapshot family glass ${phase === 'SEARCHING' ? '' : 'hidden'}`}
      onClick={downloadFamilyPhoto}
      aria-label="Vorgefertigtes Familienfoto herunterladen"
      aria-live="polite"
    >
      {saved ? '✓ Gespeichert' : 'Familienfoto'}
    </button>
  )
}

const INTRO_MS = 3200

function ControlIntro() {
  const phase = useGame((s) => s.phase)
  const finishIntro = useGame((s) => s.finishIntro)

  useEffect(() => {
    if (phase !== 'INTRO') return
    const timer = window.setTimeout(finishIntro, INTRO_MS)
    return () => window.clearTimeout(timer)
  }, [phase, finishIntro])

  if (phase !== 'INTRO') return null

  return (
    <div
      className="intro-layer"
      role="status"
      aria-live="polite"
      aria-label="Steuerung: Dorf drehen, mit zwei Fingern zoomen, Kippen für eine andere Perspektive."
    >
      <div className="intro-card">
        <div className="intro-title">Dorf erkunden</div>
        <div className="intro-gestures" aria-hidden="true">
          <div className="intro-gesture">
            <div className="gesture-icon">
              <svg viewBox="0 0 80 48">
                <path d="M8 24 H72" />
                <path className="accent" d="M17 15 L8 24 L17 33 M63 15 L72 24 L63 33" />
              </svg>
              <span className="gesture-finger turn-finger" />
            </div>
            <span className="gesture-label">Drehen</span>
          </div>
          <div className="intro-gesture">
            <div className="gesture-icon">
              <svg viewBox="0 0 80 48">
                <g className="zoom-lens">
                  <circle cx="32" cy="21" r="13" />
                  <path className="accent" d="M25 21 H39 M32 14 V28" />
                </g>
                <path d="M42 31 L53 42" />
              </svg>
            </div>
            <span className="gesture-label">Zoomen</span>
          </div>
          <div className="intro-gesture">
            <div className="gesture-icon">
              <svg viewBox="0 0 80 48">
                <path d="M40 7 V41" />
                <path className="accent" d="M31 16 L40 7 L49 16 M31 32 L40 41 L49 32" />
              </svg>
              <span className="gesture-finger tilt-finger" />
            </div>
            <span className="gesture-label">Kippen</span>
          </div>
        </div>
        <div className="intro-progress" aria-hidden="true" />
      </div>
    </div>
  )
}

function Video({ src, play }: { src: string; play: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(false)
  const [needsSoundTap, setNeedsSoundTap] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (!play) {
      v.pause()
      return
    }
    let cancelled = false
    v.currentTime = 0
    v.muted = false
    v.volume = 1
    setMuted(false)
    setNeedsSoundTap(false)
    setPaused(false)
    const start = async () => {
      try {
        await v.play()
      } catch {
        if (cancelled) return
        // Some mobile browsers block autoplay with sound. Keep the clip playing silently
        // and make the pulsing "Ton an" button the one-tap way to enable its sound.
        v.muted = true
        setMuted(true)
        setNeedsSoundTap(true)
        try {
          await v.play()
          if (!cancelled) setPaused(false)
        } catch {
          if (!cancelled) setPaused(true)
        }
      }
    }
    void start()
    return () => {
      cancelled = true
      v.pause()
    }
  }, [play, src])

  const toggleSound = () => {
    const v = ref.current
    if (!v) return
    if (v.muted || v.paused) {
      v.muted = false
      v.volume = 1
      setMuted(false)
      setNeedsSoundTap(false)
      setPaused(false)
      void v.play().catch(() => {
        v.muted = true
        setMuted(true)
        setNeedsSoundTap(true)
        setPaused(true)
      })
    } else {
      v.muted = true
      setMuted(true)
      setNeedsSoundTap(false)
    }
  }

  return (
    <>
      <video ref={ref} src={src} playsInline loop controls={false} preload="auto" />
      {play && (
        <button
          className={`video-sound ${needsSoundTap ? 'needs-sound' : ''}`}
          onClick={toggleSound}
          aria-label={muted ? 'Ton einschalten' : 'Ton ausschalten'}
        >
          {paused ? '▶ Mit Ton abspielen' : muted ? '🔇 Ton an' : '🔊 Ton aus'}
        </button>
      )}
    </>
  )
}

function Media({ item, play }: { item: MemoryItem; play: boolean }) {
  return item.type === 'video' ? <Video src={item.src} play={play} /> : <img src={item.src} alt="Erinnerung" draggable={false} />
}

function DecoyOverlay() {
  const phase = useGame((s) => s.phase)
  const active = useGame((s) => s.active)
  const config = useGame((s) => s.config)
  const revealed = useGame((s) => s.revealed)
  const closing = useGame((s) => s.closing)
  const beginClose = useGame((s) => s.beginClose)

  const on = phase === 'OPENING_DECOY' && !!active && !!config
  const item = on ? config!.memories[active!.memoryIndex] : undefined
  const show = on && revealed && !closing

  return (
    <>
      <div className={`layer media-layer ${show ? 'show' : ''}`}>
        <div className="stagearea">
          {item && (
            <div key={active!.memoryIndex} className={`frame ${show ? 'show' : ''}`}>
              <Media item={item} play={show} />
            </div>
          )}
        </div>
      </div>
      <div className={`card glass cardfade compact gift-actions ${show ? '' : 'hidden'}`}>
        <p>
          Ups, falsches Geschenk aufgemacht.
          <br />
          Aber dafür eine schöne Erinnerung von diesem Jahr gefunden.
        </p>
        {item?.caption ? <p className="caption">{item.caption}</p> : null}
        <button className="btn" onClick={beginClose}>
          Weiter suchen
        </button>
      </div>
    </>
  )
}

function FinalOverlay() {
  const phase = useGame((s) => s.phase)
  const parent = useGame((s) => s.parent)
  const config = useGame((s) => s.config)
  const revealed = useGame((s) => s.revealed)
  const reset = useGame((s) => s.reset)
  const last = useRef<Parent>('mama')
  if (parent) last.current = parent
  const gift = config?.finalGifts[last.current]
  const show = phase === 'OPENING_FINAL' && revealed

  return (
    <>
      <div className={`layer media-layer ${show ? 'show' : ''}`}>
        <div className="stagearea">
          {gift && phase === 'OPENING_FINAL' && (
            <div className={`frame square ${show ? 'show' : ''}`}>
              <img src={gift.image} alt="Dein Gutschein" draggable={false} />
            </div>
          )}
        </div>
      </div>
      <div className={`card glass cardfade compact gift-actions ${show ? '' : 'hidden'}`}>
        <p className="title">{gift?.title}</p>
        <p>Du hast dein echtes Geschenk gefunden!</p>
        <div className="row">
          <button className="btn" onClick={() => gift && saveImage(gift.image, gift.downloadFilename)}>
            Gutschein speichern
          </button>
          <button className="btn outline" onClick={reset}>
            Nochmal von vorne
          </button>
        </div>
      </div>
    </>
  )
}

export default function App() {
  const config = useGame((s) => s.config)
  const phase = useGame((s) => s.phase)
  const swipe = useGame((s) => s.swipeHint)
  const setConfig = useGame((s) => s.setConfig)

  useEffect(() => {
    void loadConfig().then(setConfig)
  }, [setConfig])

  return (
    <div className="phone">
      {config && (
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      )}
      <div className={`swipe glass ${swipe ? 'on' : ''}`}>↔ Dorf drehen</div>
      <ScreenshotButton />
      <FamilyPhotoButton />
      <Landing />
      <ControlIntro />
      <DecoyOverlay />
      <FinalOverlay />
      <div className={`loader ${config ? 'done' : ''}`}>Weihnachtsdorf wird aufgebaut…</div>
    </div>
  )
}
