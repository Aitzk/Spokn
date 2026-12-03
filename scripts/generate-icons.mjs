/**
 * Generates the PNG app and tray icons from the Spokn mark without any image
 * dependencies (a tiny rasterizer + PNG encoder). Run: node scripts/generate-icons.mjs
 *
 * The mark (24x24 grid): four rounded bars of a sound wave that end in a full
 * stop - speech turning into finished text. Matches src/renderer/src/components/Logo.tsx.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { deflateSync } from 'node:zlib'

const BARS = [
  { x: 2.75, y: 8.5, w: 2.5, h: 7 },
  { x: 6.75, y: 5, w: 2.5, h: 14 },
  { x: 10.75, y: 3, w: 2.5, h: 18 },
  { x: 14.75, y: 7, w: 2.5, h: 10 }
]
const STOP = { cx: 20.25, cy: 12, r: 1.9 }

const BAR = [250, 250, 250]
const DOT = [255, 107, 26]
const TILE = [10, 10, 10]
const TILE_BORDER = [38, 38, 38]
const TRAY = [235, 235, 235]

function roundedRectSdf(px, py, x, y, w, h, r) {
  const cx = x + w / 2
  const cy = y + h / 2
  const qx = Math.abs(px - cx) - (w / 2 - r)
  const qy = Math.abs(py - cy) - (h / 2 - r)
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

function render(size, { tile }) {
  const px = new Float32Array(size * size * 4)
  const SS = 4
  const pad = tile ? 0.2 : 0.02 // fraction of the icon reserved around the glyph
  const scale = (size * (1 - pad * 2)) / 24
  const offset = size * pad

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const fx = x + (sx + 0.5) / SS
          const fy = y + (sy + 0.5) / SS
          let color = null
          if (tile) {
            const d = roundedRectSdf(fx, fy, 0, 0, size, size, size * 0.2)
            if (d <= 0) color = d > -Math.max(1, size / 128) ? TILE_BORDER : TILE
          }
          const gx = (fx - offset) / scale
          const gy = (fy - offset) / scale
          for (const bar of BARS) {
            if (roundedRectSdf(gx, gy, bar.x, bar.y, bar.w, bar.h, bar.w / 2) <= 0) color = tile ? BAR : TRAY
          }
          if (Math.hypot(gx - STOP.cx, gy - STOP.cy) <= STOP.r) color = DOT
          if (color) {
            r += color[0]; g += color[1]; b += color[2]; a += 1
          }
        }
      }
      const i = (y * size + x) * 4
      const n = SS * SS
      px[i] = a ? r / a : 0
      px[i + 1] = a ? g / a : 0
      px[i + 2] = a ? b / a : 0
      px[i + 3] = (a / n) * 255
    }
  }
  return encodePng(size, px)
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function encodePng(size, px) {
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size * 4; x++) raw[y * (size * 4 + 1) + 1 + x] = Math.round(px[y * size * 4 + x])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ])
}

const out = resolve(import.meta.dirname, '..', 'resources')
mkdirSync(out, { recursive: true })
writeFileSync(resolve(out, 'icon.png'), render(256, { tile: true }))

// Windows .ico (installer, uninstaller): a container of PNG images at several sizes.
function encodeIco(images) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  const entries = []
  let offset = 6 + images.length * 16
  for (const { size, png } of images) {
    const e = Buffer.alloc(16)
    e[0] = size >= 256 ? 0 : size
    e[1] = size >= 256 ? 0 : size
    e.writeUInt16LE(1, 4) // planes
    e.writeUInt16LE(32, 6) // bits per pixel
    e.writeUInt32LE(png.length, 8)
    e.writeUInt32LE(offset, 12)
    offset += png.length
    entries.push(e)
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)])
}
writeFileSync(
  resolve(out, 'icon.ico'),
  encodeIco([16, 24, 32, 48, 64, 128, 256].map((size) => ({ size, png: render(size, { tile: true }) })))
)
writeFileSync(resolve(out, 'tray.png'), render(16, { tile: false }))
writeFileSync(resolve(out, 'tray@2x.png'), render(32, { tile: false }))
console.log('Icons written to resources/')
