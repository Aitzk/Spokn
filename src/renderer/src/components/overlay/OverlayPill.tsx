import { AnimatePresence, motion } from 'motion/react'
import { Check, Sparkles, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { HotkeyMode, OverlayState } from '../../../../shared/types'
import { formatDuration } from '../../lib/utils'
import type { LevelSource } from '../../services/levels'
import { Waveform } from '../Waveform'

const ORANGE = '#ff6b1a'

interface OverlayPillProps {
  state: Exclude<OverlayState, 'hidden' | 'answer'>
  startedAt?: number
  message?: string
  mode?: HotkeyMode
  source: LevelSource | null
}

/** Ask mode marker: an orange sparkle that gently pulses. */
function AskSpark({ size = 'size-4' }: { size?: string }) {
  return (
    <motion.span
      className="grid shrink-0 place-items-center"
      animate={{ scale: [1, 1.15, 1], rotate: [0, 12, 0] }}
      transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
    >
      <Sparkles className={`${size} text-[#ff8a3d]`} strokeWidth={2.25} fill="#ff8a3d" />
    </motion.span>
  )
}

function Elapsed({ startedAt }: { startedAt?: number }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="tabular w-9 shrink-0 text-right text-[12.5px] font-semibold text-white">
      {formatDuration(startedAt ? now - startedAt : 0)}
    </span>
  )
}

/** Three orange bars bouncing like an equalizer: "working on it". */
function Equalizer() {
  return (
    <span className="flex h-4 w-5 shrink-0 items-end justify-center gap-[3px]">
      {[0, 0.15, 0.3].map((delay) => (
        <motion.span
          key={delay}
          className="w-[3px] rounded-full bg-gradient-to-t from-[#ff6b1a] to-[#ffa24d]"
          animate={{ height: ['30%', '100%', '30%'] }}
          transition={{ duration: 0.7, repeat: Infinity, ease: 'easeInOut', delay }}
        />
      ))}
    </span>
  )
}

const swap = {
  initial: { opacity: 0, y: 6, filter: 'blur(3px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -6, filter: 'blur(3px)' },
  transition: { duration: 0.18, ease: [0.25, 0.8, 0.25, 1] as const }
}

/**
 * The floating dictation pill. Black with a white timer and an orange,
 * living waveform; it glows orange while recording, then morphs through
 * transcribing and done states.
 */
export function OverlayPill({ state, startedAt, message, mode, source }: OverlayPillProps) {
  const recording = state === 'recording'
  const asking = mode === 'ask'
  return (
    <motion.div
      initial={false}
      animate={{ width: recording ? 256 : 220 }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      className="relative flex h-[50px] items-center overflow-hidden rounded-full border border-white/[0.12] bg-[#0a0a0a] px-4"
      style={{ boxShadow: '0 8px 24px -10px rgb(0 0 0 / 0.7), inset 0 1px 0 rgb(255 255 255 / 0.06)' }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {recording && (
          <motion.div key="rec" {...swap} className="flex w-full items-center gap-3">
            {asking ? (
              <AskSpark size="size-[18px]" />
            ) : (
              <span className="relative grid size-5 shrink-0 place-items-center">
                <span className="absolute inset-0 animate-ripple rounded-full" style={{ background: ORANGE }} />
                <span className="relative size-2.5 rounded-full" style={{ background: ORANGE }} />
              </span>
            )}
            <Waveform
              source={source}
              bars={24}
              height={24}
              barWidth={3}
              gap={2.5}
              className="flex-1"
              barClassName="bg-gradient-to-t from-[#ff6b1a] to-[#ffb36b]"
            />
            <Elapsed startedAt={startedAt} />
          </motion.div>
        )}
        {state === 'processing' && (
          <motion.div key="proc" {...swap} className="flex w-full items-center justify-center gap-3">
            {asking ? <AskSpark /> : <Equalizer />}
            <span className="animate-shimmer bg-[linear-gradient(90deg,#ffffff_30%,#ffa24d_50%,#ffffff_70%)] bg-[length:200%_100%] bg-clip-text text-[13.5px] font-semibold text-transparent">
              {asking ? 'Thinking' : 'Transcribing'}
            </span>
          </motion.div>
        )}
        {state === 'success' && (
          <motion.div key="ok" {...swap} className="flex w-full items-center justify-center gap-2.5">
            <motion.span
              initial={{ scale: 0, rotate: -45 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 18 }}
              className="grid size-6 shrink-0 place-items-center rounded-full"
              style={{ background: ORANGE }}
            >
              <Check className="size-3.5 text-black" strokeWidth={3.25} />
            </motion.span>
            <span className="truncate text-[13.5px] font-semibold text-white">{message ?? 'Inserted'}</span>
          </motion.div>
        )}
        {state === 'error' && (
          <motion.div key="err" {...swap} className="flex w-full items-center justify-center gap-2.5">
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1, x: [0, -3, 3, -2, 0] }}
              transition={{ duration: 0.35 }}
              className="grid size-6 shrink-0 place-items-center rounded-full bg-[#f05252]"
            >
              <X className="size-3.5 text-white" strokeWidth={3} />
            </motion.span>
            <span className="truncate text-[13px] font-semibold text-white">{message ?? 'Something went wrong'}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/** Ask mode with "Show & copy": the answer in a card above where the pill was. */
export function AnswerCard({ question, answer }: { question?: string; answer?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      className="flex max-h-[340px] w-[456px] flex-col overflow-hidden rounded-[18px] border border-white/[0.12] bg-[#0a0a0a]"
      style={{ boxShadow: '0 12px 32px -12px rgb(0 0 0 / 0.75), inset 0 1px 0 rgb(255 255 255 / 0.06)' }}
    >
      {question && (
        <div className="flex items-start gap-2.5 border-b border-white/[0.08] px-4 pt-3.5 pb-3">
          <Sparkles className="mt-[2px] size-3.5 shrink-0 text-[#ff8a3d]" strokeWidth={2.25} fill="#ff8a3d" />
          <p className="line-clamp-2 text-[12.5px] leading-snug text-white/55">{question}</p>
        </div>
      )}
      <p className="min-h-0 flex-1 overflow-hidden px-4 py-3 text-[14px] leading-relaxed whitespace-pre-wrap text-white [mask-image:linear-gradient(to_bottom,black_85%,transparent)]">
        {answer}
      </p>
      <div className="flex items-center gap-1.5 px-4 pb-3 text-[11.5px] font-semibold text-[#ffa24d]">
        <Check className="size-3.5" strokeWidth={3} />
        Copied, press Ctrl+V to paste
      </div>
    </motion.div>
  )
}
