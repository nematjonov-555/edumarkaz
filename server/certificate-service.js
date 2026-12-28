import { mutateDatabase, readDatabase, newId } from './db.js'
import { cleanString } from './utils.js'
import {
  saveCertificateImage,
  saveCertificateTemplate,
  removeCertificateImage,
  removeCertificateTemplate,
  readCertificateImage,
  readCertificateTemplate,
  templateDataUrl,
  isCertificateFilename
} from './certificate-image.js'

const fail = (message, status = 400) => {
  const error = new Error(message)
  error.status = status
  throw error
}

function mimeFromFilename(filename) {
  const ext = String(filename || '').split('.').pop()
  if (ext === 'png') return 'image/png'
  if (ext === 'webp') return 'image/webp'
  return 'image/jpeg'
}

function publicTemplate(template) {
  if (!template) return null
  return {
    id: template.id,
    name: template.name,
    fileName: template.fileName,
    mime: template.mime,
    size: template.size,
    createdAt: template.createdAt
  }
}

function certificateImageUrl(certificate) {
  if (!certificate?.imageFile) return ''
  return `/api/public/certificates/image/${encodeURIComponent(certificate.number)}/${certificate.imageFile}`
}

function publicCertificate(certificate) {
  if (!certificate) return null
  return {
    id: certificate.id,
    number: certificate.number,
    studentId: certificate.studentId || '',
    studentName: certificate.studentName,
    direction: certificate.direction,
    imageFile: certificate.imageFile || '',
    imageUrl: certificateImageUrl(certificate),
    createdAt: certificate.createdAt
  }
}

function companyTemplates(db, companyId) {
  db.certificateTemplates = db.certificateTemplates || []
  return db.certificateTemplates.filter((template) => template.companyId === companyId)
}

function companyCertificates(db, companyId) {
  db.certificates = db.certificates || []
  return db.certificates.filter((certificate) => certificate.companyId === companyId)
}

export async function saveTemplate({ companyId, dataUrl, name, uploadedBy }) {
  const filename = await saveCertificateTemplate(dataUrl)
  let previous = []
  try {
    const template = await mutateDatabase((db) => {
      previous = companyTemplates(db, companyId)
      const record = {
        id: newId(),
        companyId,
        name: cleanString(name, 80) || 'Sertifikat shabloni',
        fileName: filename,
        mime: mimeFromFilename(filename),
        size: 0,
        uploadedBy,
        createdAt: new Date().toISOString()
      }
      db.certificateTemplates = (db.certificateTemplates || [])
        .filter((template) => template.companyId !== companyId)
        .concat([record])
      return record
    })
    for (const old of previous) await removeCertificateTemplate(old.fileName)
    return { message: 'Shablon saqlandi va doimiy ishlatiladi.', template: publicTemplate(template) }
  } catch (error) {
    await removeCertificateTemplate(filename)
    throw error
  }
}

export async function getTemplate({ companyId }) {
  const db = await readDatabase()
  const template = companyTemplates(db, companyId).slice(-1)[0] || null
  if (!template) return { template: null }
  const buffer = await readCertificateTemplate(template.fileName)
  if (!buffer) return { template: null }
  return {
    template: {
      ...publicTemplate(template),
      dataUrl: templateDataUrl(template.fileName, template.mime, buffer)
    }
  }
}

function nextNumber(db) {
  const prefix = `EN-${new Date().getFullYear()}-`
  const used = (db.certificates || [])
    .map((certificate) => String(certificate.number || ''))
    .filter((number) => number.startsWith(prefix))
    .map((number) => Number(number.slice(prefix.length)) || 0)
  const sequence = Math.max(0, ...used) + 1
  return `${prefix}${String(sequence).padStart(6, '0')}`
}

