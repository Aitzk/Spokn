import { UiohookKey, uIOhook, type UiohookKeyboardEvent } from 'uiohook-napi'
import type { HotkeyMode } from '../../shared/types'

/**
 * System-wide hold-to-talk shortcuts (dictate and ask) using a low-level keyboard hook
 * (Electron's globalShortcut can't detect key release or a lone modifier).
 *
 * Behaviour:
 *  - All shortcut keys held  -> onPress
 *  - Any shortcut key released -> onRelease
 *  - Another key pressed while holding (e.g. Ctrl+C) -> onCancel, so normal
 *    shortcuts that share the modifier keep working.
 */

const FAMILY_CODES: Record<string, [left: number, right: number]> = {
  Ctrl: [UiohookKey.Ctrl, UiohookKey.CtrlRight],
  Alt: [UiohookKey.Alt, UiohookKey.AltRight],
  Shift: [UiohookKey.Shift, UiohookKey.ShiftRight],
  Win: [UiohookKey.Meta, UiohookKey.MetaRight]
}
const ALL_MODIFIER_CODES = new Set(Object.values(FAMILY_CODES).flat())

/** Key codes a modifier token matches: "Ctrl" -> both sides, "RCtrl" -> right only. */
function modifierCodes(token: string): number[] | null {
  if (FAMILY_CODES[token]) return [...FAMILY_CODES[token]]
  const family = FAMILY_CODES[token.slice(1)]
  if (!family) return null
  if (token[0] === 'L') return [family[0]]
  if (token[0] === 'R') return [family[1]]
  return null
}
const SYMBOLS: Record<string, keyof typeof UiohookKey> = {
  '`': 'Backquote',
  '-': 'Minus',
  '=': 'Equal',
  '[': 'BracketLeft',
  ']': 'BracketRight',
  '\\': 'Backslash',
  ';': 'Semicolon',
  "'": 'Quote',
  ',': 'Comma',
  '.': 'Period',
  '/': 'Slash',
  Up: 'ArrowUp',
  Down: 'ArrowDown',
  Left: 'ArrowLeft',
  Right: 'ArrowRight'
}

interface Parsed {
  /** One entry per modifier in the shortcut: the key codes that satisfy it. */
  modifiers: number[][]
  key: number | null
}

function parse(shortcut: string): Parsed | null {
  const modifiers: number[][] = []
  let key: number | null = null
  for (const part of shortcut.split('+')) {
    const codes = modifierCodes(part)
    if (codes) {
      modifiers.push(codes)
      continue
    }
    if (key !== null) return null
    const name = (SYMBOLS[part] ?? part) as keyof typeof UiohookKey
    const code = UiohookKey[name] as number | undefined
    if (typeof code !== 'number') return null
    key = code
  }
  return modifiers.length || key !== null ? { modifiers, key } : null
}
export interface HotkeyHandlers {
  onPress(mode: HotkeyMode): void
  onRelease(mode: HotkeyMode): void
  onCancel(mode: HotkeyMode): void
}

export type HotkeyBindings = Record<HotkeyMode, string>

let bindings: Array<{ mode: HotkeyMode; parsed: Parsed }> = []
let handlers: HotkeyHandlers | null = null
let started = false
let suppressedUntil = 0
const down = new Set<number>()
/** The binding currently held, if any. */
let active: { mode: HotkeyMode; parsed: Parsed } | null = null

function comboHeld(parsed: Parsed): boolean {
  if (!parsed.modifiers.every((codes) => codes.some((c) => down.has(c)))) return false
  // Any other modifier held (including the other side, e.g. Left Ctrl for a
  // Right Ctrl shortcut) means a different combo.
  const allowed = new Set(parsed.modifiers.flat())
  for (const c of down) if (ALL_MODIFIER_CODES.has(c) && !allowed.has(c)) return false
  return parsed.key === null ? true : down.has(parsed.key)
}

/** More keys, and side-specific keys (RCtrl over Ctrl), win when two shortcuts match. */
function specificity(parsed: Parsed): number {
  const keys = parsed.modifiers.length + (parsed.key === null ? 0 : 1)
  return keys * 10 - parsed.modifiers.flat().length
}

function isShortcutKey(parsed: Parsed, code: number): boolean {
  if (parsed.key === code) return true
  return parsed.modifiers.some((codes) => codes.includes(code))
}

