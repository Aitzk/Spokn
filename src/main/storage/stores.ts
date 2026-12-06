import { randomUUID } from 'node:crypto'
import {
  DEFAULT_SETTINGS,
  type DictionaryEntry,
  type DictionaryInput,
  type Snippet,
  type SnippetInput,
  type HistoryEntry,
  type Settings,
  type SettingsPatch
} from '../../shared/types'
import { JsonStore } from './jsonStore'
import { isRecord, sanitizeDictionaryInput, sanitizeSettings, sanitizeSnippetInput } from './validation'

let settingsStore: JsonStore<Settings>
let historyStore: JsonStore<HistoryEntry[]>
let dictionaryStore: JsonStore<DictionaryEntry[]>
let snippetStore: JsonStore<Snippet[]>

/** Must be called after app 'ready' (needs the userData path). */
export function initStores(): void {
  settingsStore = new JsonStore('settings.json', () => structuredClone(DEFAULT_SETTINGS), sanitizeSettings)
  historyStore = new JsonStore('history.json', () => [], sanitizeHistory)
  dictionaryStore = new JsonStore('dictionary.json', () => [], sanitizeDictionary)
  snippetStore = new JsonStore('snippets.json', () => [], sanitizeSnippets)
}

// ---------- Settings ----------

export const settings = {
  get: (): Settings => settingsStore.read(),
  update(patch: SettingsPatch): Settings {
    const current = settingsStore.read()
    const merged = {
      general: { ...current.general, ...patch.general },
      audio: { ...current.audio, ...patch.audio },
      dictation: { ...current.dictation, ...patch.dictation },
      privacy: { ...current.privacy, ...patch.privacy }
    }
    if (merged.dictation.shortcut === merged.dictation.askShortcut) {
      throw new Error('Dictation and Ask need different shortcuts.')
    }
    return settingsStore.write(sanitizeSettings(merged))
  },
  reset: (): Settings => settingsStore.write(structuredClone(DEFAULT_SETTINGS)),
  delete: () => settingsStore.delete()
}

// ---------- History ----------

function sanitizeHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (e): e is HistoryEntry =>
      isRecord(e) &&
      typeof e.id === 'string' &&
      typeof e.text === 'string' &&
      typeof e.wordCount === 'number' &&
      typeof e.durationMs === 'number' &&
      typeof e.createdAt === 'string'
  )
}

export const history = {
  list: (): HistoryEntry[] =>
    [...historyStore.read()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  /**
   * Used by the transcription pipeline (next phase). Respects the
   * "Save transcription history" privacy setting.
   */
  add(entry: Omit<HistoryEntry, 'id' | 'createdAt' | 'wordCount'>): HistoryEntry | null {
    if (!settings.get().privacy.saveHistory) return null
    const full: HistoryEntry = {
      ...entry,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      wordCount: countWords(entry.text)
    }
    historyStore.write([full, ...historyStore.read()])
    return full
  },
  remove(id: string): HistoryEntry[] {
    historyStore.write(historyStore.read().filter((e) => e.id !== id))
    return history.list()
  },
  clear(): HistoryEntry[] {
    historyStore.write([])
    return []
  },
  delete: () => historyStore.delete()
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

// ---------- Dictionary ----------

function sanitizeDictionary(raw: unknown): DictionaryEntry[] {
  if (!Array.isArray(raw)) return []
  const out: DictionaryEntry[] = []
  for (const e of raw) {
    if (!isRecord(e) || typeof e.id !== 'string') continue
    const input = sanitizeDictionaryInput(e)
    if (!input) continue
    out.push({
      id: e.id,
      ...input,
      createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
      updatedAt: typeof e.updatedAt === 'string' ? e.updatedAt : new Date().toISOString()
    })
  }
  return out
}

function sortedDictionary(): DictionaryEntry[] {
  return [...dictionaryStore.read()].sort((a, b) =>
    a.term.localeCompare(b.term, undefined, { sensitivity: 'base' })
  )
}

function assertUnique(term: string, ignoreId?: string): void {
  const exists = dictionaryStore
    .read()
    .some((e) => e.id !== ignoreId && e.term.toLocaleLowerCase() === term.toLocaleLowerCase())
  if (exists) throw new Error(`"${term}" is already in your dictionary.`)
}

export const dictionary = {
  list: sortedDictionary,
  add(input: DictionaryInput): DictionaryEntry[] {
    assertUnique(input.term)
    const now = new Date().toISOString()
    dictionaryStore.write([
      ...dictionaryStore.read(),
      { id: randomUUID(), ...input, createdAt: now, updatedAt: now }
    ])
    return sortedDictionary()
  },
  update(id: string, input: DictionaryInput): DictionaryEntry[] {
    assertUnique(input.term, id)
    const entries = dictionaryStore.read()
    if (!entries.some((e) => e.id === id)) throw new Error('That entry no longer exists.')
    dictionaryStore.write(
      entries.map((e) => (e.id === id ? { ...e, ...input, note: input.note, updatedAt: new Date().toISOString() } : e))
    )
    return sortedDictionary()
  },
  remove(id: string): DictionaryEntry[] {
    dictionaryStore.write(dictionaryStore.read().filter((e) => e.id !== id))
    return sortedDictionary()
  },
  delete: () => dictionaryStore.delete()
}

// ---------- Snippets ----------

function sanitizeSnippets(raw: unknown): Snippet[] {
  if (!Array.isArray(raw)) return []
  const out: Snippet[] = []
  for (const e of raw) {
    if (!isRecord(e) || typeof e.id !== 'string') continue
    const input = sanitizeSnippetInput(e)
    if (!input) continue
    const now = new Date().toISOString()
    out.push({
      id: e.id,
      ...input,
      createdAt: typeof e.createdAt === 'string' ? e.createdAt : now,
      updatedAt: typeof e.updatedAt === 'string' ? e.updatedAt : now
    })
  }
  return out
}

const sortedSnippets = (): Snippet[] =>
  [...snippetStore.read()].sort((a, b) => a.trigger.localeCompare(b.trigger, undefined, { sensitivity: 'base' }))

function assertUniqueTrigger(trigger: string, ignoreId?: string): void {
  const key = trigger.toLocaleLowerCase()
  if (snippetStore.read().some((s) => s.id !== ignoreId && s.trigger.toLocaleLowerCase() === key)) {
    throw new Error(`You already have a snippet for "${trigger}".`)
  }
}

export const snippets = {
  list: sortedSnippets,
  add(input: SnippetInput): Snippet[] {
    assertUniqueTrigger(input.trigger)
    const now = new Date().toISOString()
    snippetStore.write([...snippetStore.read(), { id: randomUUID(), ...input, createdAt: now, updatedAt: now }])
    return sortedSnippets()
  },
  update(id: string, input: SnippetInput): Snippet[] {
    assertUniqueTrigger(input.trigger, id)
    const all = snippetStore.read()
    if (!all.some((s) => s.id === id)) throw new Error('That snippet no longer exists.')
    snippetStore.write(all.map((s) => (s.id === id ? { ...s, ...input, updatedAt: new Date().toISOString() } : s)))
    return sortedSnippets()
  },
  remove(id: string): Snippet[] {
    snippetStore.write(snippetStore.read().filter((s) => s.id !== id))
    return sortedSnippets()
  },
  delete: () => snippetStore.delete()
}
