import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type {
  ApiKeyStatus,
  AppInfo,
  DictationResult,
  DictationSource,
  DictionaryEntry,
  Snippet,
  HistoryEntry,
  MicPermission,
  Settings,
  SettingsPatch
} from '../../../shared/types'
import { errorMessage } from '../lib/utils'
import { listInputDevices, MicrophoneMonitor, type AudioInputDevice } from '../services/microphone'
import { useToast } from './Toast'

/**
 * Central renderer state. Everything persistent lives in the main process;
 * this context mirrors it and exposes actions that go through window.spokn.
 */

export interface RecordingState {
  active: boolean
  /** Waiting for Groq to transcribe and clean up. */
  processing: boolean
  startedAt: number | null
  source: DictationSource | null
  /** Result of the last finished dictation. */
  lastResult: DictationResult | null
  error: string | null
}

interface AppStateValue {
  loading: boolean
  loadError: string | null
  info: AppInfo | null
  settings: Settings | null
  updateSettings(patch: SettingsPatch): Promise<void>
  resetSettings(): Promise<void>
  history: HistoryEntry[]
  removeHistory(id: string): Promise<void>
  clearHistory(): Promise<void>
  dictionary: DictionaryEntry[]
  setDictionary(entries: DictionaryEntry[]): void
  snippets: Snippet[]
  setSnippets(entries: Snippet[]): void
  apiKey: ApiKeyStatus | null
  setApiKey(status: ApiKeyStatus): void
  mic: { permission: MicPermission; devices: AudioInputDevice[] }
  refreshMic(): Promise<void>
  recorder: MicrophoneMonitor
  recording: RecordingState
  startRecording(): Promise<void>
  stopRecording(): Promise<void>
  dismissCapture(): void
  reloadAll(): Promise<void>
}

