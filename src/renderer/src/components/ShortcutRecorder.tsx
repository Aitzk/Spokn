import { useEffect, useRef, useState } from 'react'
import { buildShortcut, isFunctionKey, keyFromCode, MODIFIER_CODE_TOKENS, tokenLabel } from '../../../shared/shortcut'
import { cn } from '../lib/utils'
import { Kbd, Shortcut } from './ui'

/**
 * Click, then press a shortcut. Records the exact side of each modifier
 * (Right Ctrl is stored as RCtrl and won't fire on Left Ctrl). Accepts
 * modifier(s) + key, a function key on its own, or modifiers pressed and
 * released on their own (e.g. Right Ctrl). Esc cancels.
 */
export function ShortcutRecorder({ value, onChange }: { value: string; onChange(value: string): void }) {
  const [recording, setRecording] = useState(false)
  const [held, setHeld] = useState<string[]>([])
  const [hint, setHint] = useState<string | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  // Releasing Space/Enter after capturing a shortcut would "click" the button
  // again and restart recording, so keyboard clicks right after finishing are ignored.
  const finishedAt = useRef(0)

  useEffect(() => {
    if (!recording) return
    const down = new Set<string>() // side-specific modifier tokens currently held
    let peak = new Set<string>() // every modifier pressed during this attempt
    let done = false
    let lastLeftCtrlAt = -Infinity

    const finish = (shortcut: string | null) => {
      done = true
      finishedAt.current = Date.now()
      setRecording(false)
      setHeld([])
      buttonRef.current?.blur()
      if (shortcut) onChangeRef.current(shortcut)
    }
    const showHeld = () => setHeld(buildShortcut(down).split('+').filter(Boolean))

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (done || e.repeat) return
      if (e.code === 'Escape') return finish(null)

      const modToken = MODIFIER_CODE_TOKENS[e.code]
      if (modToken === 'LCtrl') lastLeftCtrlAt = e.timeStamp
      // AltGr (Right Alt on many European keyboards): Windows sends a fake Left
      // Ctrl right before it. Drop that Left Ctrl so the shortcut is just Right Alt.
      if (
        modToken === 'RAlt' &&
        down.has('LCtrl') &&
        (e.getModifierState('AltGraph') || e.timeStamp - lastLeftCtrlAt < 50)
      ) {
        down.delete('LCtrl')
        peak.delete('LCtrl')
      }
      if (modToken) {
        down.add(modToken)
        peak.add(modToken)
        setHint(null)
        showHeld()
        return
      }

      const key = keyFromCode(e.code)
      if (!key) {
        setHint('That key isn’t supported. Try a letter, number, symbol, F-key or Space.')
        return
      }
      if (down.size === 0 && !isFunctionKey(key)) {
        setHint('Hold Ctrl, Alt, Shift or Win with that key, or use an F-key on its own.')
        return
      }
      finish(buildShortcut(down, key))
    }

    const onKeyUp = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (done) return
      const modToken = MODIFIER_CODE_TOKENS[e.code]
      if (!modToken) return
      // The fake Left Ctrl from AltGr was already dropped; its release changes nothing.
      if (!down.has(modToken)) return
      down.delete(modToken)
      showHeld()
      // All modifiers released without another key: a modifier-only shortcut.
      if (down.size === 0 && peak.size > 0) {
        const shortcut = buildShortcut(peak)
        peak = new Set()
        finish(shortcut)
      }
    }

    const cancel = () => finish(null)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('blur', cancel)
    }
  }, [recording])

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        ref={buttonRef}
        onClick={(e) => {
          if (e.detail === 0 && Date.now() - finishedAt.current < 1000) return
          setHeld([])
          setHint(null)
          setRecording((r) => !r)
        }}
        className={cn(
          'flex h-8 min-w-[150px] items-center justify-center gap-1 rounded-md border px-2 transition-[border-color,box-shadow]',
          recording
            ? 'border-accent/50 bg-surface-2 ring-[3px] ring-accent/12'
            : 'border-line bg-app/60 hover:border-line-strong'
        )}
        aria-label="Change shortcut"
        title={recording ? undefined : 'Click to change'}
      >
        {recording ? (
          held.length ? (
            held.map((k) => <Kbd key={k}>{tokenLabel(k)}</Kbd>)
          ) : (
            <span className="text-[12px] text-muted">Press keys...</span>
          )
        ) : (
          <Shortcut value={value} />
        )}
      </button>
      {recording ? (
        <span className={cn('max-w-[260px] text-right text-[11px]', hint ? 'text-warning' : 'text-muted')}>
          {hint ?? 'Press your shortcut. Esc to cancel.'}
        </span>
      ) : (
        <span className="text-[11px] text-faint">Click to change</span>
      )}
    </div>
  )
}
