/**
 * Shortcut rules shared by the recorder (renderer), settings validation and the
 * global hotkey (main).
 *
 * Accepted forms:
 *  - one or more modifiers + a key   e.g. Ctrl+Shift+Space, Alt+D, RCtrl+`
 *  - a function key on its own       e.g. F8
 *  - modifiers only                  e.g. RCtrl or Ctrl+Win (popular for hold-to-talk)
 *
 * Modifiers can be side-specific (LCtrl / RCtrl ...) or match either side
 * (Ctrl). The recorder stores the exact side that was pressed.
 */

export type ModifierFamily = 'Ctrl' | 'Alt' | 'Shift' | 'Win'
export const FAMILIES: ModifierFamily[] = ['Ctrl', 'Alt', 'Shift', 'Win']

/** Every modifier token: either side ("Ctrl"), left only ("LCtrl"), right only ("RCtrl"). */
export const MODIFIERS = FAMILIES.flatMap((f) => [f, `L${f}`, `R${f}`])
export const isModifier = (token: string) => MODIFIERS.includes(token)

export function familyOf(token: string): ModifierFamily | null {
  if ((FAMILIES as string[]).includes(token)) return token as ModifierFamily
  const rest = token.slice(1)
  return /^[LR]/.test(token) && (FAMILIES as string[]).includes(rest) ? (rest as ModifierFamily) : null
}

/** KeyboardEvent.code of a modifier key -> side-specific token (e.g. ControlRight -> RCtrl). */
export const MODIFIER_CODE_TOKENS: Record<string, string> = {
  ControlLeft: 'LCtrl',
  ControlRight: 'RCtrl',
  AltLeft: 'LAlt',
  AltRight: 'RAlt',
  ShiftLeft: 'LShift',
  ShiftRight: 'RShift',
  MetaLeft: 'LWin',
  MetaRight: 'RWin'
}

/** Human-readable label for a shortcut part, e.g. RCtrl -> "Right Ctrl". */
export function tokenLabel(token: string): string {
  const family = familyOf(token)
  if (!family || family === token) return token
  return `${token[0] === 'L' ? 'Left' : 'Right'} ${family}`
}

export function formatShortcut(shortcut: string): string {
  return shortcut.split('+').map(tokenLabel).join(' + ')
}

const NAMED_KEYS: Record<string, string> = {
  Space: 'Space',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Insert: 'Insert',
  Delete: 'Delete',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right'
}
const KEY_NAMES = new Set(Object.values(NAMED_KEYS))
const FUNCTION_KEY = /^F([1-9]|1[0-9]|2[0-4])$/

/** Maps KeyboardEvent.code to an accelerator key name, or null if unsupported. */
export function keyFromCode(code: string): string | null {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3)
  if (/^Digit[0-9]$/.test(code)) return code.slice(5)
  if (/^Numpad[0-9]$/.test(code)) return code.slice(6)
  if (FUNCTION_KEY.test(code)) return code
  return NAMED_KEYS[code] ?? null
}

export const isFunctionKey = (key: string) => FUNCTION_KEY.test(key)

export function isValidShortcut(v: unknown): v is string {
  if (typeof v !== 'string' || v.length === 0 || v.length > 60) return false
  const parts = v.split('+')
  const last = parts[parts.length - 1]
  const mods = isModifier(last) ? parts : parts.slice(0, -1)
  if (!mods.every(isModifier)) return false
  // Each modifier family (Ctrl, Alt, ...) at most once.
  const families = mods.map(familyOf)
  if (new Set(families).size !== families.length) return false
  if (isModifier(last)) return mods.length >= 1
  const validKey = /^[A-Z0-9]$/.test(last) || FUNCTION_KEY.test(last) || KEY_NAMES.has(last)
  if (!validKey) return false
  return mods.length >= 1 || FUNCTION_KEY.test(last)
}

/** Builds an accelerator string with modifiers in canonical order (Ctrl, Alt, Shift, Win). */
export function buildShortcut(mods: Iterable<string>, key?: string): string {
  const ordered = [...new Set(mods)].sort(
    (a, b) => FAMILIES.indexOf(familyOf(a)!) - FAMILIES.indexOf(familyOf(b)!)
  )
  return key ? [...ordered, key].join('+') : ordered.join('+')
}
