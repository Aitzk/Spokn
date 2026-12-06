import { Eye, FolderOpen, Monitor, Moon, RotateCcw, ShieldCheck, Sun, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { LanguageCode } from '../../../shared/types'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ShortcutRecorder } from '../components/ShortcutRecorder'
import { Button, PageHeader, Segmented, Select, Toggle } from '../components/ui'
import { formatShortcut } from '../../../shared/shortcut'
import { STYLE_HINTS, STYLE_OPTIONS } from '../lib/styles'
import { useAppState } from '../state/AppState'
import { useToast } from '../state/Toast'
import { ApiSection } from './settings/ApiSection'
import { AudioSection } from './settings/AudioSection'
import { SettingRow, SettingsSection } from './settings/SettingRow'
import { SETTINGS_SECTIONS, type SectionJump, type SettingsSectionId } from './settings/sections'

const LANGUAGES: Array<{ value: LanguageCode; label: string }> = [
  { value: 'auto', label: 'Detect automatically' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'it', label: 'Italian' },
  { value: 'pt', label: 'Portuguese' },
  { value: 'nl', label: 'Dutch' },
  { value: 'pl', label: 'Polish' },
  { value: 'tr', label: 'Turkish' },
  { value: 'ja', label: 'Japanese' },
  { value: 'zh', label: 'Chinese' }
]

