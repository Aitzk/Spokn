import { clipboard } from 'electron'
import { IPC } from '../../shared/ipc'
import type { DictationResult, DictationSource, HotkeyMode } from '../../shared/types'
import { applySnippets } from '../../shared/snippets'
import { dictionary, history, settings, snippets } from '../storage/stores'
import { getMainWindow } from '../windows/mainWindow'
import { hideOverlayAfter, updateOverlay } from '../windows/overlayWindow'
import { ask, cleanup, GroqError, transcribe, type AskTurn } from './groq'
import { getApiKey } from './secrets'
import { focusedKind, type FocusKind } from './focus'
import { modifierHeld, sendCopy, sendPaste, startHotkey } from './hotkey'

/**
 * Dictation pipeline:
 *   hold shortcut -> renderer records mic -> release -> audio sent here ->
 *   Groq transcription -> cleanup -> paste into the focused app -> history.
 *
 * Ask mode (second shortcut): the transcript is a question or an instruction.
 * The answer is typed at the cursor, or, when text was selected, the selection
 * is replaced with the edited version.
 */

const MIN_HOLD_MS = 300 // shorter presses are treated as an accidental tap
const OVERLAY_DELAY_MS = 150 // avoids flashing the pill on Ctrl+C and similar

let holding = false
let holdMode: HotkeyMode = 'dictate'
let holdStartedAt = 0
let overlayTimer: NodeJS.Timeout | null = null
let processing = false
/** Mode of the recording that was just released and is on its way to processDictation. */
let pendingMode: HotkeyMode = 'dictate'
/** Ask mode: the text that was selected when the key was released (null = none). */
let pendingSelection: Promise<string | null> = Promise.resolve(null)
/** Ask mode: whether a text box had focus when the key was released. */
let pendingFocus: Promise<FocusKind> = Promise.resolve('unknown')

/**
 * Recent Ask questions and answers, kept in memory only, so follow-up questions
 * work. Forgotten after 10 minutes without asking anything.
 */
const ASK_MEMORY_TURNS = 6
const ASK_MEMORY_MS = 10 * 60_000
let askMemory: AskTurn[] = []
let askMemoryAt = 0

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function command(action: 'start' | 'stop' | 'cancel'): void {
  getMainWindow()?.webContents.send(IPC.dictationCommand, action)
}

function clearOverlayTimer(): void {
  if (overlayTimer) clearTimeout(overlayTimer)
  overlayTimer = null
}

export function flashError(message: string, mode?: HotkeyMode): void {
  updateOverlay({ state: 'error', message, mode })
  hideOverlayAfter(2600)
}

