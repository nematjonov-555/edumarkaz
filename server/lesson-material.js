import fs from 'node:fs/promises'
import path from 'node:path'
import { MATERIAL_DIR, newId } from './db.js'

const MAX_FILE_BYTES = 8 * 1024 * 1024
const TYPES = {
  'data:image/png;base64,': 'png',
  'data:image/jpeg;base64,': 'jpg',
  'data:image/jpg;base64,': 'jpg',
  'data:image/webp;base64,': 'webp',
  'data:application/pdf;base64,': 'pdf'
}
const MAGIC = {
  png: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  jpg: Buffer.from([0xff, 0xd8, 0xff]),
  webp: Buffer.from('RIFF'),
  pdf: Buffer.from('%PDF-')
}
const CONTENT_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  pdf: 'application/pdf',
  webp: 'image/webp'
}

export function isMaterialFilename(value) {
  return typeof value === 'string' && /^[a-f0-9-]{36}\.(png|jpg|webp|pdf)$/.test(value)
}

export function materialContentType(filename) {
  const ext = String(filename || '').split('.').pop()
  return CONTENT_TYPES[ext] || 'application/octet-stream'
}

export function normalizeMaterialLink(value) {
  const raw = String(value || '').trim()
  if (!raw || raw.length > 1000) throw new Error('Havola manzilini to‘g‘ri kiriting.')
  let url
  try {
    url = new URL(raw)
  } catch {
    throw new Error('Havola manzili noto‘g‘ri.')
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Havola http:// yoki https:// bilan boshlanishi kerak.')
  return url.toString()
}

export async function saveMaterialFile(dataUrl) {
  const value = String(dataUrl || '')
  const prefix = Object.keys(TYPES).find((key) => value.startsWith(key))
  if (!prefix) throw new Error('Faqat PDF, PNG, JPG yoki WEBP formatidagi fayl yuklash mumkin.')
  const encoded = value.slice(prefix.length).replace(/\s/g, '')
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Fayl ma’lumoti noto‘g‘ri.')
  const buffer = Buffer.from(encoded, 'base64')
  if (!buffer.length || buffer.length > MAX_FILE_BYTES) throw new Error('Fayl hajmi 8 MB dan katta bo‘lmasligi kerak.')
  const ext = TYPES[prefix]
  if (!buffer.subarray(0, MAGIC[ext].length).equals(MAGIC[ext])) throw new Error('Faylning mazmuni noto‘g‘ri.')
  const filename = `${newId()}.${ext}`
  await fs.writeFile(path.join(MATERIAL_DIR, filename), buffer, { mode: 0o600 })
  return { filename, size: buffer.length, mime: CONTENT_TYPES[ext] }
}

export async function removeMaterialFile(filename) {
  if (!isMaterialFilename(filename)) return
  await fs.unlink(path.join(MATERIAL_DIR, filename)).catch(() => {})
}
