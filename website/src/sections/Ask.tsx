import { AnimatePresence, motion, useInView } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn, Eyebrow, Keycap, Pill, Reveal, Sparkle, type PillState } from '../components/brand'

/**
 * Ask mode: a second shortcut. Ask a question and the answer is typed for you,
 * or select text and say how to change it. A scripted demo cycles through the
 * three things it does.
 */

type ScenarioId = 'answer' | 'edit' | 'card'

const SCENARIOS: Array<{ id: ScenarioId; title: string; text: string; said: string }> = [
  {
    id: 'answer',
    title: 'Ask a question',
    text: 'The answer is typed right where your cursor is. Follow-ups like “and in feet?” just work.',
    said: 'How tall is the Burj Khalifa?'
  },
  {
    id: 'edit',
    title: 'Rewrite selected text',
    text: 'Select any text, say what to change, and Spokn replaces it with the new version.',
    said: 'Make this more formal'
  },
  {
    id: 'card',
    title: 'Not in a text box?',
    text: 'The answer pops up in a card and is copied, ready to paste anywhere.',
    said: 'What’s 15 percent of 240?'
  }
]

const ANSWER = '828 meters'
const BEFORE = 'hey can u send me the files by tmrw thx'
const AFTER = 'Hello, could you please send me the files by tomorrow? Thank you.'

