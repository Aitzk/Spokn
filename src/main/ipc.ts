import {
  BrowserWindow,
  app,
  clipboard,
  ipcMain,
  nativeTheme,
  shell,
  systemPreferences,
  type IpcMainEvent,
  type IpcMainInvokeEvent
} from 'electron'
import { IPC } from '../shared/ipc'
import { GROQ_KEYS_URL, type MicPermission, type Settings } from '../shared/types'
import { COLORS, isDev, isTrustedUrl } from './env'
import { processDictation, reportRecordingFailure } from './services/dictation'
import { testGroqConnection } from './services/groq'
import { setHotkeys } from './services/hotkey'
import { getApiKeyStatus, removeApiKey, saveApiKey } from './services/secrets'
import { dictionary, history, settings, snippets } from './storage/stores'
import { parseDictionaryInput, parseId, parseOverlayUpdate, parseSettingsPatch, parseSnippetInput } from './storage/validation'
import { updateOverlay, sendOverlayLevel } from './windows/overlayWindow'
import { getMainWindow } from './windows/mainWindow'

type Handler = (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown

/** Registers an invoke handler that only answers our own renderer pages. */
function handle(channel: string, handler: Handler): void {
  ipcMain.handle(channel, (event, ...args) => {
    if (!event.senderFrame || !isTrustedUrl(event.senderFrame.url)) {
      throw new Error('Untrusted sender.')
    }
    return handler(event, ...args)
  })
}

/** Applies settings that have an effect outside the renderer. */
export function applySystemSettings(s: Settings): void {
  nativeTheme.themeSource = s.general.appearance
  setHotkeys({ dictate: s.dictation.shortcut, ask: s.dictation.askShortcut })
  const bg = nativeTheme.shouldUseDarkColors ? COLORS.dark : COLORS.light
  getMainWindow()?.setBackgroundColor(bg)

  // In development the app runs through electron.exe, so the app path is passed along.
  app.setLoginItemSettings({
    openAtLogin: s.general.startWithWindows,
    path: process.execPath,
    args: app.isPackaged ? ['--hidden'] : [app.getAppPath(), '--hidden']
  })
}

function micPermission(): MicPermission {
  if (process.platform !== 'win32' && process.platform !== 'darwin') return 'unknown'
  const status = systemPreferences.getMediaAccessStatus('microphone')
  return status === 'granted' || status === 'denied' || status === 'restricted' || status === 'not-determined'
    ? status
    : 'unknown'
}

export function registerIpc(): void {
  // Window controls
  const senderWindow = (e: IpcMainInvokeEvent) => BrowserWindow.fromWebContents(e.sender)
  handle(IPC.windowMinimize, (e) => senderWindow(e)?.minimize())
  handle(IPC.windowToggleMaximize, (e) => {
    const win = senderWindow(e)
    if (!win) return
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  handle(IPC.windowClose, (e) => senderWindow(e)?.close())
  handle(IPC.windowIsMaximized, (e) => senderWindow(e)?.isMaximized() ?? false)

  // App
  handle(IPC.appInfo, () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
    electron: process.versions.electron,
    userDataPath: app.getPath('userData'),
    isDev
  }))
  handle(IPC.appOpenGroqKeys, () => shell.openExternal(GROQ_KEYS_URL))
  handle(IPC.appOpenMicPrivacy, () => shell.openExternal('ms-settings:privacy-microphone'))
  handle(IPC.appCopyText, (_e, text) => {
    if (typeof text !== 'string' || text.length > 100_000) throw new Error('Invalid text.')
    return clipboard.writeText(text)
  })
  handle(IPC.appClearAllData, async () => {
    history.delete()
    dictionary.delete()
    snippets.delete()
    settings.delete()
    await removeApiKey()
    applySystemSettings(settings.get())
  })

  // Settings
  handle(IPC.settingsGet, () => settings.get())
  handle(IPC.settingsUpdate, (_e, patch) => {
    const next = settings.update(parseSettingsPatch(patch))
    applySystemSettings(next)
    return next
  })
  handle(IPC.settingsReset, () => {
    const next = settings.reset()
    applySystemSettings(next)
    return next
  })

  // History
  handle(IPC.historyList, () => history.list())
  handle(IPC.historyRemove, (_e, id) => history.remove(parseId(id)))
  handle(IPC.historyClear, () => history.clear())

  // Dictionary
  handle(IPC.dictionaryList, () => dictionary.list())
  handle(IPC.dictionaryAdd, (_e, input) => dictionary.add(parseDictionaryInput(input)))
  handle(IPC.dictionaryUpdate, (_e, id, input) => dictionary.update(parseId(id), parseDictionaryInput(input)))
  handle(IPC.dictionaryRemove, (_e, id) => dictionary.remove(parseId(id)))

  // Snippets
  handle(IPC.snippetsList, () => snippets.list())
  handle(IPC.snippetsAdd, (_e, input) => snippets.add(parseSnippetInput(input)))
  handle(IPC.snippetsUpdate, (_e, id, input) => snippets.update(parseId(id), parseSnippetInput(input)))
  handle(IPC.snippetsRemove, (_e, id) => snippets.remove(parseId(id)))

  // API key (plaintext never leaves the main process)
  handle(IPC.apiKeyStatus, () => getApiKeyStatus())
  handle(IPC.apiKeySave, (_e, key) => saveApiKey(key))
  handle(IPC.apiKeyRemove, () => removeApiKey())
  handle(IPC.apiKeyTest, () => testGroqConnection())

  // Dictation
  handle(IPC.dictationSubmit, (_e, audio, mimeType, durationMs, source) => {
    if (!(audio instanceof Uint8Array) || audio.byteLength === 0 || audio.byteLength > 24 * 1024 * 1024) {
      throw new Error('Invalid or too long recording.')
    }
    if (typeof mimeType !== 'string' || !/^audio\/[\w.+-]+(;.*)?$/.test(mimeType)) throw new Error('Invalid audio type.')
    if (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs < 0) throw new Error('Invalid duration.')
    if (source !== 'hotkey' && source !== 'manual') throw new Error('Invalid source.')
    return processDictation(audio, mimeType.split(';')[0], durationMs, source)
  })
  handle(IPC.dictationFailed, (_e, message) => {
    reportRecordingFailure(typeof message === 'string' ? message.slice(0, 60) : 'Microphone error')
  })

  // Microphone
  handle(IPC.micPermission, () => micPermission())

  // Overlay
  handle(IPC.overlayUpdate, (_e, update) => updateOverlay(parseOverlayUpdate(update)))
  ipcMain.on(IPC.overlayLevel, (event: IpcMainEvent, level: unknown) => {
    if (!isTrustedUrl(event.senderFrame?.url ?? '')) return
    if (typeof level === 'number' && Number.isFinite(level)) {
      sendOverlayLevel(Math.min(1, Math.max(0, level)))
    }
  })
}
