import fs from 'node:fs/promises'
import path from 'node:path'
import { DATABASE_PATH, ROOT_DIR, mutateDatabase, newId, readDatabase } from './db.js'
import { addDays, formatMoney } from './utils.js'
import { tashkentParts } from './student-coins.js'

export const BACKUP_DIR = path.join(ROOT_DIR, 'server', 'uploads', 'backups')
export const BACKUP_RETENTION_DAYS = 30
const REPORT_HOUR = 20
const REPORT_KEEP_LIMIT = 120

let timer = null
let running = false

function tashkentDate(date = new Date()) {
  const parts = tashkentParts(date)
  return `${parts.year}-${parts.month}-${parts.day}`
}

export async function createDailyBackup({
  sourcePath = DATABASE_PATH,
  backupDir = BACKUP_DIR,
  date = '',
  retentionDays = BACKUP_RETENTION_DAYS
} = {}) {
  const day = date || tashkentDate()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Zaxira sanasi noto‘g‘ri.')
  await fs.mkdir(backupDir, { recursive: true })
  const target = path.join(backupDir, `database-${day}.json`)
  try {
    await fs.access(target)
    return { created: false, file: target, day, removed: 0 }
  } catch {
    /* create today's backup */
  }
  const temp = `${target}.tmp-${process.pid}-${Date.now()}`
  try {
    await fs.copyFile(sourcePath, temp)
    await fs.rename(temp, target)
  } catch (error) {
    await fs.unlink(temp).catch(() => {})
    throw error
  }

  let removed = 0
  if (retentionDays > 0) {
    const cutoff = addDays(day, -(retentionDays - 1))
    const entries = await fs.readdir(backupDir)
    for (const name of entries) {
      const match = /^database-(\d{4}-\d{2}-\d{2})\.json$/.exec(name)
      if (!match || match[1] >= cutoff) continue
      await fs.unlink(path.join(backupDir, name)).catch(() => {})
      removed += 1
    }
  }
  return { created: true, file: target, day, removed }
}

export function buildOwnerReport(db, {
  type = 'daily',
  fromDate = '',
  toDate = '',
  generatedAt = new Date()
} = {}) {
  const endDate = toDate || tashkentDate(generatedAt)
  const startDate = fromDate || (type === 'weekly' ? addDays(endDate, -6) : endDate)
  const companies = (db.companies || []).filter((company) => !company.deletedAt && company.status === 'active')
  const companyIds = new Set(companies.map((company) => company.id))
  const inRange = (value) => {
    const day = String(value || '').slice(0, 10)
    return Boolean(day) && day >= startDate && day <= endDate
  }
  const activeStudents = (db.students || []).filter((student) =>
    companyIds.has(student.companyId) && !student.deletedAt && student.status === 'faol'
  )
  const newStudents = (db.students || []).filter((student) =>
    companyIds.has(student.companyId) && !student.deletedAt && inRange(student.createdAt)
  )
  const payments = (db.payments || []).filter((payment) =>
    companyIds.has(payment.companyId) && inRange(payment.paidAt || payment.createdAt)
  )
  const revenue = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const debt = activeStudents.reduce((sum, student) => sum + Math.max(0, Number(student.balance || 0)), 0)
  const leads = (db.leads || []).filter((lead) =>
    companyIds.has(lead.companyId) && !lead.deletedAt && inRange(lead.createdAt)
  )
  const attendance = (db.attendance || []).filter((record) =>
    companyIds.has(record.companyId) && inRange(record.date)
  )
  const attendanceCounts = { present: 0, late: 0, absent: 0, excused: 0 }
  for (const record of attendance) {
    for (const item of record.records || []) {
      if (item.status === 'present') attendanceCounts.present += 1
      else if (item.status === 'late') attendanceCounts.late += 1
      else if (item.status === 'absent' || item.status === 'kelmadi') attendanceCounts.absent += 1
      else if (item.status === 'excused') attendanceCounts.excused += 1
    }
  }
  const billingPayments = companies.flatMap((company) => company.payments || [])
    .filter((payment) => payment.status === 'approved' && inRange(payment.reviewedAt || payment.submittedAt))
  const billingRevenue = billingPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const birthdaysToday = activeStudents.filter((student) =>
    /^\d{4}-\d{2}-\d{2}$/.test(String(student.birthDate || '')) &&
    String(student.birthDate).slice(5) === endDate.slice(5)
  ).length
  const title = type === 'weekly'
    ? `Haftalik hisobot (${startDate} — ${endDate})`
    : `Kunlik hisobot (${endDate})`
  const lines = [
    title,
    `Faol markazlar: ${companies.length}`,
    `Faol o‘quvchilar: ${activeStudents.length}`,
    `Yangi o‘quvchilar: ${newStudents.length}`,
    `Tushum: ${formatMoney(revenue)} so‘m (${payments.length} ta to‘lov)`,
    `Umumiy qarzdorlik: ${formatMoney(debt)} so‘m`,
    `Davomat: keldi ${attendanceCounts.present}, kechikdi ${attendanceCounts.late}, kelmadi ${attendanceCounts.absent}, sababli ${attendanceCounts.excused}`,
    `Yangi lidlar: ${leads.length}`,
    `Bugun tug‘ilgan kun: ${birthdaysToday}`,
    `Platforma obunalari tushumi: ${formatMoney(billingRevenue)} so‘m`
  ]
  return {
    title,
    fromDate: startDate,
    toDate: endDate,
    text: lines.join('\n'),
    stats: {
      activeCompanies: companies.length,
      activeStudents: activeStudents.length,
      newStudents: newStudents.length,
      paymentsCount: payments.length,
      revenue,
      debt,
      attendance: attendanceCounts,
      leads: leads.length,
      birthdaysToday,
      billingRevenue
    }
  }
}

