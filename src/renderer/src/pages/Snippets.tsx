import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, Mic, Pencil, Plus, Search, SearchX, Trash2, X, Zap } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { Snippet, SnippetInput } from '../../../shared/types'
import { Button, EmptyState, IconButton, Input, PageHeader } from '../components/ui'
import { cn, errorMessage } from '../lib/utils'
import { useAppState } from '../state/AppState'
import { useToast } from '../state/Toast'

const TEXTAREA =
  'block w-full resize-y rounded-md border border-line bg-app/60 px-2.5 py-2 text-[13px] leading-relaxed text-fg placeholder:text-faint outline-none transition-[border-color,box-shadow] hover:border-line-strong focus:border-accent/70 focus:ring-[3px] focus:ring-accent/15'

/** Starter ideas: clicking one fills in the phrase and a hint for the text. */
const IDEAS: Array<{ trigger: string; hint: string }> = [
  { trigger: 'my email', hint: 'you@gmail.com' },
  { trigger: 'my phone number', hint: '+1 555 123 4567' },
  { trigger: 'my address', hint: '12 Main Street\nSpringfield 4000' },
  { trigger: 'sign off', hint: 'Best regards,\nYour Name' }
]

function FieldLabel({ children }: { children: string }) {
  return <div className="mb-1.5 text-[10.5px] font-bold tracking-[0.12em] text-faint uppercase">{children}</div>
}

/** The phrase/text form, used both for adding and for editing a snippet. */
function SnippetForm({
  initial,
  submitLabel,
  autoFocus,
  textHint,
  onSubmit,
  onCancel,
  triggerRef
}: {
  initial: SnippetInput
  submitLabel: string
  autoFocus?: boolean
  textHint?: string
  onSubmit(input: SnippetInput): Promise<boolean>
  onCancel?(): void
  triggerRef?: React.RefObject<HTMLInputElement | null>
}) {
  const [draft, setDraft] = useState<SnippetInput>(initial)
  const [busy, setBusy] = useState(false)
  const textRef = useRef<HTMLTextAreaElement>(null)

  // Let the parent (starter ideas) replace the draft.
  const key = `${initial.trigger}\u0000${initial.text}`
  const [lastKey, setLastKey] = useState(key)
  if (key !== lastKey) {
    setLastKey(key)
    setDraft(initial)
  }

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!draft.trigger.trim() || !draft.text.trim()) return
    setBusy(true)
    const ok = await onSubmit(draft)
    setBusy(false)
    if (ok && !onCancel) setDraft({ trigger: '', text: '' })
  }

  const onTextKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      void submit()
    }
    if (e.key === 'Escape') onCancel?.()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.5fr)] items-start gap-3">
        <div>
          <FieldLabel>When you say</FieldLabel>
          <Input
            ref={triggerRef}
            autoFocus={autoFocus}
            icon={Mic}
            value={draft.trigger}
            maxLength={60}
            placeholder="my email"
            onChange={(e) => setDraft((d) => ({ ...d, trigger: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                textRef.current?.focus()
              }
              if (e.key === 'Escape') onCancel?.()
            }}
            aria-label="When you say"
          />
        </div>
        <div className="grid h-[58px] place-items-end pb-[7px]">
          <span className="grid size-[22px] place-items-center rounded-full bg-accent-soft text-accent">
            <ArrowRight className="size-3.5" strokeWidth={2.25} />
          </span>
        </div>
        <div>
          <FieldLabel>Spokn types</FieldLabel>
          <textarea
            ref={textRef}
            value={draft.text}
            maxLength={2000}
            rows={Math.min(6, Math.max(1, draft.text.split('\n').length))}
            placeholder={textHint ?? 'you@gmail.com'}
            onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
            onKeyDown={onTextKey}
            className={TEXTAREA}
            aria-label="Spokn types"
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11.5px] text-faint">Enter for a new line · Ctrl+Enter to save</span>
        <div className="flex gap-1.5">
          {onCancel && (
            <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            size="sm"
            variant="primary"
            icon={onCancel ? Check : Plus}
            loading={busy}
            disabled={!draft.trigger.trim() || !draft.text.trim()}
          >
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  )
}

function SnippetRow({
  snippet,
  editing,
  onEdit,
  onCancel,
  onSave,
  onDelete
}: {
  snippet: Snippet
  editing: boolean
  onEdit(): void
  onCancel(): void
  onSave(input: SnippetInput): Promise<boolean>
  onDelete(): void
}) {
  if (editing) {
    return (
      <div className="-mx-3 rounded-[10px] border border-accent/50 bg-accent-soft p-3">
        <SnippetForm initial={{ trigger: snippet.trigger, text: snippet.text }} submitLabel="Save" autoFocus onSubmit={onSave} onCancel={onCancel} />
      </div>
    )
  }
  return (
    <div
      className="group grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.5fr)_auto] items-start gap-3 py-3.5"
      onDoubleClick={onEdit}
    >
      <span className="flex min-w-0 items-center gap-2 pt-px">
        <Mic className="size-3.5 shrink-0 text-accent" strokeWidth={2} />
        <span data-selectable className="truncate text-[13.5px] font-semibold text-fg">
          “{snippet.trigger}”
        </span>
      </span>
      <ArrowRight className="mt-[3px] size-3.5 text-faint" strokeWidth={2} />
      <p data-selectable className="line-clamp-3 text-[13px] leading-relaxed whitespace-pre-wrap text-muted">
        {snippet.text}
      </p>
      <div className="-mt-1 flex gap-0.5 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100">
        <IconButton icon={Pencil} label={`Edit ${snippet.trigger}`} onClick={onEdit} />
        <IconButton icon={Trash2} label={`Delete ${snippet.trigger}`} tone="danger" onClick={onDelete} />
      </div>
    </div>
  )
}

