import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC } from '../shared/ipc'
import type { DictationCommand, HistoryEntry, PageId, SpoknApi } from '../shared/types'

/**
 * Narrow, typed bridge for the main window. Only specific operations are
 * exposed; ipcRenderer itself never reaches the page.
 */

const invoke = <T>(channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args) as Promise<T>

function subscribe<T>(channel: string, cb: (value: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, value: T) => cb(value)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: SpoknApi = {
  window: {
    minimize: () => invoke(IPC.windowMinimize),
    toggleMaximize: () => invoke(IPC.windowToggleMaximize),
    close: () => invoke(IPC.windowClose),
    isMaximized: () => invoke(IPC.windowIsMaximized),
    onMaximizedChange: (cb) => subscribe<boolean>(IPC.windowMaximizedChanged, cb)
  },
  app: {
    getInfo: () => invoke(IPC.appInfo),
    onNavigate: (cb) => subscribe<PageId>(IPC.appNavigate, cb),
    openGroqKeysPage: () => invoke(IPC.appOpenGroqKeys),
    openMicrophonePrivacySettings: () => invoke(IPC.appOpenMicPrivacy),
    copyText: (text) => invoke(IPC.appCopyText, text),
    clearAllData: () => invoke(IPC.appClearAllData)
  },
  settings: {
    get: () => invoke(IPC.settingsGet),
    update: (patch) => invoke(IPC.settingsUpdate, patch),
    reset: () => invoke(IPC.settingsReset)
  },
  history: {
    list: () => invoke(IPC.historyList),
    remove: (id) => invoke(IPC.historyRemove, id),
    clear: () => invoke(IPC.historyClear),
    onChanged: (cb) => subscribe<HistoryEntry[]>(IPC.historyChanged, cb)
  },
  dictation: {
    submit: (audio, mimeType, durationMs, source) => invoke(IPC.dictationSubmit, audio, mimeType, durationMs, source),
    reportFailure: (message) => invoke(IPC.dictationFailed, message),
    onCommand: (cb) => subscribe<DictationCommand>(IPC.dictationCommand, cb)
  },
  dictionary: {
    list: () => invoke(IPC.dictionaryList),
    add: (input) => invoke(IPC.dictionaryAdd, input),
    update: (id, input) => invoke(IPC.dictionaryUpdate, id, input),
    remove: (id) => invoke(IPC.dictionaryRemove, id)
  },
  snippets: {
    list: () => invoke(IPC.snippetsList),
    add: (input) => invoke(IPC.snippetsAdd, input),
    update: (id, input) => invoke(IPC.snippetsUpdate, id, input),
    remove: (id) => invoke(IPC.snippetsRemove, id)
  },
  apiKey: {
    status: () => invoke(IPC.apiKeyStatus),
    save: (key) => invoke(IPC.apiKeySave, key),
    remove: () => invoke(IPC.apiKeyRemove),
    testConnection: () => invoke(IPC.apiKeyTest)
  },
  microphone: {
    permission: () => invoke(IPC.micPermission)
  },
  overlay: {
    update: (update) => invoke(IPC.overlayUpdate, update),
    sendLevel: (level) => ipcRenderer.send(IPC.overlayLevel, level)
  }
}

contextBridge.exposeInMainWorld('spokn', api)
