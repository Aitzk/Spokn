import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Minimal synchronous JSON file store living in the user data folder.
 * Writes are atomic (write to temp file, then rename) so a crash mid-write
 * never leaves a half-written file behind.
 */
export class JsonStore<T> {
  private cache: T | null = null
  readonly filePath: string

  constructor(
    fileName: string,
    private readonly fallback: () => T,
    private readonly sanitize: (raw: unknown) => T
  ) {
    const dir = join(app.getPath('userData'), 'data')
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    this.filePath = join(dir, fileName)
  }

  read(): T {
    if (this.cache) return this.cache
    try {
      if (existsSync(this.filePath)) {
        // Strip a byte-order mark, which some editors add and JSON.parse rejects.
        const raw = JSON.parse(readFileSync(this.filePath, 'utf8').replace(/^﻿/, '')) as unknown
        this.cache = this.sanitize(raw)
        return this.cache
      }
    } catch (error) {
      console.warn(`[storage] Could not read ${this.filePath}, using defaults.`, (error as Error).message)
    }
    this.cache = this.fallback()
    return this.cache
  }

  write(value: T): T {
    const tmp = `${this.filePath}.tmp`
    writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8')
    renameSync(tmp, this.filePath)
    this.cache = value
    return value
  }

  delete(): void {
    this.cache = null
    if (existsSync(this.filePath)) rmSync(this.filePath)
  }
}
