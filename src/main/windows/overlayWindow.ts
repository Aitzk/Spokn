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
// Ask mode answer card: room for a few paragraphs above the pill position.
const CARD_WIDTH = 480
const CARD_HEIGHT = 380
const BOTTOM_MARGIN = 14

let overlay: BrowserWindow | null = null
let current: OverlayUpdate = { state: 'hidden' }
let currentSize = { width: WIDTH, height: HEIGHT }
let hideTimer: NodeJS.Timeout | null = null
/** Pending auto-hide (after success/error). Any newer update cancels it. */
let autoHideTimer: NodeJS.Timeout | null = null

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
function position(win: BrowserWindow, size: { width: number; height: number }): void {
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const { x, y, width, height } = display.workArea
  win.setBounds({
    x: Math.round(x + (width - size.width) / 2),
    y: Math.round(y + height - size.height - BOTTOM_MARGIN),
    width: size.width,
    height: size.height
  })
  currentSize = size
}

export function updateOverlay(update: OverlayUpdate): void {
  const win = overlay && !overlay.isDestroyed() ? overlay : createOverlayWindow()
  current = update
  // A newer state always wins over a pending auto-hide, so a hide scheduled
  // after the previous dictation can never close the pill mid-recording.
  if (autoHideTimer) {
    clearTimeout(autoHideTimer)
    autoHideTimer = null
  }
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
  const size = update.state === 'answer' ? { width: CARD_WIDTH, height: CARD_HEIGHT } : { width: WIDTH, height: HEIGHT }
  if (!win.isVisible()) {
    position(win, size)
    win.showInactive()
  } else if (size.width !== currentSize.width || size.height !== currentSize.height) {
    // Keep the same display; the bottom edge stays put so the pill doesn't jump.
    const b = win.getBounds()
    win.setBounds({
      x: Math.round(b.x + (b.width - size.width) / 2),
      y: b.y + b.height - size.height,
      width: size.width,
      height: size.height
    })
    currentSize = size
  }
}

/** Hide the pill after a delay, unless another update arrives first. */
export function hideOverlayAfter(ms: number): void {
  if (autoHideTimer) clearTimeout(autoHideTimer)
  autoHideTimer = setTimeout(() => {
    autoHideTimer = null
    updateOverlay({ state: 'hidden' })
  }, ms)
}

export function sendOverlayLevel(level: number): void {
  if (overlay && !overlay.isDestroyed() && current.state === 'recording') {
    overlay.webContents.send(IPC.overlayLevel, level)
  }
}

export function getOverlayState(): OverlayUpdate {
  return current
}
