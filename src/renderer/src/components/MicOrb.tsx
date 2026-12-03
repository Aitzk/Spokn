import { Mic, Square } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { cn } from '../lib/utils'
import type { LevelSource } from '../services/levels'

interface MicOrbProps {
  active: boolean
  disabled?: boolean
  source: LevelSource | null
  onClick(): void
}

/**
 * The signature orange mic button. While recording, rings ripple outward and
 * a glow swells with the live input level.
 */
export function MicOrb({ active, disabled, source, onClick }: MicOrbProps) {
  const glow = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!source) return
    let current = 0
    const unsub = source.subscribe((level) => {
      current = current * 0.6 + level * 0.4
      if (glow.current) {
        glow.current.style.transform = `scale(${1 + current * 0.45})`
        glow.current.style.opacity = String(0.35 + current * 0.65)
      }
    })
    return () => {
      unsub()
      if (glow.current) {
        glow.current.style.transform = 'scale(1)'
        glow.current.style.opacity = ''
      }
    }
  }, [source])

  return (
    <div className="relative grid size-[80px] shrink-0 place-items-center">
      {active && (
        <>
          <span className="absolute inset-[10px] animate-ripple rounded-full border-2 border-accent/60" />
          <span className="absolute inset-[10px] animate-ripple rounded-full border-2 border-accent/60 [animation-delay:0.9s]" />
        </>
      )}
      <span
        ref={glow}
        className={cn(
          'absolute inset-[10px] rounded-full bg-accent blur-xl transition-[transform,opacity] duration-100 ease-out',
          active ? 'opacity-40' : 'opacity-20'
        )}
      />
      <button
        onClick={onClick}
        disabled={disabled}
        aria-label={active ? 'Stop recording' : 'Start recording'}
        aria-pressed={active}
        className={cn(
          'relative grid size-[56px] place-items-center rounded-full bg-gradient-to-b from-accent-2 to-accent text-on-accent shadow-[0_1px_0_rgb(255_255_255/0.35)_inset,0_8px_24px_-8px_rgb(255_107_26/0.7)] transition-transform duration-200 hover:scale-[1.04] active:scale-[0.96] disabled:opacity-40'
        )}
      >
        {active ? (
          <Square className="size-[15px] fill-current" strokeWidth={0} />
        ) : (
          <Mic className="size-[22px]" strokeWidth={2.2} />
        )}
      </button>
    </div>
  )
}