/** Plays the overlay's states with clearly labelled simulated data. */
function useOverlayPreview() {
  const [running, setRunning] = useState(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  const run = useCallback(() => {
    setRunning(true)
    const startedAt = Date.now()
    const steps: Array<[number, () => void]> = [
      [0, () => void window.spokn.overlay.update({ state: 'recording', startedAt, preview: true })],
      [3400, () => void window.spokn.overlay.update({ state: 'processing', preview: true })],
      [5000, () => void window.spokn.overlay.update({ state: 'success', preview: true })],
      [6400, () => void window.spokn.overlay.update({ state: 'hidden' })],
      [6600, () => setRunning(false)]
    ]
    timers.current = steps.map(([ms, fn]) => setTimeout(fn, ms))
  }, [])

  useEffect(
    () => () => {
      if (timers.current.length) {
        timers.current.forEach(clearTimeout)
        void window.spokn.overlay.update({ state: 'hidden' })
      }
    },
    []
  )
  return { running, run }
}

export function SettingsPage({
  jump,
  onActiveSection
}: {
  /** Scroll request from the sidebar's settings tabs. */
  jump: SectionJump | null
  /** Reports the section currently in view so the sidebar can highlight it. */
  onActiveSection(id: SettingsSectionId): void
}) {
  const { settings, updateSettings, resetSettings, info, reloadAll, recording } = useAppState()
  const toast = useToast()
  const [confirm, setConfirm] = useState<'reset' | 'clear' | null>(null)
  const preview = useOverlayPreview()
  const jumping = useRef(false)

  // Report the section currently in view.
  useEffect(() => {
    const root = document.querySelector('main')
    if (!root) return
    const update = () => {
      if (jumping.current) return
      const atBottom = root.scrollTop + root.clientHeight >= root.scrollHeight - 4
      if (atBottom) return onActiveSection(SETTINGS_SECTIONS[SETTINGS_SECTIONS.length - 1].id)
      const line = root.getBoundingClientRect().top + 120
      let current: SettingsSectionId = SETTINGS_SECTIONS[0].id
      for (const s of SETTINGS_SECTIONS) {
        const el = document.getElementById(`settings-${s.id}`)
        if (el && el.getBoundingClientRect().top <= line) current = s.id
      }
      onActiveSection(current)
    }
    update()
    root.addEventListener('scroll', update, { passive: true })
    return () => root.removeEventListener('scroll', update)
  }, [onActiveSection])

  // Scroll to the section picked in the sidebar.
  useEffect(() => {
    if (!jump) return
    const el = document.getElementById(`settings-${jump.id}`)
    if (!el) return
    jumping.current = true
    onActiveSection(jump.id)
    el.scrollIntoView({ behavior: jump.n === 0 ? 'auto' : 'smooth', block: 'start' })
    const t = setTimeout(() => (jumping.current = false), 600)
    return () => clearTimeout(t)
  }, [jump, onActiveSection])

  if (!settings) return null
  const { general, dictation, privacy } = settings

  return (
    <div>
      <PageHeader title="Settings" description="Preferences are saved automatically and stored on this device." />

      <div className="flex flex-col gap-10">
        <SettingsSection id="general" title="General">
          <SettingRow
            title="Start with Windows"
            description={
              info?.isDev
                ? 'Launch Spokn quietly in the tray when you sign in. In development this registers the dev build.'
                : 'Launch Spokn quietly in the tray when you sign in.'
            }
          >
            <Toggle
              label="Start with Windows"
              checked={general.startWithWindows}
              onChange={(v) => void updateSettings({ general: { startWithWindows: v } })}
            />
          </SettingRow>
          <SettingRow
            title="Minimize to system tray"
            description="Closing the window keeps Spokn running in the tray. Quit from the tray menu."
          >
            <Toggle
              label="Minimize to system tray"
              checked={general.minimizeToTray}
              onChange={(v) => void updateSettings({ general: { minimizeToTray: v } })}
            />
          </SettingRow>
          <SettingRow title="Appearance" description="Dark is recommended. System follows your Windows theme.">
            <Segmented
              layoutId="appearance"
              size="sm"
              value={general.appearance}
              onChange={(appearance) => void updateSettings({ general: { appearance } })}
              options={[
                { value: 'dark', label: 'Dark', icon: Moon },
                { value: 'light', label: 'Light', icon: Sun },
                { value: 'system', label: 'System', icon: Monitor }
              ]}
            />
          </SettingRow>
          <SettingRow title="Reset settings" description="Restore every preference to its default. Your history, dictionary and API key are kept.">
            <Button size="sm" icon={RotateCcw} onClick={() => setConfirm('reset')}>
              Reset
            </Button>
          </SettingRow>
        </SettingsSection>

        <AudioSection />

        <SettingsSection
          id="dictation"
          title="Dictation"
          description="Hold your shortcut in any app, speak, and release. Spokn transcribes with Groq and types the text for you."
        >
          <SettingRow
            title="Dictation shortcut"
           
            align="start"
            description="Hold this anywhere in Windows to dictate and release to insert the text. Quick taps and combos like Ctrl+C are ignored."
          >
            <ShortcutRecorder
              value={dictation.shortcut}
              onChange={(shortcut) => {
                if (shortcut === dictation.askShortcut) {
                  toast.error('That key is already your Ask shortcut')
                  return
                }
                void updateSettings({ dictation: { shortcut } })
                toast.success(`Shortcut set to ${formatShortcut(shortcut)}`)
              }}
            />
          </SettingRow>
          <SettingRow
            title="Ask shortcut"
            align="start"
            description="Hold this and ask a question: the answer is typed where your cursor is. Select text first and say what to change, like “make this more formal”, and Spokn rewrites it."
          >
            <ShortcutRecorder
              value={dictation.askShortcut}
              onChange={(askShortcut) => {
                if (askShortcut === dictation.shortcut) {
                  toast.error('That key is already your dictation shortcut')
                  return
                }
                void updateSettings({ dictation: { askShortcut } })
                toast.success(`Ask shortcut set to ${formatShortcut(askShortcut)}`)
              }}
            />
          </SettingRow>
          <SettingRow
            title="Ask answers"
            description={
              dictation.askOutput === 'auto'
                ? 'Typed when you’re clicked into a text box. Otherwise the answer shows in a card and is copied.'
                : dictation.askOutput === 'insert'
                  ? 'Answers are always typed at your cursor, like dictation.'
                  : 'Answers always appear in a card above the pill and are copied, so you choose where to paste.'
            }
          >
            <Segmented
              layoutId="settings-ask-output"
              size="sm"
              value={dictation.askOutput}
              onChange={(askOutput) => void updateSettings({ dictation: { askOutput } })}
              options={[
                { value: 'auto', label: 'Automatic' },
                { value: 'insert', label: 'Always type' },
                { value: 'card', label: 'Always copy' }
              ]}
            />
          </SettingRow>
          <SettingRow title="Writing style" description={STYLE_HINTS[dictation.style]}>
            <Segmented
              layoutId="settings-style"
              size="sm"
              value={dictation.style}
              onChange={(style) => void updateSettings({ dictation: { style } })}
              options={STYLE_OPTIONS}
            />
          </SettingRow>
          <SettingRow
            title="Remove filler words"
            description={
              dictation.style === 'raw'
                ? 'Raw style always keeps every um and uh.'
                : 'Drop "um", "uh", "hmm" and stutters. Turn off to keep your thinking sounds.'
            }
          >
            <Toggle
              label="Remove filler words"
              checked={dictation.removeFillerWords}
              disabled={dictation.style === 'raw'}
              onChange={(v) => void updateSettings({ dictation: { removeFillerWords: v } })}
            />
          </SettingRow>
          <SettingRow title="Language" description="The language you speak. Auto-detect works well for most people.">
            <Select
              label="Language"
              className="w-[200px]"
              value={dictation.language}
              options={LANGUAGES}
              onChange={(language) => void updateSettings({ dictation: { language } })}
            />
          </SettingRow>
          <SettingRow title="Automatic text insertion" description="Paste the text where your cursor is. When off, the text is copied to the clipboard instead.">
            <Toggle
              label="Automatic text insertion"
              checked={dictation.autoInsert}
              onChange={(v) => void updateSettings({ dictation: { autoInsert: v } })}
            />
          </SettingRow>
          <SettingRow
            title="Recording overlay"
            description="A small indicator appears at the bottom of your screen while you dictate. Preview it with simulated audio."
          >
            <Button size="sm" icon={Eye} loading={preview.running} disabled={recording.active} onClick={preview.run}>
              Preview overlay
            </Button>
          </SettingRow>
        </SettingsSection>

        <ApiSection />

        <SettingsSection id="privacy" title="Privacy">
          <SettingRow title="Save transcription history" description="Keep a searchable copy of each dictation on this device.">
            <Toggle
              label="Save transcription history"
              checked={privacy.saveHistory}
              onChange={(v) => void updateSettings({ privacy: { saveHistory: v } })}
            />
          </SettingRow>
          <SettingRow
            title="Clear local data"
            description="Delete history, dictionary, preferences and the stored API key from this device."
          >
            <Button size="sm" variant="danger" icon={Trash2} onClick={() => setConfirm('clear')}>
              Clear data
            </Button>
          </SettingRow>
          <div className="flex gap-3 py-4">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={1.75} />
            <div className="min-w-0 flex-1 text-[12px] leading-relaxed text-muted">
              <p className="font-medium text-fg">How your data is handled</p>
              <p className="mt-1">
                Your history, dictionary and preferences are stored as files on this computer and never uploaded.
                Your API key is encrypted with Windows data protection.
              </p>
              <p className="mt-1.5">
                While you hold the shortcut, the audio you record is sent to Groq to be transcribed, and the
                transcript (with your dictionary terms) is sent to Groq for cleanup. Audio is never stored on
                this computer, and nothing is recorded or sent while Spokn is idle.
              </p>
              {info && (
                <p className="mt-2 flex items-center gap-1.5 text-faint">
                  <FolderOpen className="size-3.5" strokeWidth={1.75} />
                  <span data-selectable className="truncate font-mono text-[11px]">
                    {info.userDataPath}
                  </span>
                </p>
              )}
            </div>
          </div>
        </SettingsSection>

        <p className="tabular text-center text-[11.5px] text-faint">
          Spokn {info?.version} · Electron {info?.electron}
        </p>
      </div>

      <ConfirmDialog
        open={confirm === 'reset'}
        title="Reset all settings?"
        description="Every preference returns to its default value. Your history, dictionary and API key are not affected."
        confirmLabel="Reset settings"
        tone="primary"
        onConfirm={resetSettings}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'clear'}
        title="Clear all local data?"
        description="This permanently deletes your dictation history, dictionary, preferences and saved API key from this device. It can't be undone."
        confirmLabel="Delete everything"
        onConfirm={async () => {
          await window.spokn.app.clearAllData()
          await reloadAll()
          toast.success('All local data cleared')
        }}
        onClose={() => setConfirm(null)}
      />
    </div>
  )
}
