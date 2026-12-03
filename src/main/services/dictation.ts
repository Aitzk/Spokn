import { clipboard } from 'electron'
import { IPC } from '../../shared/ipc'
import type { DictationResult, DictationSource } from '../../shared/types'
import { dictionary, history, settings } from '../storage/stores'
import { getMainWindow } from '../windows/mainWindow'
import { updateOverlay } from '../windows/overlayWindow'
import { cleanup, GroqError, transcribe } from './groq'
import { getApiKey } from './secrets'
import { sendPaste, startHotkey } from './hotkey'

/**
 * Dictation pipeline:
 *   hold shortcut -> renderer records mic -> release -> audio sent here ->
 *   Groq transcription -> cleanup -> paste into the focused app -> history.
 */

const MIN_HOLD_MS = 300 // shorter presses are treated as an accidental tap
const OVERLAY_DELAY_MS = 150 // avoids flashing the pill on Ctrl+C and similar

let holding = false
let holdStartedAt = 0
let overlayTimer: NodeJS.Timeout | null = null
let processing = false

function command(action: 'start' | 'stop' | 'cancel'): void {
  getMainWindow()?.webContents.send(IPC.dictationCommand, action)
}

function clearOverlayTimer(): void {
  if (overlayTimer) clearTimeout(overlayTimer)
  overlayTimer = null
}

export function flashError(message: string): void {
  updateOverlay({ state: 'error', message })
  setTimeout(() => updateOverlay({ state: 'hidden' }), 2600)
}

async function onPress(): Promise<void> {
  if (processing || holding) return
  if (!getMainWindow()) return
  if (!(await getApiKey())) {
    flashError('Groq API key missing')
    return
  }
  holding = true
  holdStartedAt = Date.now()
  command('start')
  overlayTimer = setTimeout(() => {
    if (holding) updateOverlay({ state: 'recording', startedAt: holdStartedAt })
  }, OVERLAY_DELAY_MS)
}

function onRelease(): void {
  if (!holding) return
  holding = false
  clearOverlayTimer()
  if (Date.now() - holdStartedAt < MIN_HOLD_MS) {
    command('cancel')
    updateOverlay({ state: 'hidden' })
    return
  }
  updateOverlay({ state: 'processing' })
  command('stop')
}

function onCancel(): void {
  if (!holding) return
  holding = false
  clearOverlayTimer()
  command('cancel')
  updateOverlay({ state: 'hidden' })
}

export function startDictationHotkey(): void {
  startHotkey(settings.get().dictation.shortcut, {
    onPress: () => void onPress(),
    onRelease,
    onCancel
  })
}

/** Called by the renderer when the microphone could not be started. */
export function reportRecordingFailure(message: string): void {
  holding = false
  clearOverlayTimer()
  flashError(message)
}

async function insertText(text: string): Promise<boolean> {
  const previous = await clipboard.read().catch(() => null)
  await clipboard.writeText(text)
  // Give the clipboard a moment, paste, then put the user's clipboard back.
  await new Promise((r) => setTimeout(r, 60))
  sendPaste()
  setTimeout(async () => {
    try {
      if (previous?.length && (await clipboard.readText()) === text) await clipboard.write(previous)
    } catch {
      // Restoring the old clipboard is best-effort.
    }
  }, 800)
  return true
}

export async function processDictation(
  audio: Uint8Array,
  mimeType: string,
  durationMs: number,
  source: DictationSource
): Promise<DictationResult> {
  if (processing) throw new Error('Already processing a dictation.')
  processing = true
  updateOverlay({ state: 'processing' })
  try {
    const s = settings.get()
    const vocab = dictionary.list()
    const raw = await transcribe(audio, mimeType, s, vocab)
    if (!raw || /^[\s.,!?]*$/.test(raw)) {
      flashError('Didn’t catch that, try again')
      return { text: '', inserted: false, saved: false }
    }
    const text = await cleanup(raw, s, vocab)

    let inserted = false
    if (source === 'hotkey' && s.dictation.autoInsert) {
      inserted = await insertText(text)
    } else {
      await clipboard.writeText(text)
    }

    const entry = history.add({ text, rawText: raw !== text ? raw : undefined, durationMs })
    getMainWindow()?.webContents.send(IPC.historyChanged, history.list())

    updateOverlay({ state: 'success', message: inserted ? 'Text inserted' : 'Copied to clipboard' })
    setTimeout(() => updateOverlay({ state: 'hidden' }), 1300)
    return { text, inserted, saved: entry !== null }
  } catch (error) {
    const message = error instanceof GroqError ? error.message : 'Something went wrong'
    if (!(error instanceof GroqError)) console.error('[dictation]', error)
    flashError(message)
    throw new Error(message)
  } finally {
    processing = false
  }
}
