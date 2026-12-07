import { AnimatePresence, motion } from 'motion/react'
import { AtSign, BookA, Check, Cpu, Pencil, Plus, Search, SearchX, Trash2, Type, X, type LucideIcon } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import type { DictionaryEntry, DictionaryInput, DictionaryKind } from '../../../shared/types'
import { Button, EmptyState, Input, PageHeader, Segmented } from '../components/ui'
import { cn, errorMessage } from '../lib/utils'
import { useAppState } from '../state/AppState'
import { useToast } from '../state/Toast'

const KIND_OPTIONS: Array<{ value: DictionaryKind; label: string }> = [
  { value: 'word', label: 'Word' },
  { value: 'name', label: 'Name' },
  { value: 'term', label: 'Technical' }
]
const GROUPS: Array<{ kind: DictionaryKind; title: string; icon: LucideIcon }> = [
  { kind: 'name', title: 'Names', icon: AtSign },
  { kind: 'term', title: 'Technical', icon: Cpu },
  { kind: 'word', title: 'Words', icon: Type }
]
type Filter = 'all' | DictionaryKind

/** Inline editor shown in place of a chip. */
function EditCard({
  entry,
  onSave,
  onCancel
}: {
  entry: DictionaryEntry
  onSave(id: string, input: DictionaryInput): Promise<boolean>
  onCancel(): void
}) {
  const [draft, setDraft] = useState<DictionaryInput>({ term: entry.term, kind: entry.kind, note: entry.note ?? '' })
  const [saving, setSaving] = useState(false)
  const save = async (e?: FormEvent) => {
    e?.preventDefault()
    setSaving(true)
    const ok = await onSave(entry.id, draft)
    setSaving(false)
    if (ok) onCancel()
  }
  return (
    <motion.form
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={save}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      className="mb-3 flex flex-wrap items-center gap-2 rounded-[10px] border border-accent/50 bg-accent-soft p-2"
    >
      <Input
        autoFocus
        value={draft.term}
        maxLength={80}
        onChange={(e) => setDraft((d) => ({ ...d, term: e.target.value }))}
        className="min-w-[150px] flex-1"
        aria-label="Term"
      />
      <Input
        value={draft.note ?? ''}
        maxLength={160}
        placeholder="Note (optional)"
        onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
        className="min-w-[140px] flex-1"
        aria-label="Note"
      />
      <Segmented
        size="sm"
        layoutId={`kind-${entry.id}`}
        value={draft.kind}
        onChange={(kind) => setDraft((d) => ({ ...d, kind }))}
        options={KIND_OPTIONS}
      />
      <Button type="submit" size="sm" variant="primary" icon={Check} loading={saving} disabled={!draft.term.trim()}>
        Save
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
    </motion.form>
  )
}

function Chip({ entry, onEdit, onDelete }: { entry: DictionaryEntry; onEdit(): void; onDelete(): void }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.16 }}
      onDoubleClick={onEdit}
      title={entry.note || undefined}
      className="group flex h-8 items-center gap-2 rounded-md border border-line bg-surface-2/70 pr-1 pl-3 transition-[border-color,background-color] duration-150 hover:border-accent/50 hover:bg-surface-2"
    >
      <span data-selectable className="text-[13px] font-semibold text-fg">
        {entry.term}
      </span>
      {entry.note && <span className="max-w-[160px] truncate text-[11.5px] text-faint">{entry.note}</span>}
      <span className="flex w-0 items-center gap-0.5 overflow-hidden opacity-0 transition-all duration-150 group-focus-within:w-[52px] group-focus-within:opacity-100 group-hover:w-[52px] group-hover:opacity-100">
        <button
          aria-label={`Edit ${entry.term}`}
          onClick={onEdit}
          className="grid size-6 place-items-center rounded text-muted hover:bg-surface-3 hover:text-fg"
        >
          <Pencil className="size-3" strokeWidth={2} />
        </button>
        <button
          aria-label={`Delete ${entry.term}`}
          onClick={onDelete}
          className="grid size-6 place-items-center rounded text-muted hover:bg-danger/15 hover:text-danger"
        >
          <Trash2 className="size-3" strokeWidth={2} />
        </button>
      </span>
    </motion.div>
  )
}

