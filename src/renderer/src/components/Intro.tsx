import { AnimatePresence, motion, useAnimationControls } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { greeting } from '../lib/utils'

/**
 * Startup intro, played once per launch:
 *   1. logo    the Spokn bars grow in, the orange stop pops, the wordmark rises
 *   2. greet   a big "Good evening." types in, centered
 *   3. settle  the greeting flies and shrinks into its real spot on the Overview
 *              while the app fades in around it, then hands over seamlessly
 * Click or press any key to skip. Skipped entirely for reduced-motion users.
 */

type Phase = 'logo' | 'greet' | 'settle' | 'done'

interface IntroState {
  /** True until the intro has finished (the real greeting stays hidden until then). */
  playing: boolean
  /** True once the app should fade in around the settling greeting. */
  revealed: boolean
}

const IntroContext = createContext<IntroState>({ playing: false, revealed: true })
export const useIntro = () => useContext(IntroContext)

const BIG_FONT = 76
const EASE = [0.22, 1, 0.36, 1] as const

const BARS = [
  { x: 2.75, y: 8.5, h: 7 },
  { x: 6.75, y: 5, h: 14 },
  { x: 10.75, y: 3, h: 18 },
  { x: 14.75, y: 7, h: 10 }
]

function LogoBurst() {
  return (
    <motion.div
      key="logo"
      className="flex flex-col items-center gap-5"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.92, filter: 'blur(8px)', transition: { duration: 0.35, ease: EASE } }}
    >
      <div className="relative">
        <motion.div
          className="absolute inset-[-40%] rounded-full bg-accent blur-3xl"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 0.28, scale: 1 }}
          transition={{ duration: 0.9, ease: EASE }}
        />
        <svg viewBox="0 0 24 24" className="relative size-24 text-fg" aria-hidden="true">
          {BARS.map((b, i) => (
            <motion.rect
              key={i}
              x={b.x}
              y={b.y}
              width="2.5"
              height={b.h}
              rx="1.25"
              fill="currentColor"
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              initial={{ scaleY: 0, opacity: 0 }}
              animate={{ scaleY: [0, 1.25, 1], opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.08 + i * 0.07, ease: EASE }}
            />
          ))}
          <motion.circle
            cx="20.25"
            cy="12"
            r="1.9"
            className="fill-accent"
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            initial={{ scale: 0 }}
            animate={{ scale: [0, 1.6, 1] }}
            transition={{ duration: 0.45, delay: 0.45, ease: EASE }}
          />
        </svg>
      </div>
      <motion.span
        className="text-[30px] font-bold tracking-[-0.045em] text-fg"
        initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.5, delay: 0.35, ease: EASE }}
      >
        Spokn
      </motion.span>
    </motion.div>
  )
}

function IntroOverlay({ phase, onSkip }: { phase: Phase; onSkip(): void }) {
  const text = greeting()
  const heading = useRef<HTMLHeadingElement>(null)
  const fly = useAnimationControls()

  // Settle: move the big greeting onto the Overview's real greeting.
  useEffect(() => {
    if (phase !== 'settle') return
    const el = heading.current
    const target = document.querySelector<HTMLElement>('[data-greeting-target]')
    if (!el || !target) {
      void fly.start({ opacity: 0, transition: { duration: 0.3 } })
      return
    }
    const from = el.getBoundingClientRect()
    const to = target.getBoundingClientRect()
    // Pin the heading where it is: it's centered, so widening letter-spacing
    // during the flight would otherwise re-center it and shift it sideways.
    Object.assign(el.style, { position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, margin: '0' })
    const targetStyle = getComputedStyle(target)
    const scale = parseFloat(targetStyle.fontSize) / BIG_FONT
    void fly.start({
      x: to.left - from.left,
      y: to.top - from.top,
      scale,
      color: targetStyle.color,
      letterSpacing: targetStyle.letterSpacing === 'normal' ? '0em' : `${parseFloat(targetStyle.letterSpacing) / scale}px`,
      transition: { duration: 0.75, ease: [0.65, 0, 0.25, 1] }
    })
  }, [phase, fly])

  return (
    <motion.div
      className="fixed inset-0 z-[80] cursor-default select-none"
      onClick={onSkip}
      exit={{ opacity: 0, transition: { duration: 0.04 } }}
    >
      {/* Backdrop: same texture as the app, fades away as the app is revealed */}
      <motion.div
        className="absolute inset-0 bg-app"
        animate={{ opacity: phase === 'settle' ? 0 : 1 }}
        transition={{ duration: 0.6, ease: EASE }}
      >
        <div className="backdrop-glow absolute inset-0" />
        <div className="backdrop-dots absolute inset-0" />
        <div className="backdrop-grain absolute inset-0" />
        <motion.div
          className="absolute inset-0 bg-[radial-gradient(45%_45%_at_50%_50%,rgb(255_107_26/0.14),transparent_70%)]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2 }}
        />
      </motion.div>

      <div className="absolute inset-0 grid place-items-center">
        <AnimatePresence mode="wait">
          {phase === 'logo' ? (
            <LogoBurst />
          ) : (
            <motion.h1
              key="greeting"
              ref={heading}
              animate={fly}
              className="origin-top-left leading-none font-bold tracking-[-0.045em] whitespace-nowrap text-fg"
              style={{ fontSize: BIG_FONT }}
            >
              {text.split('').map((ch, i) => (
                <motion.span
                  key={i}
                  className="inline-block"
                  initial={{ opacity: 0, y: '0.35em', filter: 'blur(10px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.5, delay: i * 0.03, ease: EASE }}
                >
                  {ch === ' ' ? ' ' : ch}
                </motion.span>
              ))}
              <motion.span
                className="inline-block text-accent"
                initial={{ opacity: 0, scale: 0, y: '-0.6em' }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 520, damping: 16, delay: text.length * 0.03 + 0.12 }}
              >
                .
              </motion.span>
            </motion.h1>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

/** Wraps the app: provides intro state and renders the overlay on first launch. */
export function IntroProvider({ children }: { children: ReactNode }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [phase, setPhase] = useState<Phase>(reduced ? 'done' : 'logo')
  const [started, setStarted] = useState(!reduced && document.visibilityState === 'visible')
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  const finish = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setPhase('done')
  }, [])

  // If Spokn starts hidden in the tray, play the intro the first time the window is shown.
  useEffect(() => {
    if (started || phase === 'done') return
    const onVisible = () => document.visibilityState === 'visible' && setStarted(true)
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [started, phase])

  useEffect(() => {
    if (!started || phase === 'done') return
    timers.current = [
      setTimeout(() => setPhase('greet'), 1050),
      setTimeout(() => setPhase('settle'), 2350),
      setTimeout(() => setPhase('done'), 3150)
    ]
    return () => timers.current.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started])

  // Any key skips.
  useEffect(() => {
    if (phase === 'done') return
    const onKey = () => finish()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, finish])

  const state: IntroState = {
    playing: phase !== 'done',
    revealed: phase === 'settle' || phase === 'done'
  }

  return (
    <IntroContext.Provider value={state}>
      {children}
      <AnimatePresence>{started && phase !== 'done' && <IntroOverlay phase={phase} onSkip={finish} />}</AnimatePresence>
    </IntroContext.Provider>
  )
}
