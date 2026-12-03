import { useEffect, useRef } from 'react'
import { cn } from '../lib/utils'
import type { LevelSource } from '../services/levels'

const SEGMENTS = 28

/** Segmented input level meter fed by a LevelSource (updates the DOM directly). */
export function LevelMeter({ source, className }: { source: LevelSource | null; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const segs = Array.from(ref.current?.children ?? []) as HTMLElement[]
    const paint = (level: number) => {
      const lit = Math.round(level * SEGMENTS)
      segs.forEach((el, i) => {
        el.dataset.on = i < lit ? (i >= SEGMENTS * 0.85 ? 'hot' : 'on') : 'off'
      })
    }
    paint(0)
    if (!source) return
    const unsub = source.subscribe(paint)
    return () => {
      unsub()
      paint(0)
    }
  }, [source])

  return (
    <div ref={ref} className={cn('flex h-3 items-center gap-[2.5px]', className)} role="meter" aria-label="Input level">
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <span
          key={i}
          data-on="off"
          className="h-full w-[4px] rounded-[1.5px] bg-surface-3 transition-colors duration-75 data-[on=hot]:bg-warning data-[on=on]:bg-fg/75"
        />
      ))}
    </div>
  )
}
