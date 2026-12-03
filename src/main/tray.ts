import { Menu, Tray, app, nativeImage } from 'electron'
import { resourcePath } from './env'
import { showMainWindow } from './windows/mainWindow'

let tray: Tray | null = null

export function createTray(onQuit: () => void): Tray {
  const icon = nativeImage.createFromPath(resourcePath('tray.png'))
  tray = new Tray(icon)
  tray.setToolTip('Spokn')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open Spokn', click: () => showMainWindow() },
      { label: 'History', click: () => showMainWindow('history') },
      { label: 'Settings', click: () => showMainWindow('settings') },
      { type: 'separator' },
      { label: `Version ${app.getVersion()}`, enabled: false },
      { label: 'Quit Spokn', click: onQuit }
    ])
  )
  tray.on('click', () => showMainWindow())
  return tray
}

export function destroyTray(): void {
  tray?.destroy()
  tray = null
}