export function SnippetsPage() {
  const { snippets, setSnippets } = useAppState()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [preset, setPreset] = useState<{ input: SnippetInput; hint?: string }>({ input: { trigger: '', text: '' } })
  const triggerRef = useRef<HTMLInputElement>(null)

  const add = async (input: SnippetInput) => {
    try {
      setSnippets(await window.spokn.snippets.add(input))
      toast.success(`Say "${input.trigger.trim()}" to type it`)
      setPreset({ input: { trigger: '', text: '' } })
      triggerRef.current?.focus()
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    }
  }

  const save = async (id: string, input: SnippetInput) => {
    try {
      setSnippets(await window.spokn.snippets.update(id, input))
      setEditingId(null)
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    }
  }

  const remove = async (s: Snippet) => {
    setSnippets(await window.spokn.snippets.remove(s.id))
    toast.success(`Removed "${s.trigger}"`)
  }

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    return q
      ? snippets.filter((s) => s.trigger.toLocaleLowerCase().includes(q) || s.text.toLocaleLowerCase().includes(q))
      : snippets
  }, [snippets, query])

  const unusedIdeas = IDEAS.filter((i) => !snippets.some((s) => s.trigger.toLocaleLowerCase() === i.trigger))

  return (
    <div>
      <PageHeader
        title="Snippets"
        description="Say a short phrase while dictating and Spokn types the full text instead."
        actions={
          snippets.length > 0 && (
            <span className="tabular text-[13px] text-muted">
              <span className="text-[22px] font-bold tracking-[-0.03em] text-fg">{snippets.length}</span>{' '}
              {snippets.length === 1 ? 'snippet' : 'snippets'}
            </span>
          )
        }
      />

      {/* Add */}
      <section className="border-y border-line py-5">
        <SnippetForm
          initial={preset.input}
          textHint={preset.hint}
          submitLabel="Add snippet"
          onSubmit={add}
          triggerRef={triggerRef}
        />
        {unusedIdeas.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-faint">Ideas:</span>
            {unusedIdeas.map((idea) => (
              <button
                key={idea.trigger}
                onClick={() => {
                  setPreset({ input: { trigger: idea.trigger, text: '' }, hint: idea.hint })
                  setTimeout(() => document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Spokn types"]')?.focus(), 0)
                }}
                className="rounded-md border border-dashed border-line-strong px-2.5 py-1 text-[12px] font-medium text-muted transition-colors hover:border-accent/60 hover:text-accent"
              >
                “{idea.trigger}”
              </button>
            ))}
          </div>
        )}
      </section>
      <p className="mt-2 px-0.5 text-[11.5px] text-faint">
        Works in every writing style. Capitals and punctuation around the phrase don&apos;t matter, and the text is typed
        exactly as you wrote it.
      </p>

      {/* List */}
      {snippets.length === 0 ? (
        <div className="mt-8 border-y border-line">
          <EmptyState
            icon={Zap}
            title="No snippets yet"
            description="Add your email, phone number or a sign-off above, then just say the phrase while you dictate."
          />
        </div>
      ) : (
        <section className="mt-9">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="text-[10.5px] font-bold tracking-[0.12em] text-muted uppercase">Your snippets</div>
            {snippets.length > 5 && (
              <Input
                icon={Search}
                placeholder="Search snippets"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-56"
                aria-label="Search snippets"
              />
            )}
          </div>
          {visible.length === 0 ? (
            <div className="border-y border-line">
              <EmptyState icon={SearchX} title="No matching snippets" description="Try a different search.">
                <Button size="sm" icon={X} variant="ghost" onClick={() => setQuery('')}>
                  Clear search
                </Button>
              </EmptyState>
            </div>
          ) : (
            <div className={cn('divide-y divide-line-soft border-y border-line')}>
              <AnimatePresence initial={false}>
                {visible.map((s) => (
                  <motion.div
                    key={s.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.16 }}
                  >
                    <SnippetRow
                      snippet={s}
                      editing={editingId === s.id}
                      onEdit={() => setEditingId(s.id)}
                      onCancel={() => setEditingId(null)}
                      onSave={(input) => save(s.id, input)}
                      onDelete={() => void remove(s)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
