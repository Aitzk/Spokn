import type { DictionaryEntry, LanguageCode, WritingStyle } from '../../shared/types'

/**
 * Service contracts for the dictation pipeline. Phase 1 defines the shapes only;
 * implementations arrive in the next phases. Keeping them here lets the
 * pipeline be wired up without touching the UI.
 *
 *   shortcut ─► AudioRecorder ─► TranscriptionService ─► TextCleanupService ─► TextInsertionService
 *                    │                                                          │
 *                    └──── amplitude ─► overlay waveform                        └──► history
 */

export interface RecordedAudio {
  /** Encoded audio (webm/opus from MediaRecorder). */
  data: Uint8Array
  mimeType: string
  durationMs: number
}

/** Captures microphone audio. Runs in a renderer (MediaRecorder) and streams levels. */
export interface AudioRecorder {
  start(deviceId: string): Promise<void>
  stop(): Promise<RecordedAudio>
  cancel(): void
  onLevel(cb: (level: number) => void): () => void
}

export interface TranscriptionOptions {
  language: LanguageCode
  /** Vocabulary hints passed as the Whisper prompt. */
  vocabulary: DictionaryEntry[]
}

/** Converts speech to raw text (Groq Whisper). */
export interface TranscriptionService {
  transcribe(audio: RecordedAudio, options: TranscriptionOptions): Promise<string>
}

export interface CleanupOptions {
  style: WritingStyle
  removeFillerWords: boolean
  vocabulary: DictionaryEntry[]
}

/** Polishes a raw transcript into well-formed text (Groq chat completion). */
export interface TextCleanupService {
  cleanup(raw: string, options: CleanupOptions): Promise<string>
}

/** Inserts text into the focused application (clipboard + simulated paste on Windows). */
export interface TextInsertionService {
  insert(text: string): Promise<{ inserted: boolean; targetApp?: string }>
}
