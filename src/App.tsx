import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { loadConfig, type MemoryItem, type Parent } from './config'
import { useGame } from './store'
import { runtime } from './runtime'
import { getIntroFrame, INTRO_STEPS, INTRO_TOTAL_MS, type IntroFrame, type IntroStepId } from './intro'

const Scene = lazy(() => import('./scene/Scene'))

const isIOS = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

async function saveBlob(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type || 'image/png' })
  if (isIOS() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

async function saveImage(url: string, filename: string) {
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    await saveBlob(await res.blob(), filename)
  } catch {
    window.open(url, '_blank')
  }
}

let familyPhotoPromise: Promise<Blob> | null = null

function loadFamilyPhotoBlob() {
  if (!familyPhotoPromise) {
    familyPhotoPromise = fetch('./media/familienfoto.png')
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status))
        return res.blob()
      })
      .catch((error) => {
        familyPhotoPromise = null
        throw error
      })
  }
  return familyPhotoPromise
}

type SaveStatus = 'idle' | 'working' | 'saved'

function useSaveFeedback() {
  const [status, setStatus] = useState<SaveStatus>('idle')
  const busy = useRef(false)
  const timer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  const run = async (task: () => Promise<void>) => {
    if (busy.current) return
    busy.current = true
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    setStatus('working')
    const startedAt = performance.now()
    try {
      await task()
      // Keep the feedback visible even when the cached download finishes immediately.
      const remaining = 420 - (performance.now() - startedAt)
      if (remaining > 0) await new Promise((resolve) => window.setTimeout(resolve, remaining))
      setStatus('saved')
      timer.current = window.setTimeout(() => {
        timer.current = null
        setStatus('idle')
      }, 2200)
    } catch {
      setStatus('idle')
    } finally {
      busy.current = false
    }
  }

  return { status, run }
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
  const { status, run } = useSaveFeedback()
  const working = status === 'working'
  const saved = status === 'saved'

  const takeScreenshot = () => {
    void run(async () => {
      const canvas = document.querySelector<HTMLCanvasElement>('.phone canvas')
      if (!canvas) throw new Error('Kein Canvas gefunden')
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Bild konnte nicht erstellt werden')
      const now = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      const filename = `Weihnachtsdorf_${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}.png`
      await saveBlob(blob, filename)
    })
  }

  return (
    <button
      type="button"
      className={`snapshot glass ${working ? 'busy' : ''} ${saved ? 'saved' : ''} ${phase === 'SEARCHING' ? '' : 'hidden'}`}
      onClick={takeScreenshot}
      aria-label={
        working
          ? 'Bildschirmfoto wird erstellt'
          : saved
            ? 'Bildschirmfoto gespeichert'
            : 'Bildschirmfoto der aktuellen Dorfansicht speichern'
      }
      aria-busy={working}
      aria-live="polite"
      data-status={status}
    >
      {working ? (
        <>
          <span className="snapshot-spinner" aria-hidden="true" />
          Wird gespeichert…
        </>
      ) : saved ? (
        '✓ Gespeichert'
      ) : (
        'Bildschirmfoto'
      )}
    </button>
  )
}

function FamilyPhotoButton() {
  const phase = useGame((s) => s.phase)
  const { status, run } = useSaveFeedback()
  const working = status === 'working'
  const saved = status === 'saved'

  useEffect(() => {
    if (phase === 'SEARCHING') void loadFamilyPhotoBlob().catch(() => undefined)
  }, [phase])

  const downloadFamilyPhoto = () => {
    void run(async () => {
      try {
        await saveBlob(await loadFamilyPhotoBlob(), 'Weihnachtsdorf_Familienfoto.png')
      } catch {
        window.open('./media/familienfoto.png', '_blank')
      }
    })
  }

  return (
    <button
      type="button"
      className={`snapshot family glass ${working ? 'busy' : ''} ${saved ? 'saved' : ''} ${phase === 'SEARCHING' ? '' : 'hidden'}`}
      onClick={downloadFamilyPhoto}
      aria-label={
        working
          ? 'Familienfoto wird geladen'
          : saved
            ? 'Familienfoto gespeichert'
            : 'Vorgefertigtes Familienfoto herunterladen'
      }
      aria-busy={working}
      aria-live="polite"
      data-status={status}
    >
      {working ? (
        <>
          <span className="snapshot-spinner" aria-hidden="true" />
          Wird gespeichert…
        </>
      ) : saved ? (
        '✓ Gespeichert'
      ) : (
        'Familienfoto'
      )}
    </button>
  )
}

const INTRO_LABELS: Record<IntroStepId, string> = {
  turn: 'Drehen: Finger waagerecht über den Bildschirm bewegen.',
  zoom: 'Zoomen: Zwei Finger auseinanderziehen und wieder zusammenführen.',
  pan: 'Kippen: Finger senkrecht über den Bildschirm bewegen.',
}

