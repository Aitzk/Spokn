import { UiohookKey, uIOhook, type UiohookKeyboardEvent } from 'uiohook-napi'

/**
 * System-wide hold-to-talk shortcut using a low-level keyboard hook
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
  onPress(): void
  onRelease(): void
  onCancel(): void
}

let parsed: Parsed | null = null
let handlers: HotkeyHandlers | null = null
let started = false
let suppressedUntil = 0
const down = new Set<number>()
let active = false

function comboHeld(): boolean {
  if (!parsed) return false
  if (!parsed.modifiers.every((codes) => codes.some((c) => down.has(c)))) return false
  // Any other modifier held (including the other side, e.g. Left Ctrl for a
  // Right Ctrl shortcut) means a different combo.
  const allowed = new Set(parsed.modifiers.flat())
  for (const c of down) if (ALL_MODIFIER_CODES.has(c) && !allowed.has(c)) return false
  return parsed.key === null ? true : down.has(parsed.key)
}

function isShortcutKey(code: number): boolean {
  if (!parsed) return false
  if (parsed.key === code) return true
  return parsed.modifiers.some((codes) => codes.includes(code))
}
function onKeyDown(e: UiohookKeyboardEvent): void {
  if (Date.now() < suppressedUntil) return
  const repeat = down.has(e.keycode)
  down.add(e.keycode)
  if (repeat) return
  if (active) {
    // Any other key while holding means the user is typing a normal shortcut.
    if (!isShortcutKey(e.keycode)) {
      active = false
      handlers?.onCancel()
    }
    return
  }
  if (comboHeld()) {
    active = true
    handlers?.onPress()
  }
}

function onKeyUp(e: UiohookKeyboardEvent): void {
  down.delete(e.keycode)
  if (Date.now() < suppressedUntil) return
  if (active && isShortcutKey(e.keycode)) {
    active = false
    handlers?.onRelease()
  }
}

export function startHotkey(shortcut: string, h: HotkeyHandlers): void {
  handlers = h
  setHotkey(shortcut)
  if (started) return
  uIOhook.on('keydown', onKeyDown)
  uIOhook.on('keyup', onKeyUp)
  uIOhook.start()
  started = true
}

export function setHotkey(shortcut: string): void {
  parsed = parse(shortcut)
  active = false
  down.clear()
  if (!parsed) console.warn(`[hotkey] Unsupported shortcut "${shortcut}"`)
}

export function stopHotkey(): void {
  if (!started) return
  uIOhook.removeAllListeners()
  uIOhook.stop()
  started = false
}

/**
 * Pastes into the focused app with a simulated Ctrl+V. The hook ignores its
 * own synthetic keys for a moment so the paste can't trigger dictation.
 */
export function sendPaste(): void {
  suppressedUntil = Date.now() + 400
  down.clear()
  active = false
  uIOhook.keyTap(UiohookKey.V, [UiohookKey.Ctrl])
}
