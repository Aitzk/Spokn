import { AnimatePresence, motion } from 'motion/react'
import { Check, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { OverlayState } from '../../../../shared/types'
import { cn, formatDuration } from '../../lib/utils'
import type { LevelSource } from '../../services/levels'
import { Waveform } from '../Waveform'

const ORANGE = '#ff6b1a'

interface OverlayPillProps {
  state: Exclude<OverlayState, 'hidden'>
  startedAt?: number
  message?: string
  source: LevelSource | null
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
export function OverlayPill({ state, startedAt, message, source }: OverlayPillProps) {
  const recording = state === 'recording'
  return (
    <motion.div
      layout
      className={cn(
        'relative flex h-[50px] items-center overflow-hidden rounded-full border bg-[#0a0a0a] px-4',
        state === 'error' ? 'border-[#f05252]/40' : recording ? 'border-[#ff6b1a]/45' : 'border-white/[0.12]'
      )}
      style={{
        width: state === 'recording' ? 256 : 220,
        boxShadow:
          state === 'error'
            ? '0 10px 30px -10px rgb(240 82 82 / 0.55), inset 0 1px 0 rgb(255 255 255 / 0.06)'
            : '0 10px 30px -8px rgb(255 107 26 / 0.5), inset 0 1px 0 rgb(255 255 255 / 0.06)'
      }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
    >
      {/* soft orange sheen across the top while live */}
      <span
        className={cn(
          'pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#ff6b1a]/80 to-transparent transition-opacity duration-300',
          recording || state === 'processing' ? 'opacity-100' : 'opacity-0'
        )}
      />
      <AnimatePresence mode="wait" initial={false}>
        {recording && (
          <motion.div key="rec" {...swap} className="flex w-full items-center gap-3">
            <span className="relative grid size-5 shrink-0 place-items-center">
              <span className="absolute inset-0 animate-ripple rounded-full" style={{ background: ORANGE }} />
              <span className="relative size-2.5 rounded-full" style={{ background: ORANGE }} />
            </span>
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
            <Equalizer />
            <span className="animate-shimmer bg-[linear-gradient(90deg,#ffffff_30%,#ffa24d_50%,#ffffff_70%)] bg-[length:200%_100%] bg-clip-text text-[13.5px] font-semibold text-transparent">
              Transcribing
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