async function deliverPendingOwnerReports() {
  const snapshot = await readDatabase()
  const pending = (snapshot.ownerReports || [])
    .filter((report) => report.delivery === 'pending' && Number(report.attempts || 0) < 3)
    .slice(0, 5)
  if (!pending.length) return
  const { sendOwnerTelegramMessage } = await import('./owner-telegram-assistant.js')
  for (const report of pending) {
    let sent = false
    try {
      sent = await sendOwnerTelegramMessage(report.text)
    } catch (error) {
      await mutateDatabase((db) => {
        const target = (db.ownerReports || []).find((entry) => entry.id === report.id)
        if (!target) return
        target.attempts = Number(target.attempts || 0) + 1
        target.error = String(error?.message || error).slice(0, 300)
        if (target.attempts >= 3) target.delivery = 'failed'
      })
      continue
    }
    if (!sent) continue
    await mutateDatabase((db) => {
      const target = (db.ownerReports || []).find((entry) => entry.id === report.id)
      if (!target) return
      target.delivery = 'sent'
      target.sentAt = new Date().toISOString()
    })
  }
}

export async function runDailyAutomation(now = new Date()) {
  if (running) return null
  running = true
  try {
    const parts = tashkentParts(now)
    const date = `${parts.year}-${parts.month}-${parts.day}`
    const backup = await createDailyBackup({ date })
    await deliverPendingOwnerReports()

    const snapshot = await readDatabase()
    const existing = snapshot.ownerReports || []
    const wanted = []
    if (Number(parts.hour) >= REPORT_HOUR) {
      if (!existing.some((report) => report.type === 'daily' && report.date === date)) {
        wanted.push({ type: 'daily', date, fromDate: date, toDate: date })
      }
      if (parts.weekday === 'Sun' && !existing.some((report) => report.type === 'weekly' && report.date === date)) {
        wanted.push({ type: 'weekly', date, fromDate: addDays(date, -6), toDate: date })
      }
    }

    if (wanted.length) {
      await mutateDatabase((db) => {
        db.ownerReports = db.ownerReports || []
        for (const spec of wanted) {
          if (db.ownerReports.some((report) => report.type === spec.type && report.date === spec.date)) continue
          const report = buildOwnerReport(db, { ...spec, generatedAt: now })
          db.ownerReports.push({
            id: newId(),
            type: spec.type,
            date: spec.date,
            ...report,
            delivery: 'pending',
            attempts: 0,
            createdAt: now.toISOString()
          })
        }
        if (db.ownerReports.length > REPORT_KEEP_LIMIT) {
          db.ownerReports = db.ownerReports.slice(-REPORT_KEEP_LIMIT)
        }
      })
      await deliverPendingOwnerReports()
    }
    return { backup, generated: wanted.length }
  } catch (error) {
    console.error('[Daily automation] Xatolik:', error?.message || error)
    return null
  } finally {
    running = false
  }
}

export function startDailyAutomation() {
  if (timer) return
  void runDailyAutomation()
  timer = setInterval(() => {
    void runDailyAutomation()
  }, 60_000)
  timer.unref?.()
}
