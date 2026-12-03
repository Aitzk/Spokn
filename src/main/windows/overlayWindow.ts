import { BrowserWindow, screen } from 'electron'
import { IPC } from '../../shared/ipc'
import type { OverlayUpdate } from '../../shared/types'
import { preloadPath, rendererUrl } from '../env'

/**
 * Floating dictation indicator. A small transparent, always-on-top window that
 * never takes focus, never appears in the taskbar and ignores the mouse, so the
 * user keeps typing in whatever app they were using.
 */

// The pill is up to 256x50; the window adds room for its glow (it ignores the mouse).
const WIDTH = 340
const HEIGHT = 120
const BOTTOM_MARGIN = 14

let overlay: BrowserWindow | null = null
let current: OverlayUpdate = { state: 'hidden' }
let hideTimer: NodeJS.Timeout | null = null

export function createOverlayWindow(): BrowserWindow {
  overlay = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: preloadPath('overlay'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })
  overlay.setAlwaysOnTop(true, 'screen-saver')
  overlay.setIgnoreMouseEvents(true)
  overlay.setVisibleOnAllWorkspaces(true)
  overlay.webContents.on('will-navigate', (e) => e.preventDefault())
  overlay.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  overlay.on('closed', () => {
    overlay = null
  })
  void overlay.loadURL(rendererUrl('overlay'))
  return overlay
}

/** Bottom-center of the display the cursor is on (a good proxy for the active display). */
function position(win: BrowserWindow): void {
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const { x, y, width, height } = display.workArea
  win.setBounds({
    x: Math.round(x + (width - WIDTH) / 2),
    y: Math.round(y + height - HEIGHT - BOTTOM_MARGIN),
    width: WIDTH,
    height: HEIGHT
  })
}

export function updateOverlay(update: OverlayUpdate): void {
  const win = overlay && !overlay.isDestroyed() ? overlay : createOverlayWindow()
  current = update
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
  win.webContents.send(IPC.overlayUpdate, update)
  if (update.state === 'hidden') {
    // Let the exit animation finish before hiding the window.
    hideTimer = setTimeout(() => win.hide(), 220)
    return
  }
  if (!win.isVisible()) {
    position(win)
    win.showInactive()
  }
}

export function sendOverlayLevel(level: number): void {
  if (overlay && !overlay.isDestroyed() && current.state === 'recording') {
    overlay.webContents.send(IPC.overlayLevel, level)
  }
}

export function getOverlayState(): OverlayUpdate {
  return current
}
