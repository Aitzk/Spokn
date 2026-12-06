import {
  DEFAULT_SETTINGS,
  type Appearance,
  type AskOutput,
  type DictionaryInput,
  type SnippetInput,
  type DictionaryKind,
  type LanguageCode,
  type OverlayState,
  type OverlayUpdate,
  type Settings,
  type WritingStyle,
  type SettingsPatch
} from '../../shared/types'
import { isValidShortcut } from '../../shared/shortcut'

/** Runtime validation for everything that crosses the IPC boundary or is read from disk. */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const APPEARANCES: Appearance[] = ['dark', 'light', 'system']
const LANGUAGES: LanguageCode[] = ['auto', 'en', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'pl', 'tr', 'ja', 'zh']
const STYLES: WritingStyle[] = ['polished', 'casual', 'raw']
const KINDS: DictionaryKind[] = ['word', 'name', 'term']
const OVERLAY_STATES: OverlayState[] = ['hidden', 'recording', 'processing', 'success', 'error', 'answer']
const ASK_OUTPUTS: AskOutput[] = ['auto', 'insert', 'card']

/** Ask shortcut to use when the saved one is missing or equal to the dictation shortcut. */
export function fallbackAskShortcut(dictate: string): string {
  for (const s of ['RCtrl', 'LCtrl', 'Ctrl+Alt+Space']) if (s !== dictate) return s
  return 'F9'
}

const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback

export { isValidShortcut }

export function sanitizeSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS
  const r = isRecord(raw) ? raw : {}
  const g = isRecord(r.general) ? r.general : {}
  const a = isRecord(r.audio) ? r.audio : {}
  const t = isRecord(r.dictation) ? r.dictation : {}
  const p = isRecord(r.privacy) ? r.privacy : {}
  const shortcut = isValidShortcut(t.shortcut) ? t.shortcut : d.dictation.shortcut
  const askShortcut =
    isValidShortcut(t.askShortcut) && t.askShortcut !== shortcut ? t.askShortcut : fallbackAskShortcut(shortcut)
  return {
    general: {
      startWithWindows: bool(g.startWithWindows, d.general.startWithWindows),
      minimizeToTray: bool(g.minimizeToTray, d.general.minimizeToTray),
      appearance: oneOf(g.appearance, APPEARANCES, d.general.appearance)
    },
    audio: {
      microphoneId:
        typeof a.microphoneId === 'string' && a.microphoneId.length > 0 && a.microphoneId.length < 256
          ? a.microphoneId
          : d.audio.microphoneId
    },
    dictation: {
      shortcut,
      language: oneOf(t.language, LANGUAGES, d.dictation.language),
      style: oneOf(t.style, STYLES, d.dictation.style),
      removeFillerWords: bool(t.removeFillerWords, d.dictation.removeFillerWords),
      autoInsert: bool(t.autoInsert, d.dictation.autoInsert),
      askShortcut,
      askOutput: oneOf(t.askOutput, ASK_OUTPUTS, d.dictation.askOutput)
    },
    privacy: {
      saveHistory: bool(p.saveHistory, d.privacy.saveHistory)
    }
  }
}

/** Validates a settings patch from the renderer; rejects unknown shapes outright. */
export function parseSettingsPatch(raw: unknown): SettingsPatch {
  if (!isRecord(raw)) throw new Error('Invalid settings update.')
  const allowed = ['general', 'audio', 'dictation', 'privacy'] as const
  const patch: Record<string, Record<string, unknown>> = {}
  for (const [section, value] of Object.entries(raw)) {
    if (!(allowed as readonly string[]).includes(section) || !isRecord(value)) {
      throw new Error(`Unknown settings section: ${section}`)
    }
    const defaults = DEFAULT_SETTINGS[section as keyof Settings] as Record<string, unknown>
    for (const [key, v] of Object.entries(value)) {
      if (!(key in defaults) || typeof v !== typeof defaults[key]) {
        throw new Error(`Invalid setting: ${section}.${key}`)
      }
    }
    if (section === 'dictation' && 'style' in value && !(STYLES as string[]).includes(value.style as string)) {
      throw new Error('Invalid writing style.')
    }
    if (section === 'dictation' && 'shortcut' in value && !isValidShortcut(value.shortcut)) {
      throw new Error('Invalid shortcut. Use modifiers, modifiers with a key, or a function key.')
    }
    if (section === 'dictation' && 'askShortcut' in value && !isValidShortcut(value.askShortcut)) {
      throw new Error('Invalid Ask shortcut. Use modifiers, modifiers with a key, or a function key.')
    }
    if (section === 'dictation' && 'askOutput' in value && !(ASK_OUTPUTS as string[]).includes(value.askOutput as string)) {
      throw new Error('Invalid Ask output.')
    }
    patch[section] = value
  }
  return patch as SettingsPatch
}

export function sanitizeDictionaryInput(raw: unknown): DictionaryInput | null {
  if (!isRecord(raw)) return null
  const term = typeof raw.term === 'string' ? raw.term.trim().replace(/\s+/g, ' ') : ''
  if (!term || term.length > 80) return null
  const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 160) : ''
  return { term, kind: oneOf(raw.kind, KINDS, 'word'), note: note || undefined }
}

export function parseDictionaryInput(raw: unknown): DictionaryInput {
  const input = sanitizeDictionaryInput(raw)
  if (!input) throw new Error('Entries need a term between 1 and 80 characters.')
  return input
}

export function sanitizeSnippetInput(raw: unknown): SnippetInput | null {
  if (!isRecord(raw)) return null
  const trigger = typeof raw.trigger === 'string' ? raw.trigger.trim().replace(/\s+/g, ' ') : ''
  const text = typeof raw.text === 'string' ? raw.text.replace(/\r\n/g, '\n').replace(/^\s*\n|\s+$/g, '') : ''
  if (!trigger || trigger.length > 60 || !/[\p{L}\p{N}]/u.test(trigger)) return null
  if (!text.trim() || text.length > 2000) return null
  return { trigger, text }
}

export function parseSnippetInput(raw: unknown): SnippetInput {
  const input = sanitizeSnippetInput(raw)
  if (!input) throw new Error('A snippet needs a phrase (up to 60 characters) and the text to type (up to 2000).')
  return input
}

export function parseId(raw: unknown): string {
  if (typeof raw !== 'string' || !/^[0-9a-f-]{36}$/i.test(raw)) throw new Error('Invalid id.')
  return raw
}

export function parseOverlayUpdate(raw: unknown): OverlayUpdate {
  if (!isRecord(raw)) throw new Error('Invalid overlay update.')
  return {
    state: oneOf(raw.state, OVERLAY_STATES, 'hidden'),
    startedAt: typeof raw.startedAt === 'number' && Number.isFinite(raw.startedAt) ? raw.startedAt : undefined,
    preview: raw.preview === true,
    message: typeof raw.message === 'string' ? raw.message.slice(0, 40) : undefined,
    mode: raw.mode === 'ask' ? 'ask' : undefined
  }
}