/**
 * AltGr (Right Alt on many European keyboards) arrives as a fake Left Ctrl
 * press immediately followed by Right Alt. That Left Ctrl is dropped, so a
 * "Right Alt" shortcut works and AltGr doesn't count as Left Ctrl.
 */
const ALTGR_WINDOW_MS = 50
let leftCtrlDownAt = 0
let altGrHeld = false

function onKeyDown(e: UiohookKeyboardEvent): void {
  if (Date.now() < suppressedUntil) return
  if (e.keycode === UiohookKey.Ctrl) {
    // AltGr's own (repeated) fake Left Ctrl while it is held.
    if (altGrHeld) return
    if (!down.has(e.keycode)) leftCtrlDownAt = Date.now()
  }
  if (e.keycode === UiohookKey.AltRight && !down.has(e.keycode) && down.has(UiohookKey.Ctrl) && Date.now() - leftCtrlDownAt < ALTGR_WINDOW_MS) {
    down.delete(UiohookKey.Ctrl)
    altGrHeld = true
    // A Left Ctrl shortcut that the fake press just started is undone.
    if (active && active.parsed.modifiers.some((codes) => codes.includes(UiohookKey.Ctrl))) {
      const mode = active.mode
      active = null
      handlers?.onCancel(mode)
    }
  }
  const repeat = down.has(e.keycode)
  down.add(e.keycode)
  if (repeat) return
  if (active) {
    // Any other key while holding means the user is typing a normal shortcut.
    if (!isShortcutKey(active.parsed, e.keycode)) {
      const mode = active.mode
      active = null
      handlers?.onCancel(mode)
    }
    return
  }
  let best: (typeof bindings)[number] | null = null
  for (const b of bindings) {
    if (comboHeld(b.parsed) && (!best || specificity(b.parsed) > specificity(best.parsed))) best = b
  }
  if (best) {
    active = best
    handlers?.onPress(best.mode)
  }
}

function onKeyUp(e: UiohookKeyboardEvent): void {
  if (e.keycode === UiohookKey.AltRight) altGrHeld = false
  // The fake Left Ctrl's release: it was never counted as held.
  if (e.keycode === UiohookKey.Ctrl && !down.has(e.keycode)) return
  down.delete(e.keycode)
  if (Date.now() < suppressedUntil) return
  if (active && isShortcutKey(active.parsed, e.keycode)) {
    const mode = active.mode
    active = null
    handlers?.onRelease(mode)
  }
}

export function startHotkey(shortcuts: HotkeyBindings, h: HotkeyHandlers): void {
  handlers = h
  setHotkeys(shortcuts)
  if (started) return
  uIOhook.on('keydown', onKeyDown)
  uIOhook.on('keyup', onKeyUp)
  uIOhook.start()
  started = true
}

export function setHotkeys(shortcuts: HotkeyBindings): void {
  bindings = []
  for (const mode of ['dictate', 'ask'] as const) {
    const parsed = parse(shortcuts[mode])
    if (parsed) bindings.push({ mode, parsed })
    else console.warn(`[hotkey] Unsupported shortcut "${shortcuts[mode]}"`)
  }
  active = null
  down.clear()
  altGrHeld = false
}

export function stopHotkey(): void {
  if (!started) return
  uIOhook.removeAllListeners()
  uIOhook.stop()
  started = false
}

/** Ignore the hook's own synthetic keys for a moment so they can't trigger a shortcut. */
function suppress(ms: number): void {
  suppressedUntil = Date.now() + ms
  down.clear()
  active = null
}

/** True while any Ctrl/Alt/Shift/Win key is physically held. */
export function modifierHeld(): boolean {
  for (const c of down) if (ALL_MODIFIER_CODES.has(c)) return true
  return false
}

/** Copies the selection in the focused app with a simulated Ctrl+C. */
export function sendCopy(): void {
  suppress(400)
  uIOhook.keyTap(UiohookKey.C, [UiohookKey.Ctrl])
}

/**
 * Pastes into the focused app with a simulated Ctrl+V. The hook ignores its
 * own synthetic keys for a moment so the paste can't trigger dictation.
 */
export function sendPaste(): void {
  suppress(400)
  uIOhook.keyTap(UiohookKey.V, [UiohookKey.Ctrl])
}
