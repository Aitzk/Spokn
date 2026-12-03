import { useEffect, useRef } from 'react'
import { cn } from '../lib/utils'
import type { LevelSource } from '../services/levels'

interface WaveformProps {
  /** Amplitude stream (0..1). When null the waveform rests in its idle shape. */
  source: LevelSource | null
  bars?: number
  /** Height of the tallest bar in px. */
  height?: number
  barWidth?: number
  gap?: number
  className?: string
  barClassName?: string
  /** When idle, rest in a static decorative wave shape instead of a flat line. */
  restShape?: boolean
}

/**
 * Scrolling bar waveform driven by a LevelSource. Bars are updated directly on
 * the DOM inside requestAnimationFrame, so a 60 fps stream never re-renders React.
 * New samples enter in the middle and spread outward for a symmetric look.
 */
export function Waveform({
  source,
  bars = 32,
  height = 40,
  barWidth = 3,
  gap = 3,
  className,
  barClassName,
  restShape = false
}: WaveformProps) {
  const container = useRef<HTMLDivElement>(null)
  const values = useRef<number[]>(Array(bars).fill(0))

  useEffect(() => {
    values.current = Array(bars).fill(0)
    const els = Array.from(container.current?.children ?? []) as HTMLElement[]
    let latest = 0
    let lastPush = 0
    let raf = 0
    const half = Math.ceil(bars / 2)
    const unsub = source?.subscribe((level) => {
      latest = level
    })

    const draw = (now: number) => {
      // Push a new sample ~every 45ms; outer bars carry older samples.
      if (now - lastPush > 45) {
        lastPush = now
        const v = values.current
        for (let i = 0; i < half - 1; i++) {
          v[i] = v[i + 1]
          v[bars - 1 - i] = v[bars - 2 - i]
        }
        const jitter = 0.75 + Math.random() * 0.25
        v[half - 1] = latest * jitter
        v[bars - half] = latest * (0.75 + Math.random() * 0.25)
      }
      els.forEach((el, i) => {
        // Edge taper keeps the shape soft at the ends.
        const t = Math.abs(i - (bars - 1) / 2) / ((bars - 1) / 2)
        const taper = 1 - t * t * 0.55
        // Static resting silhouette: a soft wave, purely decorative (no data).
        const rest = restShape
          ? 0.1 + 0.32 * Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.11)) * taper
          : 0.08
        const h = Math.max(rest, values.current[i] * taper)
        el.style.transform = `scaleY(${h})`
      })
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      unsub?.()
    }
  }, [source, bars, restShape])

  return (
    <div
      ref={container}
      className={cn('flex items-center justify-center', className)}
      style={{ height, gap }}
      aria-hidden="true"
    >
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          className={cn('block rounded-full bg-muted transition-transform duration-75 ease-out', barClassName)}
          style={{ width: barWidth, height, transform: 'scaleY(0.08)' }}
        />
      ))}
    </div>
  )
}