export async function createCertificate({ companyId, studentId, studentName, direction, createdBy }) {
  const requestedStudentId = cleanString(studentId, 80)
  const course = cleanString(direction, 120)
  if (course.length < 2) fail('Bitirgan yo‘nalishini kiriting.')

  const db = await readDatabase()
  const student = requestedStudentId
    ? (db.students || []).find((entry) => entry.id === requestedStudentId && entry.companyId === companyId && !entry.deletedAt)
    : null
  if (requestedStudentId && !student) fail('O‘quvchi topilmadi.', 404)
  const fullName = cleanString(studentName, 120) || cleanString(student?.fullName || [student?.firstName, student?.lastName].filter(Boolean).join(' '), 120)
  if (fullName.length < 3) fail('O‘quvchining to‘liq ismini kiriting.')
  const template = companyTemplates(db, companyId).slice(-1)[0]
  if (!template) fail('Avval sertifikat shablonini yuklang.', 404)
  const templateBuffer = await readCertificateTemplate(template.fileName)
  if (!templateBuffer) fail('Shablon fayli topilmadi.', 404)

  const certificate = await mutateDatabase((db) => {
    const record = {
      id: newId(),
      companyId,
      number: nextNumber(db),
      studentId: student?.id || '',
      studentName: fullName,
      direction: course,
      templateId: template.id,
      imageFile: '',
      createdBy,
      createdAt: new Date().toISOString()
    }
    db.certificates = (db.certificates || []).concat([record])
    return record
  })

  return {
    message: 'Sertifikat yaratildi.',
    certificate: publicCertificate(certificate),
    template: {
      ...publicTemplate(template),
      dataUrl: templateDataUrl(template.fileName, template.mime, templateBuffer)
    }
  }
}

export async function saveCertificateImageFor({ companyId, id, dataUrl }) {
  const filename = await saveCertificateImage(dataUrl)
  try {
    const certificate = await mutateDatabase((db) => {
      const record = companyCertificates(db, companyId).find((item) => item.id === id)
      if (!record) return null
      const previous = record.imageFile
      record.imageFile = filename
      return { record, previous }
    })
    if (!certificate) {
      await removeCertificateImage(filename)
      fail('Sertifikat topilmadi.', 404)
    }
    if (certificate.previous) await removeCertificateImage(certificate.previous)
    return { message: 'Sertifikat saqlandi.', certificate: publicCertificate(certificate.record) }
  } catch (error) {
    await removeCertificateImage(filename)
    throw error
  }
}

export async function deleteCertificate({ companyId, id }) {
  const removed = await mutateDatabase((db) => {
    const certificates = db.certificates || []
    const index = certificates.findIndex((item) => item.companyId === companyId && item.id === id)
    if (index < 0) fail('Sertifikat topilmadi.', 404)
    const [record] = certificates.splice(index, 1)
    return record
  })
  if (removed.imageFile) await removeCertificateImage(removed.imageFile)
  return { message: 'Sertifikat o‘chirildi.' }
}

export async function listCertificates({ companyId }) {
  const db = await readDatabase()
  const certificates = companyCertificates(db, companyId)
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 50)
    .map(publicCertificate)
  return { certificates, template: publicTemplate(companyTemplates(db, companyId).slice(-1)[0]) }
}

export async function getPublicCertificate(number) {
  const db = await readDatabase()
  const value = cleanString(number, 60).toUpperCase()
  const certificate = (db.certificates || []).find((item) => String(item.number || '').toUpperCase() === value)
  if (!certificate) fail('Bunday raqamli sertifikat topilmadi.', 404)
  const company = (db.companies || []).find((item) => item.id === certificate.companyId)
  return {
    certificate: {
      number: certificate.number,
      studentId: certificate.studentId || '',
      studentName: certificate.studentName,
      direction: certificate.direction,
      companyName: company?.name || 'EduNur',
      createdAt: certificate.createdAt,
      imageUrl: certificateImageUrl(certificate)
    }
  }
}

export async function getPublicCertificateImage(number, filename) {
  if (!isCertificateFilename(filename)) return null
  const db = await readDatabase()
  const value = cleanString(number, 60).toUpperCase()
  const certificate = (db.certificates || []).find((item) =>
    String(item.number || '').toUpperCase() === value && item.imageFile === filename
  )
  if (!certificate) return null
  return readCertificateImage(filename)
}
