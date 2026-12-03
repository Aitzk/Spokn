import { app } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const DEV_SERVER_URL = process.env.SPOKN_DEV_SERVER_URL
export const isDev = Boolean(DEV_SERVER_URL)

export const COLORS = {
  dark: '#101011',
  light: '#FBFBFC'
}

export function resourcePath(...parts: string[]): string {
  return join(app.getAppPath(), 'resources', ...parts)
}

export function preloadPath(name: 'index' | 'overlay'): string {
  return join(__dirname, '..', 'preload', `${name}.js`)
}

/** URL of a renderer page, from the dev server or the built files. */
export function rendererUrl(page: 'index' | 'overlay'): string {
  if (DEV_SERVER_URL) return `${DEV_SERVER_URL}/${page}.html`
  return pathToFileURL(join(__dirname, '..', 'renderer', `${page}.html`)).toString()
}

/** True when a URL belongs to our own renderer (used for permission and navigation checks). */
export function isTrustedUrl(url: string): boolean {
  if (DEV_SERVER_URL) return url.startsWith(DEV_SERVER_URL)
  const base = pathToFileURL(join(__dirname, '..', 'renderer')).toString()
  return url.startsWith(base)
}