const AppStateContext = createContext<AppStateValue | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [dictionary, setDictionary] = useState<DictionaryEntry[]>([])
  const [snippets, setSnippets] = useState<Snippet[]>([])
  const [apiKey, setApiKey] = useState<ApiKeyStatus | null>(null)
  const [mic, setMic] = useState<{ permission: MicPermission; devices: AudioInputDevice[] }>({
    permission: 'unknown',
    devices: []
  })
  const recorder = useRef(new MicrophoneMonitor()).current
  const [recording, setRecording] = useState<RecordingState>({
    active: false,
    processing: false,
    startedAt: null,
    source: null,
    lastResult: null,
    error: null
  })

  const refreshMic = useCallback(async () => {
    const [permission, devices] = await Promise.all([
      window.spokn.microphone.permission().catch(() => 'unknown' as const),
      listInputDevices().catch(() => [])
    ])
    setMic({ permission, devices })
  }, [])

  const reloadAll = useCallback(async () => {
    try {
      const [i, s, h, d, k, sn] = await Promise.all([
        window.spokn.app.getInfo(),
        window.spokn.settings.get(),
        window.spokn.history.list(),
        window.spokn.dictionary.list(),
        window.spokn.apiKey.status(),
        window.spokn.snippets.list()
      ])
      setInfo(i)
      setSettings(s)
      setHistory(h)
      setDictionary(d)
      setSnippets(sn)
      setApiKey(k)
      setLoadError(null)
    } catch (error) {
      setLoadError(errorMessage(error))
    } finally {
      setLoading(false)
    }
    void refreshMic()
  }, [refreshMic])

  useEffect(() => {
    void reloadAll()
    const onChange = () => void refreshMic()
    navigator.mediaDevices?.addEventListener('devicechange', onChange)
    window.addEventListener('focus', onChange)
    return () => {
      navigator.mediaDevices?.removeEventListener('devicechange', onChange)
      window.removeEventListener('focus', onChange)
    }
  }, [reloadAll, refreshMic])

  const updateSettings = useCallback(
    async (patch: SettingsPatch) => {
      try {
        setSettings(await window.spokn.settings.update(patch))
      } catch (error) {
        toast.error(errorMessage(error))
      }
    },
    [toast]
  )

  const resetSettings = useCallback(async () => {
    setSettings(await window.spokn.settings.reset())
    toast.success('Settings restored to defaults')
  }, [toast])

  const removeHistory = useCallback(async (id: string) => {
    setHistory(await window.spokn.history.remove(id))
  }, [])

  const clearHistory = useCallback(async () => {
    setHistory(await window.spokn.history.clear())
  }, [])

  // ---- Dictation: record mic -> main process transcribes, cleans up, inserts ----
  const levelUnsub = useRef<(() => void) | null>(null)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const sessionRef = useRef<{ startedAt: number; source: DictationSource } | null>(null)
  // Loudest input level in the current session; near-silent recordings are not
  // sent, because Whisper tends to invent text ("Thank you.") from silence.
  const peakRef = useRef(0)

  const releaseMic = useCallback(() => {
    levelUnsub.current?.()
    levelUnsub.current = null
    recorder.stop()
  }, [recorder])

  const beginSession = useCallback(
    async (source: DictationSource) => {
      const s = settingsRef.current
      if (!s || sessionRef.current) return
      const startedAt = Date.now()
      sessionRef.current = { startedAt, source }
      try {
        await recorder.start(s.audio.microphoneId)
        recorder.record()
      } catch (error) {
        sessionRef.current = null
        releaseMic()
        const message = errorMessage(error)
        setRecording((r) => ({ ...r, active: false, error: message }))
        if (source === 'hotkey') void window.spokn.dictation.reportFailure('Microphone unavailable')
        void refreshMic()
        return
      }
      // A cancel/stop may have arrived while the mic was opening.
      if (sessionRef.current?.startedAt !== startedAt) {
        releaseMic()
        return
      }
      setRecording({ active: true, processing: false, startedAt, source, lastResult: null, error: null })
      if (source === 'manual') void window.spokn.overlay.update({ state: 'recording', startedAt })
      // Forward real amplitude to the overlay at ~30 fps.
      let last = 0
      peakRef.current = 0
      levelUnsub.current = recorder.levels.subscribe((level) => {
        peakRef.current = Math.max(peakRef.current, level)
        const now = performance.now()
        if (now - last > 33) {
          last = now
          window.spokn.overlay.sendLevel(level)
        }
      })
    },
    [recorder, releaseMic, refreshMic]
  )

  const finishSession = useCallback(async () => {
    const session = sessionRef.current
    if (!session) return
    sessionRef.current = null
    const durationMs = Date.now() - session.startedAt
    const blob = recorder.active ? await recorder.finishRecording() : null
    releaseMic()
    if (!blob) {
      setRecording((r) => ({ ...r, active: false, startedAt: null }))
      if (session.source === 'hotkey') void window.spokn.dictation.reportFailure('Nothing was recorded')
      else void window.spokn.overlay.update({ state: 'hidden' })
      return
    }
    if (peakRef.current < 0.12) {
      const message = 'Didn’t hear anything. Check your microphone.'
      setRecording((r) => ({ ...r, active: false, startedAt: null, error: message }))
      void window.spokn.dictation.reportFailure('Didn’t hear anything')
      return
    }
    setRecording((r) => ({ ...r, active: false, processing: true, startedAt: null }))
    try {
      const audio = new Uint8Array(await blob.arrayBuffer())
      const result = await window.spokn.dictation.submit(audio, blob.type, durationMs, session.source)
      setRecording((r) => ({ ...r, processing: false, lastResult: result.text ? result : null, error: null }))
    } catch (error) {
      setRecording((r) => ({ ...r, processing: false, error: errorMessage(error) }))
    }
  }, [recorder, releaseMic])

  const cancelSession = useCallback(() => {
    if (!sessionRef.current) return
    sessionRef.current = null
    releaseMic()
    setRecording((r) => ({ ...r, active: false, startedAt: null }))
  }, [releaseMic])

  // Commands from the global hold-to-talk shortcut (main process).
  useEffect(
    () =>
      window.spokn.dictation.onCommand((cmd) => {
        if (cmd === 'start') void beginSession('hotkey')
        else if (cmd === 'stop') void finishSession()
        else cancelSession()
      }),
    [beginSession, finishSession, cancelSession]
  )

  // History updates pushed by the main process after each dictation.
  useEffect(() => window.spokn.history.onChanged(setHistory), [])

  const startRecording = useCallback(() => beginSession('manual'), [beginSession])
  const stopRecording = useCallback(() => finishSession(), [finishSession])

  const dismissCapture = useCallback(() => {
    setRecording((r) => ({ ...r, lastResult: null, error: null }))
  }, [])

  // Never leave the microphone open if the window goes away.
  useEffect(() => {
    const onUnload = () => {
      sessionRef.current = null
      recorder.stop()
      void window.spokn.overlay.update({ state: 'hidden' })
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [recorder])

  const value = useMemo<AppStateValue>(
    () => ({
      loading,
      loadError,
      info,
      settings,
      updateSettings,
      resetSettings,
      history,
      removeHistory,
      clearHistory,
      dictionary,
      setDictionary,
      snippets,
      setSnippets,
      apiKey,
      setApiKey,
      mic,
      refreshMic,
      recorder,
      recording,
      startRecording,
      stopRecording,
      dismissCapture,
      reloadAll
    }),
    [
      loading,
      loadError,
      info,
      settings,
      updateSettings,
      resetSettings,
      history,
      removeHistory,
      clearHistory,
      dictionary,
      snippets,
      apiKey,
      mic,
      refreshMic,
      recorder,
      recording,
      startRecording,
      stopRecording,
      dismissCapture,
      reloadAll
    ]
  )

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider')
  return ctx
}
