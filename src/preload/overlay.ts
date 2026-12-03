import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC } from '../shared/ipc'
import type { OverlayUpdate, SpoknOverlayApi } from '../shared/types'

/** Receive-only bridge for the floating overlay window. */

function subscribe<T>(channel: string, cb: (value: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, value: T) => cb(value)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: SpoknOverlayApi = {
  onUpdate: (cb) => subscribe<OverlayUpdate>(IPC.overlayUpdate, cb),
  onLevel: (cb) => subscribe<number>(IPC.overlayLevel, cb)
}

contextBridge.exposeInMainWorld('spoknOverlay', api)
