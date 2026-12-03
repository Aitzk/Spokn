import { motion } from 'motion/react'
import type { HistoryEntry } from '../../../shared/types'
import { cn } from '../lib/utils'

/** Words dictated per day for the last 7 days, computed from real history. */
export function useWeeklyWords(history: HistoryEntry[]) {
  const days: Array<{ label: string; words: number; isToday: boolean }> = []
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (let i = 6; i >= 0; i--) {
    const day = new Date(today)
    day.setDate(today.getDate() - i)
    const next = new Date(day)
    next.setDate(day.getDate() + 1)
    const words = history
      .filter((e) => {
        const t = new Date(e.createdAt)
        return t >= day && t < next
      })
      .reduce((sum, e) => sum + e.wordCount, 0)
    days.push({ label: day.toLocaleDateString(undefined, { weekday: 'narrow' }), words, isToday: i === 0 })
  }
  return days
}

/** Compact 7-day bar chart; today is orange. */
export function ActivityChart({ history, className }: { history: HistoryEntry[]; className?: string }) {
  const days = useWeeklyWords(history)
  const max = Math.max(1, ...days.map((d) => d.words))
  return (
    <div className={cn('flex h-9 items-end gap-[5px]', className)}>
      {days.map((d, i) => (
        <div
          key={i}
          title={`${d.words} words`}
          className="relative flex h-full w-[9px] items-end overflow-hidden rounded-[3px] bg-surface-3"
        >
          <motion.div
            className={cn('w-full rounded-[3px]', d.isToday ? 'bg-accent' : 'bg-fg/35')}
            initial={{ height: 0 }}
            animate={{ height: d.words ? `${Math.max(12, (d.words / max) * 100)}%` : '0%' }}
            transition={{ duration: 0.45, delay: i * 0.035, ease: [0.25, 0.8, 0.25, 1] }}
          />
        </div>
      ))}
    </div>
  )
}
