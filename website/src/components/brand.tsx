import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'

export const cn = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ')

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('text-fg', className)} aria-hidden="true">
      <rect x="2.75" y="8.5" width="2.5" height="7" rx="1.25" fill="currentColor" />
      <rect x="6.75" y="5" width="2.5" height="14" rx="1.25" fill="currentColor" />
      <rect x="10.75" y="3" width="2.5" height="18" rx="1.25" fill="currentColor" />
      <rect x="14.75" y="7" width="2.5" height="10" rx="1.25" fill="currentColor" />
      <circle cx="20.25" cy="12" r="1.9" fill="#ff6b1a" />
    </svg>
  )
}

export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark className={size === 'lg' ? 'size-7' : 'size-5'} />
      <span className={cn('font-bold tracking-[-0.045em]', size === 'lg' ? 'text-[24px]' : 'text-[18px]')}>Spokn</span>
    </span>
  )
}

export function Keycap({ children, pressed, className }: { children: ReactNode; pressed?: boolean; className?: string }) {
  return (
    <motion.kbd
      animate={pressed ? { y: 2, boxShadow: 'inset 0 -1px 0 rgba(255,107,26,0.5), 0 0 24px -4px rgba(255,107,26,0.7)' } : { y: 0, boxShadow: 'inset 0 -3px 0 rgba(255,107,26,0.35), 0 0 0 0 rgba(255,107,26,0)' }}
      transition={{ type: 'spring', stiffness: 600, damping: 30 }}
      className={cn(
        'inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 font-sans text-[14px] font-semibold',
        pressed ? 'border-orange bg-orange text-ink' : 'border-orange/50 bg-orange/10 text-orange',
        className
      )}
    >
      {children}
    </motion.kbd>
  )
}

/** Example shortcuts, to show that the hotkey is fully customizable. */
export const SHORTCUTS: string[][] = [
  ['Right Ctrl'],
  ['Ctrl', 'Win'],
  ['F8'],
  ['Alt', 'Space'],
  ['Ctrl', 'Shift', 'Space']
]

/**
 * A key combo whose keys flip like a split-flap display whenever `index`
 * changes, so visitors see the shortcut is theirs to pick.
 */
