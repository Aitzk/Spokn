import { Check, Copy, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { HistoryEntry } from '../../../shared/types'
import { formatDuration, formatTime } from '../lib/utils'
import { useToast } from '../state/Toast'
import { IconButton } from './ui'

/**
 * One dictation in a list. Time sits in a narrow left column so entries scan
 * like a log; copy/delete stay hidden until the row is hovered or focused.
 */
export function HistoryItem({ entry, onDelete }: { entry: HistoryEntry; onDelete(id: string): void }) {
  const toast = useToast()
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await window.spokn.app.copyText(entry.text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      toast.error('Could not copy to the clipboard.')
    }
  }

  return (
    <div className="group flex gap-4 px-4 py-3 transition-colors duration-150 hover:bg-surface-2/50">
      <span className="tabular w-[52px] shrink-0 pt-px text-[12px] text-faint">{formatTime(entry.createdAt)}</span>
      <div className="min-w-0 flex-1">
        {entry.kind === 'ask' && entry.question && (
          <div className="mb-1 flex items-start gap-1.5 text-[12px] leading-snug text-muted">
            <Sparkles className="mt-[2px] size-3 shrink-0 text-accent" strokeWidth={2.25} />
            <span data-selectable>
              <span className="font-semibold text-accent">{entry.edited ? 'Edit' : 'Asked'}</span> “{entry.question}”
            </span>
          </div>
        )}
        <p data-selectable className="text-[13px] leading-[1.6] text-fg">
          {entry.text}
        </p>
        <div className="tabular mt-1 text-[11.5px] text-faint">
          {entry.wordCount} {entry.wordCount === 1 ? 'word' : 'words'}
          <span className="mx-1.5 text-line-strong">·</span>
          {formatDuration(entry.durationMs)}
          {entry.targetApp && (
            <>
              <span className="mx-1.5 text-line-strong">·</span>
              {entry.targetApp}
            </>
          )}
        </div>
      </div>
      <div className="-my-0.5 flex shrink-0 items-start gap-0.5 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100">
        <IconButton
          icon={copied ? Check : Copy}
          label={copied ? 'Copied' : 'Copy text'}
          className={copied ? 'text-success hover:text-success' : undefined}
          onClick={copy}
        />
        <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => onDelete(entry.id)} />
      </div>
    </div>
  )
}
