import { app, safeStorage } from 'electron'
import { existsSync, mkdirSync } from 'node:fs'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ApiKeyStatus } from '../../shared/types'

/**
 * Groq API key storage backed by Electron safeStorage (DPAPI on Windows).
 * The plaintext key only ever lives in the main process. The renderer
 * receives a masked string and never the key itself. Nothing here logs the key.
 */

function keyPath(): string {
  const dir = join(app.getPath('userData'), 'data')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return join(dir, 'groq.key.enc')
}

function mask(key: string): string {
  const prefix = key.startsWith('gsk_') ? 'gsk_' : ''
  return `${prefix}${'•'.repeat(10)}${key.slice(-4)}`
}

export async function getApiKey(): Promise<string | null> {
  const path = keyPath()
  if (!existsSync(path) || !(await safeStorage.isAsyncEncryptionAvailable())) return null
  try {
    const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(await readFile(path))
    if (shouldReEncrypt) await writeFile(path, await safeStorage.encryptStringAsync(result))
    return result
  } catch {
    console.warn('[secrets] Stored API key could not be decrypted and will be ignored.')
    return null
  }
}

export async function getApiKeyStatus(): Promise<ApiKeyStatus> {
  const key = await getApiKey()
  return {
    configured: key !== null,
    masked: key ? mask(key) : null,
    encryptionAvailable: await safeStorage.isAsyncEncryptionAvailable()
  }
}

export async function saveApiKey(raw: unknown): Promise<ApiKeyStatus> {
  if (typeof raw !== 'string') throw new Error('Invalid API key.')
  const key = raw.trim()
  if (key.length < 20 || key.length > 200 || /\s/.test(key)) {
    throw new Error('That does not look like a valid Groq API key.')
  }
  if (!(await safeStorage.isAsyncEncryptionAvailable())) {
    throw new Error('Secure storage is not available on this system, so the key cannot be saved.')
  }
  await writeFile(keyPath(), await safeStorage.encryptStringAsync(key))
  return getApiKeyStatus()
}

export async function removeApiKey(): Promise<ApiKeyStatus> {
  await rm(keyPath(), { force: true })
  return getApiKeyStatus()
}
