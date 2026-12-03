import { History as HistoryIcon, SearchX, Search, Trash2, EyeOff } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { HistoryEntry } from '../../../shared/types'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { HistoryItem } from '../components/HistoryItem'
import { Button, EmptyState, Input, PageHeader } from '../components/ui'
import { dayLabel } from '../lib/utils'
import { useAppState } from '../state/AppState'
import { useToast } from '../state/Toast'

export function HistoryPage() {
  const { history, removeHistory, clearHistory, settings } = useAppState()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  // Ctrl+F focuses search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const groups = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    const filtered = q ? history.filter((e) => e.text.toLocaleLowerCase().includes(q)) : history
    const map = new Map<string, HistoryEntry[]>()
    for (const entry of filtered) {
      const label = dayLabel(entry.createdAt)
      map.set(label, [...(map.get(label) ?? []), entry])
    }
    return [...map.entries()]
  }, [history, query])

  const remove = async (id: string) => {
    await removeHistory(id)
    toast.success('Dictation deleted')
  }

  const historyDisabled = settings && !settings.privacy.saveHistory

  return (
    <div>
      <PageHeader
        title="History"
        description={history.length ? `${history.length} ${history.length === 1 ? 'dictation' : 'dictations'}, stored only on this device.` : 'Everything you dictate, stored only on this device.'}
        actions={
          history.length > 0 && (
            <Button variant="ghost" size="sm" icon={Trash2} className="hover:text-danger" onClick={() => setConfirmClear(true)}>
              Clear history
            </Button>
          )
        }
      />

      {historyDisabled && (
        <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-line-soft bg-surface px-3.5 py-2.5 text-[12.5px] text-muted">
          <EyeOff className="size-4 shrink-0 text-faint" strokeWidth={1.75} />
          History saving is turned off in Privacy settings. New dictations won't be stored.
        </div>
      )}

      {history.length === 0 ? (
        <div className="border-y border-line">
          <EmptyState
            icon={HistoryIcon}
            title="No dictations yet"
            description="Each dictation is kept here so you can search, copy or delete it later. Hold your shortcut to make your first one."
          />
        </div>
      ) : (
        <>
          <div className="sticky top-0 z-10 -mx-1 mb-5 bg-app/70 px-1 pt-1 pb-2 backdrop-blur-md">
            <Input
              ref={searchRef}
              icon={Search}
              placeholder="Search dictations"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
              aria-label="Search history"
            />
            {query.trim() && (
              <span className="tabular pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 pt-0.5 text-[11.5px] text-faint">
                {groups.reduce((n, [, e]) => n + e.length, 0)} found
              </span>
            )}
          </div>
          {groups.length === 0 ? (
            <div className="border-y border-line">
              <EmptyState icon={SearchX} title="No matches" description={`Nothing in your history contains "${query.trim()}".`} />
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              {groups.map(([label, entries]) => (
                <section key={label} className="grid grid-cols-[112px_minmax(0,1fr)] gap-5">
                  <div className="sticky top-16 h-fit pt-1">
                    <h2 className="text-[17px] leading-tight font-bold tracking-[-0.03em] text-fg">{label}</h2>
                    <p className="tabular mt-1 text-[11.5px] text-faint">
                      {entries.length} {entries.length === 1 ? 'entry' : 'entries'} ·{' '}
                      {entries.reduce((n, e) => n + e.wordCount, 0)} words
                    </p>
                  </div>
                  <div className="relative divide-y divide-line-soft border-l border-line before:absolute before:top-0 before:-left-px before:h-10 before:w-[2px] before:bg-accent">
                    {entries.map((entry) => (
                      <HistoryItem key={entry.id} entry={entry} onDelete={(id) => void remove(id)} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear all history?"
        description={`This permanently deletes ${history.length} ${history.length === 1 ? 'dictation' : 'dictations'} from this device. It can't be undone.`}
        confirmLabel="Clear history"
        onConfirm={async () => {
          await clearHistory()
          toast.success('History cleared')
        }}
        onClose={() => setConfirmClear(false)}
      />
    </div>
  )
}