export function DictionaryPage() {
  const { dictionary, setDictionary } = useAppState()
  const toast = useToast()
  const [draft, setDraft] = useState<DictionaryInput>({ term: '', kind: 'word', note: '' })
  const [adding, setAdding] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const termInput = useRef<HTMLInputElement>(null)

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft.term.trim()) return
    setAdding(true)
    try {
      setDictionary(await window.spokn.dictionary.add(draft))
      toast.success(`Added "${draft.term.trim()}"`)
      setDraft({ term: '', kind: draft.kind, note: '' })
      termInput.current?.focus()
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setAdding(false)
    }
  }

  const save = async (id: string, input: DictionaryInput) => {
    try {
      setDictionary(await window.spokn.dictionary.update(id, input))
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    }
  }

  const remove = async (id: string) => {
    const entry = dictionary.find((d) => d.id === id)
    setDictionary(await window.spokn.dictionary.remove(id))
    if (entry) toast.success(`Removed "${entry.term}"`)
  }

  const counts = useMemo(
    () => ({
      all: dictionary.length,
      word: dictionary.filter((d) => d.kind === 'word').length,
      name: dictionary.filter((d) => d.kind === 'name').length,
      term: dictionary.filter((d) => d.kind === 'term').length
    }),
    [dictionary]
  )

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    return dictionary.filter(
      (d) =>
        (filter === 'all' || d.kind === filter) &&
        (!q || d.term.toLocaleLowerCase().includes(q) || d.note?.toLocaleLowerCase().includes(q))
    )
  }, [dictionary, query, filter])

  return (
    <div>
      <PageHeader
        title="Dictionary"
        description="Names, jargon and words Spokn should always spell exactly right."
        actions={
          dictionary.length > 0 && (
            <span className="tabular text-[13px] text-muted">
              <span className="text-[22px] font-bold tracking-[-0.03em] text-fg">{dictionary.length}</span> words
            </span>
          )
        }
      />

      {/* Add bar */}
      <form
        onSubmit={add}
        className="flex flex-wrap items-center gap-2 border-b-2 border-line pb-2.5 transition-colors focus-within:border-accent"
      >
        <div className="flex min-w-[200px] flex-[1.6] items-center gap-2.5">
          <Plus className="size-5 shrink-0 text-accent" strokeWidth={2.5} />
          <input
            ref={termInput}
            value={draft.term}
            maxLength={80}
            placeholder="Add a word, e.g. Schwarzenegger"
            onChange={(e) => setDraft((d) => ({ ...d, term: e.target.value }))}
            className="h-10 w-full bg-transparent text-[18px] font-semibold tracking-[-0.02em] text-fg outline-none placeholder:font-normal placeholder:text-faint"
            aria-label="New term"
          />
        </div>
        <Input
          value={draft.note ?? ''}
          maxLength={160}
          placeholder="Note (optional)"
          onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
          className="min-w-[130px] flex-1"
          aria-label="Note"
        />
        <Segmented
          size="sm"
          layoutId="new-kind"
          value={draft.kind}
          onChange={(kind) => setDraft((d) => ({ ...d, kind }))}
          options={KIND_OPTIONS}
        />
        <Button type="submit" variant="primary" size="sm" loading={adding} disabled={!draft.term.trim()}>
          Add
        </Button>
      </form>
      <p className="mt-2 px-1 text-[11.5px] text-faint">
        Used as spelling hints for every dictation.
      </p>

      {dictionary.length === 0 ? (
        <div className="mt-8 border-y border-line">
          <EmptyState
            icon={BookA}
            title="No words yet"
            description="Add names, products and the jargon you use every day so Spokn spells them exactly right."
          >
            <Button size="sm" icon={Plus} onClick={() => termInput.current?.focus()}>
              Add a word
            </Button>
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-8 mb-5 flex flex-wrap items-center justify-between gap-3">
            <Segmented<Filter>
              size="sm"
              layoutId="dict-filter"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: `All ${counts.all}` },
                { value: 'name', label: `Names ${counts.name}` },
                { value: 'term', label: `Technical ${counts.term}` },
                { value: 'word', label: `Words ${counts.word}` }
              ]}
            />
            <Input
              icon={Search}
              placeholder="Search dictionary"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-56"
              aria-label="Search dictionary"
            />
          </div>

          {visible.length === 0 ? (
            <div className="border-y border-line">
              <EmptyState icon={SearchX} title="No matching words" description="Try a different search or filter.">
                <Button
                  size="sm"
                  icon={X}
                  variant="ghost"
                  onClick={() => {
                    setQuery('')
                    setFilter('all')
                  }}
                >
                  Clear filters
                </Button>
              </EmptyState>
            </div>
          ) : (
            <div className="flex flex-col gap-7">
              {GROUPS.map((group) => {
                const items = visible.filter((d) => d.kind === group.kind)
                if (!items.length) return null
                const editing = items.find((d) => d.id === editingId)
                return (
                  <section key={group.kind}>
                    <h2 className="mb-3 flex items-center gap-2">
                      <span className="grid size-[22px] place-items-center rounded bg-accent-soft text-accent">
                        <group.icon className="size-3.5" strokeWidth={2.25} />
                      </span>
                      <span className="text-[14px] font-bold tracking-[-0.02em] text-fg">{group.title}</span>
                      <span className="tabular text-[12px] text-faint">{items.length}</span>
                    </h2>
                    {editing && <EditCard key={editing.id} entry={editing} onSave={save} onCancel={() => setEditingId(null)} />}
                    <div className={cn('flex flex-wrap gap-2')}>
                      <AnimatePresence initial={false}>
                        {items.map((entry) => (
                          <Chip
                            key={entry.id}
                            entry={entry}
                            onEdit={() => setEditingId(entry.id)}
                            onDelete={() => void remove(entry.id)}
                          />
                        ))}
                      </AnimatePresence>
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
