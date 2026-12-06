/**
 * Types and constants shared by the main process, preload script and renderer.
 * This file must stay free of runtime dependencies on Node or the DOM.
 */

export type Appearance = 'dark' | 'light' | 'system'

export type LanguageCode =
  | 'auto'
  | 'en'
  | 'es'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt'
  | 'nl'
  | 'pl'
  | 'tr'
  | 'ja'
  | 'zh'

/**
 * How dictated text is formatted:
 *  - polished: proper capitalization, punctuation and grammar
 *  - casual:   capital at the start of sentences, no commas or periods, texting style
 *  - raw:      just the spoken words: lowercase, no punctuation, no cleanup
 */
export type WritingStyle = 'polished' | 'casual' | 'raw'

/**
 * Where Ask answers go:
 *  - auto:   typed when you're in a text box, otherwise shown in a card and copied
 *  - insert: always typed at the cursor
 *  - card:   always shown in a card and copied
 */
export type AskOutput = 'auto' | 'insert' | 'card'

/** The two things a held shortcut can do. */
export type HotkeyMode = 'dictate' | 'ask'

export interface Settings {
  general: {
    startWithWindows: boolean
    minimizeToTray: boolean
    appearance: Appearance
  }
  audio: {
    /** MediaDeviceInfo.deviceId, or 'default' for the system default input. */
    microphoneId: string
  }
  dictation: {
    /** Accelerator string, e.g. "Ctrl+Shift+Space". */
    shortcut: string
    language: LanguageCode
    style: WritingStyle
    /** Remove um, uh and similar sounds (Polished and Casual; Raw always keeps them). */
    removeFillerWords: boolean
    autoInsert: boolean
    /** Hold to ask a question or edit selected text, e.g. "RCtrl". */
    askShortcut: string
    /** Where Ask answers go: typed at the cursor, or shown in a card and copied. */
    askOutput: AskOutput
  }
  privacy: {
    saveHistory: boolean
  }
}

export const DEFAULT_SETTINGS: Settings = {
  general: {
    startWithWindows: false,
    minimizeToTray: true,
    appearance: 'dark'
  },
  audio: {
    microphoneId: 'default'
  },
  dictation: {
    shortcut: 'Ctrl+Shift+Space',
    language: 'auto',
    style: 'polished',
    removeFillerWords: true,
    autoInsert: true,
    askShortcut: 'RCtrl',
    askOutput: 'auto'
  },
  privacy: {
    saveHistory: true
  }
}

export type SettingsPatch = {
  [K in keyof Settings]?: Partial<Settings[K]>
}

export interface HistoryEntry {
  id: string
  text: string
  /** Raw transcript before AI cleanup, when available. */
  rawText?: string
  wordCount: number
  /** Recording length in milliseconds. */
  durationMs: number
  /** ISO timestamp. */
  createdAt: string
  /** Name of the app the text was inserted into, when known. */
  targetApp?: string
  /** 'ask' for Ask mode answers; missing means a normal dictation. */
  kind?: 'dictation' | 'ask'
  /** Ask mode: the spoken question or instruction. */
  question?: string
  /** Ask mode: true when selected text was edited. */
  edited?: boolean
}

export type DictionaryKind = 'word' | 'name' | 'term'

export interface DictionaryEntry {
  id: string
  term: string
  kind: DictionaryKind
  /** Optional pronunciation hint or note, e.g. "pronounced 'sue-sur-ah'". */
  note?: string
  createdAt: string
  updatedAt: string
}

/** Say a short phrase ("my email"), Spokn types the full text. */
export interface Snippet {
  id: string
  /** What you say, e.g. "my email". Matched ignoring case and punctuation. */
  trigger: string
  /** What Spokn types instead, exactly as written (may be several lines). */
  text: string
  createdAt: string
  updatedAt: string
}

export interface SnippetInput {
  trigger: string
  text: string
}

export interface DictionaryInput {
  term: string
  kind: DictionaryKind
  note?: string
}

export interface ApiKeyStatus {
  configured: boolean
  /** Masked representation such as "gsk_••••••••3f9a". Never the real key. */
  masked: string | null
  /** False when the OS cannot encrypt secrets (key cannot be stored). */
  encryptionAvailable: boolean
}

