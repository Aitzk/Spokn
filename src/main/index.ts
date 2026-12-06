import { app, session } from 'electron'
import { isTrustedUrl } from './env'
import { applySystemSettings, registerIpc } from './ipc'
import { initStores, settings } from './storage/stores'
import { startDictationHotkey } from './services/dictation'
import { stopHotkey } from './services/hotkey'
import { stopFocusCheck, warmUpFocusCheck } from './services/focus'
import { createTray, destroyTray } from './tray'
import { createMainWindow, markQuitting, showMainWindow } from './windows/mainWindow'
import { createOverlayWindow } from './windows/overlayWindow'

app.setAppUserModelId('app.spokn.desktop')

// Optional isolated data folder (handy for testing without touching real data).
if (process.env.SPOKN_USER_DATA) app.setPath('userData', process.env.SPOKN_USER_DATA)

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => showMainWindow())

  void app.whenReady().then(() => {
    initStores()
    applySystemSettings(settings.get())

    // Only our own pages may use the microphone; every other permission is denied.
    const allowed = new Set(['media'])
    const ses = session.defaultSession
    ses.setPermissionRequestHandler((wc, permission, callback) => {
      callback(allowed.has(permission) && isTrustedUrl(wc.getURL()))
    })
    ses.setPermissionCheckHandler((wc, permission) => {
      return allowed.has(permission) && wc !== null && isTrustedUrl(wc.getURL())
    })

    registerIpc()

    const startHidden = process.argv.includes('--hidden')
    createMainWindow({ showOnReady: !startHidden })
    createOverlayWindow()
    warmUpFocusCheck()
    try {
      startDictationHotkey()
    } catch (error) {
      console.error('[hotkey] Could not start the keyboard hook:', error)
    }
    createTray(() => {
      markQuitting()
      app.quit()
    })
  })

  app.on('before-quit', () => {
    markQuitting()
    stopHotkey()
    stopFocusCheck()
    destroyTray()
  })

  // With the tray enabled the app keeps running after its window closes.
  app.on('window-all-closed', () => {
    if (!settings.get().general.minimizeToTray) app.quit()
  })
}