function ControlIntro() {
  const phase = useGame((s) => s.phase)
  const finishIntro = useGame((s) => s.finishIntro)
  const [frame, setFrame] = useState<IntroFrame | null>(null)

  useEffect(() => {
    if (phase !== 'INTRO') {
      setFrame(null)
      return
    }

    let raf = 0
    const paint = () => {
      const elapsed = performance.now() - runtime.introStartedAt
      setFrame(getIntroFrame(elapsed, runtime.introBase))
      if (elapsed < INTRO_TOTAL_MS) raf = requestAnimationFrame(paint)
    }
    raf = requestAnimationFrame(paint)
    const remaining = Math.max(0, INTRO_TOTAL_MS - (performance.now() - runtime.introStartedAt))
    const timer = window.setTimeout(finishIntro, remaining)
    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [phase, finishIntro])

  if (phase !== 'INTRO' || !frame) return null

  const { stepId, stepIndex } = frame
  const step = INTRO_STEPS[stepIndex]

  return (
    <div
      className={`intro-layer intro-layer-${stepId}`}
      role="status"
      aria-live="polite"
      aria-label={INTRO_LABELS[stepId]}
    >
      <div
        className="intro-card"
        key={stepId}
        style={{ animationDuration: `${step.duration}ms` }}
      >
        <div className="intro-title">{frame.label}</div>
        <div className={`intro-demo intro-demo-${stepId}`} aria-hidden="true">
          {stepId === 'turn' && (
            <span className="gesture-dot" style={{ transform: `translate(${frame.dotX * 34}px, 0px)` }} />
          )}
          {stepId === 'zoom' && (
            <>
              <span className="gesture-dot" style={{ transform: `translateY(${-frame.zoomGap / 2}px)` }} />
              <span className="gesture-dot" style={{ transform: `translateY(${frame.zoomGap / 2}px)` }} />
            </>
          )}
          {stepId === 'pan' && (
            <span className="gesture-dot" style={{ transform: `translateY(${frame.dotY * 24}px)` }} />
          )}
        </div>
        <div className="intro-steps" aria-hidden="true">
          {INTRO_STEPS.map((s, i) => (
            <span key={s.id} className={`intro-step-pip ${i === stepIndex ? 'on' : ''}`} />
          ))}
        </div>
      </div>
    </div>
  )
}

const MAX_IMAGE_ZOOM = 4
type ImageView = { scale: number; x: number; y: number }
const RESET_IMAGE_VIEW: ImageView = { scale: 1, x: 0, y: 0 }

function fitImageView(view: ImageView, image: HTMLImageElement | null, box: HTMLDivElement | null): ImageView {
  const scale = Math.min(MAX_IMAGE_ZOOM, Math.max(1, view.scale))
  if (!image?.naturalWidth || !image.naturalHeight || !box) return { ...RESET_IMAGE_VIEW, scale }
  const rect = box.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return { ...view, scale }
  const fit = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight)
  const maxX = Math.max(0, (image.naturalWidth * fit * scale - rect.width) / 2)
  const maxY = Math.max(0, (image.naturalHeight * fit * scale - rect.height) / 2)
  return {
    scale,
    x: Math.min(maxX, Math.max(-maxX, view.x)),
    y: Math.min(maxY, Math.max(-maxY, view.y)),
  }
}