export type ConnectionResult =
  | { status: 'connected'; checkedAt: string; modelCount: number }
  | { status: 'invalid-key'; checkedAt: string; message: string }
  | { status: 'error'; checkedAt: string; message: string }
  | { status: 'not-configured'; checkedAt: string }

export type MicPermission = 'granted' | 'denied' | 'restricted' | 'not-determined' | 'unknown'

export type OverlayState = 'hidden' | 'recording' | 'processing' | 'success' | 'error' | 'answer'

export interface OverlayUpdate {
  state: OverlayState
  /** Recording start time (epoch ms) so the overlay can render elapsed time. */
  startedAt?: number
  /** True when the overlay shows simulated data for design review. */
  preview?: boolean
  message?: string
  /** Ask mode changes the pill's look (sparkle, "Thinking"). */
  mode?: HotkeyMode
  /** Ask mode answer card: the question asked. */
  question?: string
  /** Ask mode answer card: the answer (also copied to the clipboard). */
  answer?: string
}

export interface AppInfo {
  name: string
  version: string
  platform: string
  electron: string
  userDataPath: string
  isDev: boolean
}

export type PageId = 'overview' | 'history' | 'dictionary' | 'snippets' | 'settings'

export type DictationSource = 'hotkey' | 'manual'

export interface DictationResult {
  text: string
  /** True when the text was pasted into the focused app. */
  inserted: boolean
  /** True when the entry was saved to history. */
  saved: boolean
}

export type DictationCommand = 'start' | 'stop' | 'cancel'

export const GROQ_KEYS_URL = 'https://console.groq.com/keys'

/** The API surface exposed to the renderer as `window.spokn`. */
export interface SpoknApi {
  window: {
    minimize(): Promise<void>
    toggleMaximize(): Promise<void>
    close(): Promise<void>
    isMaximized(): Promise<boolean>
    onMaximizedChange(cb: (maximized: boolean) => void): () => void
  }
  app: {
    getInfo(): Promise<AppInfo>
    onNavigate(cb: (page: PageId) => void): () => void
    openGroqKeysPage(): Promise<void>
    openMicrophonePrivacySettings(): Promise<void>
    copyText(text: string): Promise<void>
    clearAllData(): Promise<void>
  }
  settings: {
    get(): Promise<Settings>
    update(patch: SettingsPatch): Promise<Settings>
    reset(): Promise<Settings>
  }
  history: {
    list(): Promise<HistoryEntry[]>
    remove(id: string): Promise<HistoryEntry[]>
    clear(): Promise<HistoryEntry[]>
    onChanged(cb: (entries: HistoryEntry[]) => void): () => void
  }
  dictation: {
    submit(audio: Uint8Array, mimeType: string, durationMs: number, source: DictationSource): Promise<DictationResult>
    reportFailure(message: string): Promise<void>
    onCommand(cb: (command: DictationCommand) => void): () => void
  }
  dictionary: {
    list(): Promise<DictionaryEntry[]>
    add(input: DictionaryInput): Promise<DictionaryEntry[]>
    update(id: string, input: DictionaryInput): Promise<DictionaryEntry[]>
    remove(id: string): Promise<DictionaryEntry[]>
  }
  snippets: {
    list(): Promise<Snippet[]>
    add(input: SnippetInput): Promise<Snippet[]>
    update(id: string, input: SnippetInput): Promise<Snippet[]>
    remove(id: string): Promise<Snippet[]>
  }
  apiKey: {
    status(): Promise<ApiKeyStatus>
    save(key: string): Promise<ApiKeyStatus>
    remove(): Promise<ApiKeyStatus>
    testConnection(): Promise<ConnectionResult>
  }
  microphone: {
    permission(): Promise<MicPermission>
  }
  overlay: {
    update(update: OverlayUpdate): Promise<void>
    /** Fire-and-forget amplitude stream, values 0..1. */
    sendLevel(level: number): void
  }
}

/** API exposed to the overlay window as `window.spoknOverlay`. */
export interface SpoknOverlayApi {
  onUpdate(cb: (update: OverlayUpdate) => void): () => void
  onLevel(cb: (level: number) => void): () => void
}
