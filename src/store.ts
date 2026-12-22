import { create } from 'zustand'
import type { GameConfig, Parent } from './config'
import { runtime } from './runtime'

export type Phase = 'LOADING' | 'LANDING' | 'INTRO' | 'SEARCHING' | 'OPENING_DECOY' | 'OPENING_FINAL'

export interface ActiveGift {
  spot: number
  final: boolean
  memoryIndex: number
}

interface GameState {
  config: GameConfig | null
  phase: Phase
  parent: Parent | null
  opened: number[]
  active: ActiveGift | null
  revealed: boolean
  closing: boolean
  swipeHint: boolean
  resetNonce: number

  setConfig: (c: GameConfig) => void
  start: (p: Parent) => void
  finishIntro: () => void
  openBox: (spot: number) => void
  setRevealed: () => void
  beginClose: () => void
  finishClose: () => void
  reset: () => void
  setSwipeHint: (v: boolean) => void
}

export const useGame = create<GameState>((set, get) => ({
  config: null,
  phase: 'LOADING',
  parent: null,
  opened: [],
  active: null,
  revealed: false,
  closing: false,
  swipeHint: false,
  resetNonce: 0,

  setConfig: (config) => set({ config, phase: 'LANDING' }),

  start: (parent) => {
    if (get().phase !== 'LANDING') return
    runtime.introStartedAt = performance.now()
    runtime.introBase = { rotation: runtime.rotation, zoom: runtime.zoom, polar: runtime.polar }
    set({ parent, phase: 'INTRO', opened: [], active: null, revealed: false, closing: false })
  },

  finishIntro: () =>
    set((s) => {
      if (s.phase !== 'INTRO') return {}
      runtime.rotation = runtime.introBase.rotation
      runtime.zoom = runtime.introBase.zoom
      runtime.polar = runtime.introBase.polar
      runtime.velocity = 0
      return { phase: 'SEARCHING' }
    }),

  openBox: (spot) => {
    const s = get()
    if (s.phase !== 'SEARCHING' || !s.config || s.opened.includes(spot)) return
    const n = s.opened.length
    const final = n >= s.config.memories.length
    runtime.viewBeforeOpening = { zoom: runtime.zoom, polar: runtime.polar, rotation: runtime.rotation }
    runtime.zoom = 1
    runtime.openingCameraReady = false
    set({
      phase: final ? 'OPENING_FINAL' : 'OPENING_DECOY',
      active: { spot, final, memoryIndex: n },
      revealed: false,
      closing: false,
      swipeHint: false,
    })
  },

  setRevealed: () => set({ revealed: true }),

  beginClose: () => {
    const s = get()
    if (s.phase === 'OPENING_DECOY' && s.revealed) set({ closing: true })
  },

  finishClose: () => {
    const s = get()
    if (!s.active) return
    const saved = runtime.viewBeforeOpening
    if (saved) {
      runtime.zoom = saved.zoom
      runtime.polar = saved.polar
      runtime.rotation = saved.rotation
      runtime.velocity = 0
    }
    runtime.viewBeforeOpening = null
    runtime.openingCameraReady = true
    set({
      opened: [...s.opened, s.active.spot],
      active: null,
      revealed: false,
      closing: false,
      phase: 'SEARCHING',
    })
  },

  reset: () => {
    runtime.viewBeforeOpening = null
    runtime.openingCameraReady = true
    runtime.velocity = 0
    set((s) => ({
      phase: 'LANDING',
      parent: null,
      opened: [],
      active: null,
      revealed: false,
      closing: false,
      swipeHint: false,
      resetNonce: s.resetNonce + 1,
    }))
  },

  setSwipeHint: (swipeHint) => set({ swipeHint }),
}))