export function ShortcutKeys({ index, pressed, size = 'md' }: { index: number; pressed?: boolean; size?: 'md' | 'lg' }) {
  const combo = SHORTCUTS[index % SHORTCUTS.length]
  return (
    <span className="inline-flex items-center gap-1.5 [perspective:600px]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={index % SHORTCUTS.length}
          className="inline-flex items-center gap-1.5"
          exit={{ opacity: 0, rotateX: 90, transition: { duration: 0.18 } }}
        >
          {combo.map((k, i) => (
            <motion.span
              key={k}
              initial={{ rotateX: -90, opacity: 0, y: -8 }}
              animate={{ rotateX: 0, opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center gap-1.5"
            >
              {i > 0 && <span className="text-faint">+</span>}
              <Keycap pressed={pressed} className={size === 'lg' ? 'h-14 px-6 text-[18px]' : undefined}>
                {k}
              </Keycap>
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** "Use any key or combo" hint with a pencil icon. */
export function CustomizeHint({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-dashed border-orange/40 bg-orange/5 px-3 py-1 text-[12.5px] font-medium text-orange',
        className
      )}
    >
      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
      </svg>
      Use any key or combo, change it anytime
    </span>
  )
}

/** Decorative animated waveform (CSS keyframes, no audio). */
export function Bars({
  count = 24,
  height = 24,
  width = 3,
  gap = 3,
  active = true,
  className,
  barClassName
}: {
  count?: number
  height?: number
  width?: number
  gap?: number
  active?: boolean
  className?: string
  barClassName?: string
}) {
  return (
    <div className={cn('flex items-center', className)} style={{ height, gap }} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const t = Math.abs(i - (count - 1) / 2) / ((count - 1) / 2)
        const peak = 1 - t * t * 0.6
        return (
          <span
            key={i}
            className={cn('block rounded-full', active && 'animate-bar', barClassName ?? 'bg-gradient-to-t from-orange to-orange-2')}
            style={{
              width,
              height: height * peak,
              animationDelay: `${((i * 137) % 1000) / 1000}s`,
              animationDuration: `${0.7 + ((i * 53) % 60) / 100}s`,
              transform: active ? undefined : 'scaleY(0.2)'
            }}
          />
        )
      })}
    </div>
  )
}

export type PillState = 'recording' | 'processing' | 'success'

/** The orange four-point sparkle used for Ask mode. */
export function Sparkle({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M10 2.5l1.9 5.6 5.6 1.9-5.6 1.9L10 17.5l-1.9-5.6L2.5 10l5.6-1.9z" fill="#ff8a3d" />
      <path d="M18.5 13.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" fill="#ff8a3d" />
    </svg>
  )
}

function PulsingSparkle({ className }: { className?: string }) {
  return (
    <motion.span
      className="grid shrink-0 place-items-center"
      animate={{ scale: [1, 1.15, 1], rotate: [0, 12, 0] }}
      transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
    >
      <Sparkle className={className} />
    </motion.span>
  )
}

/** The Spokn floating pill, recreated for the site (same look as the app). */
export function Pill({
  state,
  seconds,
  mode = 'dictate',
  message
}: {
  state: PillState
  seconds: number
  mode?: 'dictate' | 'ask'
  message?: string
}) {
  const ask = mode === 'ask'
  return (
    <motion.div
      initial={false}
      animate={{ width: state === 'recording' ? 256 : 210 }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      className="relative flex h-[50px] items-center overflow-hidden rounded-full border border-white/[0.12] bg-ink px-4"
      style={{ boxShadow: '0 8px 24px -10px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.06)' }}
    >
      {state === 'recording' && (
        <motion.div key="rec" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex w-full items-center gap-3">
          {ask ? (
            <PulsingSparkle className="size-[18px]" />
          ) : (
            <span className="relative grid size-5 place-items-center">
              <span className="absolute inset-0 animate-ripple rounded-full bg-orange" />
              <span className="relative size-2.5 rounded-full bg-orange" />
            </span>
          )}
          <Bars count={24} height={22} width={3} gap={2.5} className="flex-1" />
          <span className="w-9 text-right text-[12.5px] font-semibold text-white tabular-nums">
            0:{String(seconds).padStart(2, '0')}
          </span>
        </motion.div>
      )}
      {state === 'processing' && (
        <motion.div key="proc" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex w-full items-center justify-center gap-3">
          {ask ? (
            <PulsingSparkle className="size-4" />
          ) : (
            <span className="flex h-4 items-end gap-[3px]">
              {[0, 0.15, 0.3].map((d) => (
                <motion.span
                  key={d}
                  className="w-[3px] rounded-full bg-gradient-to-t from-orange to-orange-2"
                  animate={{ height: ['30%', '100%', '30%'] }}
                  transition={{ duration: 0.7, repeat: Infinity, delay: d }}
                />
              ))}
            </span>
          )}
          <span className="animate-shimmer bg-[linear-gradient(90deg,#fff_30%,#ffa24d_50%,#fff_70%)] bg-[length:200%_100%] bg-clip-text text-[13.5px] font-semibold text-transparent">
            {ask ? 'Thinking' : 'Transcribing'}
          </span>
        </motion.div>
      )}
      {state === 'success' && (
        <motion.div key="ok" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex w-full items-center justify-center gap-2.5">
          <motion.span
            initial={{ scale: 0, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 18 }}
            className="grid size-6 place-items-center rounded-full bg-orange"
          >
            <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="#0a0a0a" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </motion.span>
          <span className="text-[13.5px] font-semibold text-white">{message ?? 'Text inserted'}</span>
        </motion.div>
      )}
    </motion.div>
  )
}

/** Fades and lifts its children in when scrolled into view. */
export function Reveal({ children, delay = 0, className, y = 28 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-line-2 bg-ink-2/80 px-3 py-1 text-[12px] font-semibold tracking-[0.12em] text-muted uppercase">
      <span className="size-1.5 rounded-full bg-orange" />
      {children}
    </div>
  )
}