async function onPress(mode: HotkeyMode): Promise<void> {
  if (processing || holding) return
  if (!getMainWindow()) return
  if (!(await getApiKey())) {
    flashError('Groq API key missing', mode)
    return
  }
  holding = true
  holdMode = mode
  holdStartedAt = Date.now()
  command('start')
  overlayTimer = setTimeout(() => {
    if (holding) updateOverlay({ state: 'recording', startedAt: holdStartedAt, mode: holdMode })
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
  pendingMode = holdMode
  if (holdMode === 'ask') {
    // Check focus first: the selection check briefly uses the clipboard and Ctrl+C.
    pendingFocus = focusedKind()
    pendingSelection = pendingFocus.then(() => captureSelection())
  } else {
    pendingSelection = Promise.resolve(null)
  }
  updateOverlay({ state: 'processing', mode: holdMode })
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
  const d = settings.get().dictation
  startHotkey(
    { dictate: d.shortcut, ask: d.askShortcut },
    {
      onPress: (mode) => void onPress(mode),
      onRelease,
      onCancel
    }
  )
}

/** Called by the renderer when the microphone could not be started. */
export function reportRecordingFailure(message: string): void {
  holding = false
  clearOverlayTimer()
  flashError(message)
}

/**
 * Reads the selected text in the focused app: put a marker on the clipboard,
 * press Ctrl+C, and see whether it was replaced. The user's clipboard is put back.
 */
async function captureSelection(): Promise<string | null> {
  // Wait for the user to let go of every modifier, or Ctrl+C becomes e.g. Ctrl+Alt+C.
  for (let i = 0; i < 20 && modifierHeld(); i++) await sleep(20)
  const previous = await clipboard.read().catch(() => null)
  const marker = `spokn-selection-${Date.now()}-${Math.random()}`
  try {
    await clipboard.writeText(marker)
    sendCopy()
    let copied = marker
    for (let i = 0; i < 12; i++) {
      await sleep(25)
      copied = await clipboard.readText()
      if (copied !== marker) break
    }
    if (copied === marker || !copied.trim()) return null
    // Editors like VS Code copy the whole current line when nothing is selected.
    if (/\n$/.test(copied) && copied.indexOf('\n') === copied.length - 1) return null
    return copied
  } catch {
    return null
  } finally {
    try {
      if (previous?.length) await clipboard.write(previous)
      else await clipboard.clear()
    } catch {
      // Best-effort.
    }
  }
}

async function insertText(text: string): Promise<boolean> {
  const previous = await clipboard.read().catch(() => null)
  await clipboard.writeText(text)
  // Give the clipboard a moment, paste, then put the user's clipboard back.
  await sleep(60)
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

/** How long the answer card stays up: enough time to read it. */
function readingTimeMs(text: string): number {
  const words = text.trim().split(/\s+/).length
  return Math.min(25_000, Math.max(6000, 2500 + words * 300))
}

export async function processDictation(
  audio: Uint8Array,
  mimeType: string,
  durationMs: number,
  source: DictationSource
): Promise<DictationResult> {
  if (processing) throw new Error('Already processing a dictation.')
  processing = true
  const mode: HotkeyMode = source === 'hotkey' ? pendingMode : 'dictate'
  pendingMode = 'dictate'
  updateOverlay({ state: 'processing', mode })
  try {
    const s = settings.get()
    const vocab = dictionary.list()
    const raw = await transcribe(audio, mimeType, s, vocab)
    if (!raw || /^[\s.,!?]*$/.test(raw)) {
      flashError('Didn’t catch that, try again', mode)
      return { text: '', inserted: false, saved: false }
    }
    if (mode === 'ask') return await processAsk(raw, durationMs)

    const userSnippets = snippets.list()
    const cleaned = await cleanup(raw, s, vocab, userSnippets.map((x) => x.trigger))
    // Snippets go last, so their text is typed exactly as written in every style.
    const text = applySnippets(cleaned, userSnippets)

    let inserted = false
    if (source === 'hotkey' && s.dictation.autoInsert) {
      inserted = await insertText(text)
    } else {
      await clipboard.writeText(text)
    }

    const entry = history.add({ text, rawText: raw !== text ? raw : undefined, durationMs })
    getMainWindow()?.webContents.send(IPC.historyChanged, history.list())

    updateOverlay({ state: 'success', message: inserted ? 'Text inserted' : 'Copied to clipboard' })
    hideOverlayAfter(1300)
    return { text, inserted, saved: entry !== null }
  } catch (error) {
    const message = error instanceof GroqError ? error.message : 'Something went wrong'
    if (!(error instanceof GroqError)) console.error('[dictation]', error)
    flashError(message, mode)
    throw new Error(message)
  } finally {
    processing = false
  }
}

async function processAsk(question: string, durationMs: number): Promise<DictationResult> {
  const s = settings.get()
  const selection = await pendingSelection
  const focus = await pendingFocus
  pendingSelection = Promise.resolve(null)
  pendingFocus = Promise.resolve('unknown')
  if (Date.now() - askMemoryAt > ASK_MEMORY_MS) askMemory = []
  // Edits of selected text stand alone; questions carry the recent conversation.
  const answer = await ask(question.trim(), selection, s, selection === null ? askMemory : [])
  if (selection === null) {
    askMemory = [...askMemory, { question: question.trim(), answer }].slice(-ASK_MEMORY_TURNS)
    askMemoryAt = Date.now()
  }

  let inserted = false
  // Replacing a selection always types. Otherwise follow the setting; "auto"
  // only shows the card when Windows says no text box has focus.
  const output = s.dictation.askOutput
  const type = selection !== null || output === 'insert' || (output === 'auto' && focus !== 'other')
  if (type) {
    // With a selection, pasting replaces it with the edited text.
    inserted = await insertText(answer)
    updateOverlay({ state: 'success', mode: 'ask', message: selection !== null ? 'Text edited' : 'Answer typed' })
    hideOverlayAfter(1300)
  } else {
    await clipboard.writeText(answer)
    updateOverlay({ state: 'answer', mode: 'ask', question: question.trim(), answer })
    hideOverlayAfter(readingTimeMs(answer))
  }

  const entry = history.add({
    text: answer,
    durationMs,
    kind: 'ask',
    question: question.trim(),
    edited: selection !== null || undefined
  })
  getMainWindow()?.webContents.send(IPC.historyChanged, history.list())
  return { text: answer, inserted, saved: entry !== null }
}
