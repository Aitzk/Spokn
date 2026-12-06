import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CustomizeHint, Pill, ShortcutKeys, type PillState } from '../components/brand'

const PHRASES = [
  'Hey team, the new build is live. Can everyone test the onboarding flow before Friday?',
  'Remind me to send Maya the updated pricing deck tomorrow morning.',
  'Honestly, this is the fastest I have ever written an email.'
]

type Stage = 'idle' | 'recording' | 'processing' | 'typing' | 'done'

/** A looping, scripted demo of Spokn dictating into a document. */
function DemoWindow({ onKey }: { onKey(pressed: boolean): void }) {
  const [lines, setLines] = useState<Array<{ id: number; text: string }>>([])
  const lineId = useRef(0)
  const [typing, setTyping] = useState('')
  const [stage, setStage] = useState<Stage>('idle')
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    let cancelled = false
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
    const run = async () => {
      let i = 0
      while (!cancelled) {
        const phrase = PHRASES[i % PHRASES.length]
        if (i % PHRASES.length === 0) {
          setLines([])
          await wait(400)
        }
        setStage('idle')
        await wait(900)
        if (cancelled) return
        onKey(true)
        setStage('recording')
        for (let s = 0; s <= 3 && !cancelled; s++) {
          setSeconds(s)
          await wait(700)
        }
        onKey(false)
        setStage('processing')
        await wait(950)
        setStage('typing')
        for (let c = 1; c <= phrase.length && !cancelled; c++) {
          setTyping(phrase.slice(0, c))
          await wait(14)
        }
        setStage('done')
        await wait(1300)
        setLines((l) => [...l, { id: ++lineId.current, text: phrase }])
        setTyping('')
        i++
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [onKey])

  const pill: PillState | null =
    stage === 'recording' ? 'recording' : stage === 'processing' ? 'processing' : stage === 'typing' || stage === 'done' ? 'success' : null

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line-2 bg-ink-2/90 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.03)] backdrop-blur-xl">
      {/* window chrome */}
      <div className="flex h-10 items-center justify-between border-b border-line px-4">
        <div className="flex items-center gap-2 text-[12px] text-faint">
          <span className="size-2.5 rounded-sm bg-white/10" />
          Notes · Untitled
        </div>
        <div className="flex items-center gap-4 text-faint">
          <span className="h-px w-3 bg-current" />
          <span className="size-2.5 border border-current" />
          <span className="text-[13px] leading-none">✕</span>
        </div>
      </div>
      {/* document */}
      <div className="h-[300px] px-8 py-7 text-left sm:h-[280px]">
        <div className="mb-4 text-[22px] font-bold tracking-[-0.03em] text-fg">Monday notes</div>
        <div className="space-y-3 text-[15.5px] leading-relaxed text-muted">
          <AnimatePresence initial={false}>
            {lines.map((l) => (
              <motion.p key={l.id} initial={{ opacity: 0.6 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {l.text}
              </motion.p>
            ))}
          </AnimatePresence>
          <p className="text-fg">
            {typing}
            <span className="ml-px inline-block h-[1.1em] w-[2px] translate-y-[3px] animate-blink bg-orange" />
          </p>
        </div>
      </div>
      {/* pill */}
      <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
        <AnimatePresence>
          {pill && (
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <Pill state={pill} seconds={seconds} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Word({ children, delay, className }: { children: string; delay: number; className?: string }) {
  return (
    <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
      <motion.span
        className={'inline-block ' + (className ?? '')}
        initial={{ y: '110%', rotate: 4 }}
        animate={{ y: 0, rotate: 0 }}
        transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.span>
    </span>
  )
}

export function Hero() {
  const [pressed, setPressed] = useState(false)
  // A different shortcut for each demo loop, to show it's customizable.
  const [shortcut, setShortcut] = useState(0)
  const onKey = useCallback((down: boolean) => {
    setPressed(down)
    if (!down) setTimeout(() => setShortcut((s) => s + 1), 2600)
  }, [])
  const section = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end start'] })
  const rotateX = useSpring(useTransform(scrollYProgress, [0, 0.45], [22, 0]), { stiffness: 120, damping: 24 })
  const scale = useSpring(useTransform(scrollYProgress, [0, 0.45], [0.92, 1]), { stiffness: 120, damping: 24 })

  // Spotlight that follows the cursor.
  const mx = useMotionValue(50)
  const my = useMotionValue(30)
  const spotlight = useMotionTemplate`radial-gradient(600px circle at ${mx}% ${my}%, rgba(255,107,26,0.12), transparent 60%)`

  return (
    <section
      ref={section}
      id="top"
      className="relative overflow-hidden pt-36 pb-24"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        mx.set(((e.clientX - r.left) / r.width) * 100)
        my.set(((e.clientY - r.top) / r.height) * 100)
      }}
    >
      {/* backdrop */}
      <div className="dots pointer-events-none absolute inset-0 [mask-image:radial-gradient(70%_60%_at_50%_30%,black,transparent)]" />
      <div className="pointer-events-none absolute top-[-20%] left-1/2 h-[700px] w-[1100px] -translate-x-1/2 animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(255,107,26,0.28),transparent)] blur-3xl" />
      <motion.div className="pointer-events-none absolute inset-0" style={{ background: spotlight }} />

      <div className="relative mx-auto max-w-6xl px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mx-auto mb-8 inline-flex items-center gap-2 rounded-full border border-line-2 bg-ink-2/80 py-1 pr-3 pl-1 text-[13px] text-muted backdrop-blur"
        >
          <span className="rounded-full bg-orange px-2 py-0.5 text-[11px] font-bold text-ink">NEW</span>
          Ask mode: questions and rewrites by voice
        </motion.div>

        <h1 className="text-[clamp(48px,9vw,112px)] leading-[0.95] font-bold tracking-[-0.055em]">
          <span className="block">
            <Word delay={0.1} className="text-gradient">Speak</Word>{' '}
            <Word delay={0.2} className="text-gradient">naturally.</Word>
          </span>
          <span className="block">
            <Word delay={0.35} className="text-orange-gradient animate-shimmer [animation-duration:6s]">Write</Word>{' '}
            <Word delay={0.45} className="text-orange-gradient animate-shimmer [animation-duration:6s]">effortlessly.</Word>
          </span>
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.8, delay: 0.7 }}
          className="mx-auto mt-8 max-w-xl text-[18px] leading-relaxed text-muted"
        >
          Hold a key, say what you mean, let go. Spokn turns your voice into clean, punctuated text, right where your
          cursor is, in any Windows app. Hold the other key to ask a question or rewrite what you selected.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.85 }}
          className="mt-10 flex flex-wrap items-center justify-center gap-3"
        >
          <a
            href="#download"
            className="group relative inline-flex h-12 items-center gap-2.5 overflow-hidden rounded-full bg-orange px-6 text-[15px] font-semibold text-ink shadow-[0_10px_40px_-8px_rgba(255,107,26,0.7)] transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            <WindowsIcon />
            Download for Windows
          </a>
          <a
            href="#how"
            className="inline-flex h-12 items-center gap-2 rounded-full border border-line-2 bg-ink-2/60 px-6 text-[15px] font-semibold text-fg backdrop-blur transition-colors hover:border-white/30"
          >
            See how it works
          </a>
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.1 }}
          className="mt-4 text-[13px] text-faint"
        >
          Free · Windows 10 &amp; 11 · Bring your own Groq key
        </motion.p>

        {/* Live demo */}
        <div className="mt-20 [perspective:1600px]">
          <motion.div
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, delay: 0.9, ease: [0.22, 1, 0.36, 1] }}
            style={{ rotateX, scale }}
            className="relative mx-auto max-w-3xl origin-top"
          >
            <div className="absolute -inset-x-20 -top-10 bottom-0 -z-10 bg-[radial-gradient(closest-side,rgba(255,107,26,0.25),transparent)] blur-2xl" />
            <DemoWindow onKey={onKey} />
            <div className="mt-6 flex min-h-9 items-center justify-center gap-3 text-[15px] font-semibold text-muted">
              <span>Hold</span>
              <ShortcutKeys index={shortcut} pressed={pressed} />
              <span>{pressed ? 'and speak…' : 'to talk'}</span>
            </div>
            <div className="mt-3 flex justify-center">
              <CustomizeHint />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

export function WindowsIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M3 5.5l7.5-1v7H3zM11.5 4.4L21 3v8.5h-9.5zM3 12.5h7.5v7L3 18.5zM11.5 12.5H21V21l-9.5-1.4z" />
    </svg>
  )
}
