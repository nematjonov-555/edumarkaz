import fs from 'node:fs/promises'
import path from 'node:path'
import { HOMEWORK_IMAGE_DIR, newId } from './db.js'

const MAX_IMAGE_BYTES = 4 * 1024 * 1024
const TYPES = {
  'data:image/png;base64,': 'png',
  'data:image/jpeg;base64,': 'jpg',
  'data:image/jpg;base64,': 'jpg',
  'data:image/webp;base64,': 'webp'
}

const MAGIC = {
  png: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  jpg: Buffer.from([0xff, 0xd8, 0xff]),
  webp: Buffer.from('RIFF')
}

export function isHomeworkImageFilename(value) {
  return typeof value === 'string' && /^[a-f0-9-]{36}\.(png|jpg|webp)$/.test(value)
}

export async function saveHomeworkImage(dataUrl) {
  const value = String(dataUrl || '')
  const prefix = Object.keys(TYPES).find((key) => value.startsWith(key))
  if (!prefix) throw new Error('Faqat PNG, JPG yoki WEBP formatidagi rasmni joylashtiring.')
  const encoded = value.slice(prefix.length).replace(/\s/g, '')
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Rasm ma’lumoti noto‘g‘ri.')
  const buffer = Buffer.from(encoded, 'base64')
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) throw new Error('Rasm hajmi 4 MB dan katta bo‘lmasligi kerak.')
  const ext = TYPES[prefix]
  if (!buffer.subarray(0, MAGIC[ext].length).equals(MAGIC[ext])) throw new Error('Rasm faylining mazmuni noto‘g‘ri.')
  const filename = `${newId()}.${ext}`
  await fs.writeFile(path.join(HOMEWORK_IMAGE_DIR, filename), buffer, { mode: 0o600 })
  return filename
}

export async function removeHomeworkImage(filename) {
  if (!isHomeworkImageFilename(filename)) return
  await fs.unlink(path.join(HOMEWORK_IMAGE_DIR, filename)).catch(() => {})
}

export async function readHomeworkImage(filename) {
  if (!isHomeworkImageFilename(filename)) return null
  try {
    return await fs.readFile(path.join(HOMEWORK_IMAGE_DIR, filename))
  } catch {
    return null
  }
}