type Stage = 'idle' | 'recording' | 'processing' | 'result'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function useAskDemo(active: boolean, pick: number | null) {
  const [index, setIndex] = useState(0)
  const [stage, setStage] = useState<Stage>('idle')
  const [seconds, setSeconds] = useState(0)
  const [typed, setTyped] = useState('')

  useEffect(() => {
    if (!active) return
    let cancelled = false
    const run = async () => {
      let i = pick ?? 0
      while (!cancelled) {
        const s = SCENARIOS[i % SCENARIOS.length]
        setIndex(i % SCENARIOS.length)
        setStage('idle')
        setTyped('')
        await wait(1000)
        if (cancelled) return
        setStage('recording')
        for (let t = 0; t <= 2 && !cancelled; t++) {
          setSeconds(t)
          await wait(750)
        }
        if (cancelled) return
        setStage('processing')
        await wait(1100)
        if (cancelled) return
        setStage('result')
        const text = s.id === 'answer' ? ANSWER : s.id === 'edit' ? AFTER : ''
        for (let c = 1; c <= text.length && !cancelled; c++) {
          setTyped(text.slice(0, c))
          await wait(s.id === 'edit' ? 12 : 45)
        }
        await wait(s.id === 'card' ? 3600 : 2600)
        i++
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [active, pick])

  return { index, stage, seconds, typed }
}

function Caret() {
  return <span className="ml-px inline-block h-[1.1em] w-[2px] translate-y-[3px] animate-blink bg-orange" />
}

/** A chat app: a friend asks, you answer with Ask mode. */
function ChatScene({ stage, typed }: { stage: Stage; typed: string }) {
  return (
    <div className="flex h-full flex-col justify-end gap-3 px-6 pt-6 pb-[136px]">
      <div className="max-w-[75%] self-start rounded-2xl rounded-bl-md bg-white/[0.07] px-4 py-2.5 text-[15px] text-fg">
        wait how tall is the burj khalifa??
      </div>
      <div className="mt-2 flex items-center gap-2 rounded-xl border border-line-2 bg-ink px-4 py-3 text-[15px] text-fg">
        <span className="min-w-0 flex-1">
          {stage === 'result' ? typed : ''}
          <Caret />
        </span>
        <span className="text-[12px] text-faint">Send</span>
      </div>
    </div>
  )
}

/** An email draft with a line that gets selected and rewritten. */
function EmailScene({ stage, typed }: { stage: Stage; typed: string }) {
  return (
    <div className="px-7 pt-6 pb-24 text-left">
      <div className="space-y-1.5 border-b border-line pb-3 text-[13px] text-faint">
        <div>
          To: <span className="text-muted">Jordan</span>
        </div>
        <div>
          Subject: <span className="text-muted">Project files</span>
        </div>
      </div>
      <p className="mt-4 text-[15.5px] leading-relaxed text-fg">
        {stage === 'result' ? (
          <>
            {typed}
            <Caret />
          </>
        ) : (
          <span className="rounded-[3px] bg-orange/35 box-decoration-clone px-0.5">{BEFORE}</span>
        )}
      </p>
    </div>
  )
}

/** No text box focused: the answer appears in a card and is copied. */
function CardScene({ stage }: { stage: Stage }) {
  return (
    <div className="relative flex h-full items-end justify-center bg-[radial-gradient(80%_80%_at_30%_20%,rgba(255,107,26,0.10),transparent)] px-6 pb-6">
      <div className="pointer-events-none absolute top-5 left-6 grid grid-cols-2 gap-4 opacity-60">
        {['Photos', 'Notes', 'Music', 'Docs'].map((n) => (
          <div key={n} className="flex flex-col items-center gap-1">
            <span className="size-8 rounded-lg border border-line-2 bg-white/[0.05]" />
            <span className="text-[10px] text-faint">{n}</span>
          </div>
        ))}
      </div>
      <AnimatePresence>
        {stage === 'result' && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="w-full max-w-[340px] overflow-hidden rounded-[18px] border border-white/[0.12] bg-ink text-left shadow-[0_12px_32px_-12px_rgba(0,0,0,0.75)]"
          >
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-3">
              <Sparkle className="size-3.5 shrink-0" />
              <span className="text-[12.5px] text-white/55">{SCENARIOS[2].said}</span>
            </div>
            <p className="px-4 py-3 text-[20px] font-semibold text-white">36</p>
            <div className="flex items-center gap-1.5 px-4 pb-3 text-[11.5px] font-semibold text-orange-2">
              <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Copied, press Ctrl+V to paste
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const WINDOW_TITLES: Record<ScenarioId, string> = {
  answer: 'Messages · Sam',
  edit: 'Mail · New message',
  card: 'Desktop'
}

function DemoWindow({ id, stage, seconds, typed }: { id: ScenarioId; stage: Stage; seconds: number; typed: string }) {
  const scenario = SCENARIOS.find((s) => s.id === id)!
  const pill: PillState | null =
    id === 'card' ? (stage === 'recording' ? 'recording' : stage === 'processing' ? 'processing' : null)
    : stage === 'recording' ? 'recording' : stage === 'processing' ? 'processing' : stage === 'result' ? 'success' : null

  let scene: ReactNode
  if (id === 'answer') scene = <ChatScene stage={stage} typed={typed} />
  else if (id === 'edit') scene = <EmailScene stage={stage} typed={typed} />
  else scene = <CardScene stage={stage} />

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line-2 bg-ink-2/90 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)]">
      <div className="flex h-10 items-center justify-between border-b border-line px-4">
        <div className="flex items-center gap-2 text-[12px] text-faint">
          <span className="size-2.5 rounded-sm bg-white/10" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}>
              {WINDOW_TITLES[id]}
            </motion.span>
          </AnimatePresence>
        </div>
        <div className="flex items-center gap-4 text-faint">
          <span className="h-px w-3 bg-current" />
          <span className="size-2.5 border border-current" />
          <span className="text-[13px] leading-none">✕</span>
        </div>
      </div>

      <div className="relative h-[300px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={id}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            {scene}
          </motion.div>
        </AnimatePresence>

        {/* What you say */}
        <AnimatePresence>
          {stage === 'recording' && seconds >= 1 && (
            <motion.div
              key={`said-${id}`}
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              className="pointer-events-none absolute inset-x-0 bottom-[84px] flex justify-center"
            >
              <span className="rounded-full border border-orange/40 bg-ink px-4 py-1.5 text-[13.5px] font-medium text-fg shadow-lg">
                <span className="text-faint">You say: </span>“{scenario.said}”
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* The pill */}
        <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center">
          <AnimatePresence>
            {pill && (
              <motion.div
                initial={{ opacity: 0, y: 16, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.97 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                <Pill state={pill} seconds={seconds} mode="ask" message={id === 'edit' ? 'Text edited' : 'Answer typed'} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

export function Ask() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { margin: '-100px' })
  const [pick, setPick] = useState<number | null>(null)
  const { index, stage, seconds, typed } = useAskDemo(inView, pick)
  const current = SCENARIOS[index]

  return (
    <section id="ask" className="relative scroll-mt-24 py-28">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(45%_45%_at_70%_55%,rgba(255,107,26,0.08),transparent)]" />
      <div className="relative mx-auto max-w-6xl px-6">
        <div className="mb-14 text-center">
          <Reveal>
            <Eyebrow>New · Ask mode</Eyebrow>
          </Reveal>
          <Reveal delay={0.05}>
            <h2 className="text-[clamp(36px,5vw,60px)] leading-[1] font-bold tracking-[-0.05em] text-gradient">
              Hold the other key.
              <br />
              Ask anything.
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-muted">
              A second shortcut turns Spokn into an assistant. Ask a question and get the answer typed for you, or
              select text and just say how to change it.
            </p>
          </Reveal>
        </div>

        <div ref={ref} className="grid items-center gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Reveal className="flex flex-col gap-2">
            {SCENARIOS.map((s, i) => {
              const on = i === index
              return (
                <button
                  key={s.id}
                  onClick={() => setPick(i === pick ? null : i)}
                  className={cn(
                    'relative overflow-hidden rounded-2xl border p-5 text-left transition-colors',
                    on ? 'border-line-2 bg-ink-2' : 'border-transparent hover:bg-ink-2/50'
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold transition-colors',
                        on ? 'bg-orange text-ink' : 'bg-white/[0.06] text-faint'
                      )}
                    >
                      {i + 1}
                    </span>
                    <h3 className={cn('text-[18px] font-bold tracking-[-0.02em]', on ? 'text-fg' : 'text-muted')}>{s.title}</h3>
                  </div>
                  <AnimatePresence initial={false}>
                    {on && (
                      <motion.p
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden pl-[38px] text-[14.5px] leading-relaxed text-muted"
                      >
                        <span className="block pt-2">{s.text}</span>
                      </motion.p>
                    )}
                  </AnimatePresence>
                </button>
              )
            })}
            <div className="mt-4 flex flex-wrap items-center gap-2 pl-5 text-[14px] font-semibold text-muted">
              <Sparkle className="size-4" />
              Hold
              <Keycap pressed={stage === 'recording'}>Left Ctrl</Keycap>
              <span className="text-faint">or any key you pick</span>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <DemoWindow id={current.id} stage={stage} seconds={seconds} typed={typed} />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