/** Pinch, wheel and double-tap zoom with drag-to-pan for opened photos. */
function ZoomableImage({ src, alt }: { src: string; alt: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const [view, setView] = useState<ImageView>(RESET_IMAGE_VIEW)
  const viewRef = useRef(view)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const dragRef = useRef<{ x: number; y: number; view: ImageView } | null>(null)
  const pinchRef = useRef<{ distance: number; midX: number; midY: number; view: ImageView } | null>(null)
  const lastTap = useRef<{ time: number; x: number; y: number } | null>(null)
  const gestureMoved = useRef(false)
  const gesturePinched = useRef(false)

  function applyView(next: ImageView) {
    const fitted = fitImageView(next, imgRef.current, boxRef.current)
    viewRef.current = fitted
    setView(fitted)
  }

  function zoomAt(clientX: number, clientY: number, targetScale: number) {
    const box = boxRef.current
    if (!box) return
    const rect = box.getBoundingClientRect()
    const mx = clientX - (rect.left + rect.width / 2)
    const my = clientY - (rect.top + rect.height / 2)
    const current = viewRef.current
    const scale = Math.min(MAX_IMAGE_ZOOM, Math.max(1, targetScale))
    const ratio = scale / current.scale
    applyView({ scale, x: mx - ratio * (mx - current.x), y: my - ratio * (my - current.y) })
  }

  useEffect(() => {
    viewRef.current = RESET_IMAGE_VIEW
    setView(RESET_IMAGE_VIEW)
    pointers.current.clear()
    dragRef.current = null
    pinchRef.current = null
    lastTap.current = null
  }, [src])

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      const target = viewRef.current.scale * Math.exp(-delta * 0.0015)
      zoomAt(e.clientX, e.clientY, target)
    }
    const keepInBounds = () => applyView(viewRef.current)
    box.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('resize', keepInBounds)
    return () => {
      box.removeEventListener('wheel', onWheel)
      window.removeEventListener('resize', keepInBounds)
    }
  }, [])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // A synthetic or already-cancelled pointer can still be handled without capture.
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) {
      dragRef.current = { x: e.clientX, y: e.clientY, view: viewRef.current }
      pinchRef.current = null
      gestureMoved.current = false
      gesturePinched.current = false
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      gestureMoved.current = true
      gesturePinched.current = true
      dragRef.current = null
      pinchRef.current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        view: viewRef.current,
      }
    }
    e.preventDefault()
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = pointers.current.get(e.pointerId)
    if (!pointer) return
    pointer.x = e.clientX
    pointer.y = e.clientY

    if (pointers.current.size >= 2 && pinchRef.current) {
      const box = boxRef.current
      if (!box) return
      const [a, b] = [...pointers.current.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      if (distance < 1) return
      const rect = box.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const midX = (a.x + b.x) / 2
      const midY = (a.y + b.y) / 2
      const start = pinchRef.current
      const scale = Math.min(MAX_IMAGE_ZOOM, Math.max(1, (start.view.scale * distance) / start.distance))
      const ratio = scale / start.view.scale
      applyView({
        scale,
        x: midX - cx - ratio * (start.midX - cx - start.view.x),
        y: midY - cy - ratio * (start.midY - cy - start.view.y),
      })
      e.preventDefault()
      return
    }

    const drag = dragRef.current
    if (!drag) return
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) > 4) gestureMoved.current = true
    applyView({ ...drag.view, x: drag.view.x + dx, y: drag.view.y + dy })
    e.preventDefault()
  }

  const finishPointer = (e: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.delete(e.pointerId)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    if (pointers.current.size === 0) {
      const isTap = !cancelled && !gestureMoved.current && !gesturePinched.current
      if (isTap) {
        const now = performance.now()
        const last = lastTap.current
        if (last && now - last.time < 340 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 32) {
          lastTap.current = null
          zoomAt(e.clientX, e.clientY, viewRef.current.scale > 1.05 ? 1 : 2.5)
        } else {
          lastTap.current = { time: now, x: e.clientX, y: e.clientY }
        }
      } else {
        lastTap.current = null
      }
      dragRef.current = null
      pinchRef.current = null
    } else if (pointers.current.size === 1) {
      pinchRef.current = null
      const [remaining] = [...pointers.current.values()]
      dragRef.current = { x: remaining.x, y: remaining.y, view: viewRef.current }
    }
  }

  return (
    <div
      ref={boxRef}
      className={`zoom-surface ${view.scale > 1 ? 'zoomed' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finishPointer(e)}
      onPointerCancel={(e) => finishPointer(e, true)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        draggable={false}
        onLoad={() => applyView(viewRef.current)}
        style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})` }}
      />
    </div>
  )
}

function Video({ src, play }: { src: string; play: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(false)
  const [needsSoundTap, setNeedsSoundTap] = useState(false)
  const [paused, setPaused] = useState(false)
  const [ended, setEnded] = useState(false)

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
    setEnded(false)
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

  const replay = () => {
    const v = ref.current
    if (!v) return
    v.currentTime = 0
    setEnded(false)
    setPaused(false)
    void v.play().catch(() => {
      v.muted = true
      setMuted(true)
      setNeedsSoundTap(true)
      setPaused(true)
      void v.play().catch(() => undefined)
    })
  }

  return (
    <>
      <video
        ref={ref}
        src={src}
        playsInline
        controls={false}
        preload="auto"
        onPlaying={() => {
          setPaused(false)
          setEnded(false)
        }}
        onEnded={() => {
          setEnded(true)
          setPaused(true)
        }}
      />
      {play && !ended && (
        <button
          className={`video-sound ${needsSoundTap ? 'needs-sound' : ''}`}
          onClick={toggleSound}
          aria-label={muted ? 'Ton einschalten' : 'Ton ausschalten'}
        >
          {paused ? '▶ Mit Ton abspielen' : muted ? '🔇 Ton an' : '🔊 Ton aus'}
        </button>
      )}
      {play && ended && (
        <button className="video-replay" onClick={replay} aria-label="Video noch einmal abspielen">
          <span className="video-replay-icon" aria-hidden="true">▶</span>
          <span>Nochmal abspielen</span>
        </button>
      )}
    </>
  )
}

function Media({ item, play }: { item: MemoryItem; play: boolean }) {
  return item.type === 'video' ? <Video src={item.src} play={play} /> : <ZoomableImage src={item.src} alt="Erinnerung" />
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
              <ZoomableImage src={gift.image} alt="Dein Gutschein" />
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
      <div className="vignette" aria-hidden="true" />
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
