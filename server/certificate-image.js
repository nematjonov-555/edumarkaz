import fs from 'node:fs/promises'
import path from 'node:path'
import { CERTIFICATE_IMAGE_DIR, CERTIFICATE_TEMPLATE_DIR, newId } from './db.js'

const MAX_IMAGE_BYTES = 6 * 1024 * 1024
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

export function isCertificateFilename(value) {
  return typeof value === 'string' && /^[a-f0-9-]{36}\.(png|jpg|webp)$/.test(value)
}

function decodeImage(value) {
  const text = String(value || '')
  const prefix = Object.keys(TYPES).find((key) => text.startsWith(key))
  if (!prefix) throw new Error('Faqat PNG, JPG yoki WEBP formatidagi rasmni yuklash mumkin.')
  const encoded = text.slice(prefix.length).replace(/\s/g, '')
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Rasm ma’lumoti noto‘g‘ri.')
  const buffer = Buffer.from(encoded, 'base64')
  const ext = TYPES[prefix]
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) throw new Error('Rasm hajmi 6 MB dan katta bo‘lmasligi kerak.')
  if (!buffer.subarray(0, MAGIC[ext].length).equals(MAGIC[ext])) throw new Error('Rasm faylining mazmuni noto‘g‘ri.')
  return { buffer, ext }
}

async function writeImage(directory, value) {
  const { buffer, ext } = decodeImage(value)
  const filename = `${newId()}.${ext}`
  await fs.writeFile(path.join(directory, filename), buffer, { mode: 0o600 })
  return filename
}

export const saveCertificateImage = (dataUrl) => writeImage(CERTIFICATE_IMAGE_DIR, dataUrl)
export const saveCertificateTemplate = (dataUrl) => writeImage(CERTIFICATE_TEMPLATE_DIR, dataUrl)

export async function removeCertificateImage(filename) {
  if (!isCertificateFilename(filename)) return
  await fs.unlink(path.join(CERTIFICATE_IMAGE_DIR, filename)).catch(() => {})
}

export async function removeCertificateTemplate(filename) {
  if (!isCertificateFilename(filename)) return
  await fs.unlink(path.join(CERTIFICATE_TEMPLATE_DIR, filename)).catch(() => {})
}

export async function readCertificateImage(filename) {
  if (!isCertificateFilename(filename)) return null
  try {
    return await fs.readFile(path.join(CERTIFICATE_IMAGE_DIR, filename))
  } catch {
    return null
  }
}

export async function readCertificateTemplate(filename) {
  if (!isCertificateFilename(filename)) return null
  try {
    return await fs.readFile(path.join(CERTIFICATE_TEMPLATE_DIR, filename))
  } catch {
    return null
  }
}

export function templateDataUrl(filename, mime, buffer) {
  return `data:${mime || 'image/png'};base64,${buffer.toString('base64')}`
}
