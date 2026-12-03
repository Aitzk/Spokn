import { BrowserWindow, app, nativeTheme, shell } from 'electron'
import { IPC } from '../../shared/ipc'
import type { PageId } from '../../shared/types'
import { COLORS, isTrustedUrl, preloadPath, rendererUrl, resourcePath } from '../env'
import { settings } from '../storage/stores'

let mainWindow: BrowserWindow | null = null
let quitting = false

export const markQuitting = () => {
  quitting = true
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
}

export function createMainWindow(options: { showOnReady: boolean }): BrowserWindow {
  const win = new BrowserWindow({
    width: 1120,
    height: 740,
    minWidth: 880,
    minHeight: 580,
    frame: false,
    show: false,
    title: 'Spokn',
    icon: resourcePath('icon.png'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? COLORS.dark : COLORS.light,
    webPreferences: {
      preload: preloadPath('index'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      // Keeps recording working while the window is hidden in the tray.
      backgroundThrottling: false
    }
  })
  mainWindow = win

  win.once('ready-to-show', () => {
    if (options.showOnReady) win.show()
  })

  const sendMaximized = () => win.webContents.send(IPC.windowMaximizedChanged, win.isMaximized())
  win.on('maximize', sendMaximized)
  win.on('unmaximize', sendMaximized)

  // "Minimize to system tray": closing hides the window instead of quitting.
  win.on('close', (event) => {
    if (!quitting && settings.get().general.minimizeToTray) {
      event.preventDefault()
      win.hide()
    }
  })
  win.on('closed', () => {
    mainWindow = null
    // The hidden overlay window would otherwise keep the app alive.
    if (!settings.get().general.minimizeToTray) app.quit()
  })

  // Never navigate away from the app or open new windows inside it.
  win.webContents.on('will-navigate', (event, url) => {
    if (!isTrustedUrl(url)) event.preventDefault()
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })

  void win.loadURL(rendererUrl('index'))
  return win
}

export function showMainWindow(page?: PageId): void {
  const win = getMainWindow() ?? createMainWindow({ showOnReady: true })
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
  if (page) win.webContents.send(IPC.appNavigate, page)
}
