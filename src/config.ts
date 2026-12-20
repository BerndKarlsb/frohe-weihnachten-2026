export type Parent = 'mama' | 'papa'

export interface MemoryItem {
  type: 'image' | 'video'
  src: string
  caption?: string
}

export interface FinalGift {
  image: string
  downloadFilename: string
  title: string
}

export interface GameConfig {
  finalGifts: Record<Parent, FinalGift>
  memories: MemoryItem[]
}

/** Number of predefined hiding spots (max 16 memories + 1 final gift). */
export const MAX_BOXES = 17

export const FALLBACK_CONFIG: GameConfig = {
  finalGifts: {
    mama: {
      image: './media/final/mama.jpeg',
      downloadFilename: 'Weihnachtsgeschenk_Mama.jpg',
      title: 'Frohe Weihnachten, Mama! 🎄',
    },
    papa: {
      image: './media/final/papa.jpeg',
      downloadFilename: 'Weihnachtsgeschenk_Papa.jpg',
      title: 'Frohe Weihnachten, Papa! 🎄',
    },
  },
  memories: [],
}

export async function loadConfig(): Promise<GameConfig> {
  try {
    const res = await fetch('./media/config.json', { cache: 'no-cache' })
    if (!res.ok) throw new Error(String(res.status))
    const raw = (await res.json()) as Partial<GameConfig>
    const memories = (Array.isArray(raw.memories) ? raw.memories : [])
      .filter((m): m is MemoryItem => !!m && typeof m.src === 'string')
      .map((m) => ({
        type: m.type === 'video' ? 'video' : 'image',
        src: m.src,
        caption: m.caption,
      }) as MemoryItem)
      .slice(0, MAX_BOXES - 1)
    return {
      finalGifts: {
        mama: { ...FALLBACK_CONFIG.finalGifts.mama, ...raw.finalGifts?.mama },
        papa: { ...FALLBACK_CONFIG.finalGifts.papa, ...raw.finalGifts?.papa },
      },
      memories,
    }
  } catch (e) {
    console.warn('config.json konnte nicht geladen werden', e)
    return FALLBACK_CONFIG
  }
}
