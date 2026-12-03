/**
 * A tiny pub/sub for audio amplitude (0..1). Waveforms subscribe to a
 * LevelSource and animate without causing React re-renders. Sources can be a
 * live microphone, the IPC stream in the overlay, or an explicit preview.
 */
export interface LevelSource {
  subscribe(cb: (level: number) => void): () => void
}

export interface LevelEmitter extends LevelSource {
  emit(level: number): void
}

export function createLevelEmitter(): LevelEmitter {
  const listeners = new Set<(level: number) => void>()
  return {
    emit: (level) => listeners.forEach((cb) => cb(level)),
    subscribe(cb) {
      listeners.add(cb)
      return () => listeners.delete(cb)
    }
  }
}

/**
 * Synthetic levels for design previews ONLY. Anything using this must be
 * labelled as a preview in the UI.
 */
export function createPreviewLevelSource(): LevelSource {
  return {
    subscribe(cb) {
      let t = 0
      const id = setInterval(() => {
        t += 0.09
        const speech = Math.max(0, Math.sin(t * 1.7) * 0.5 + Math.sin(t * 4.3) * 0.3 + 0.25)
        cb(Math.min(1, speech * (0.6 + Math.random() * 0.4)))
      }, 1000 / 30)
      return () => clearInterval(id)
    }
  }
}
