import { newId } from './db.js'
import { monthlyPaymentInfo } from './student-payment.js'

const MONTH_NAMES = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avgust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'
]

export function validPaymentMonth(month) {
  const value = String(month || '')
  return /^\d{4}-\d{2}$/.test(value) && Number(value.slice(5, 7)) >= 1 && Number(value.slice(5, 7)) <= 12
}

export function formatDebtMonth(month) {
  const value = String(month || '')
  if (!validPaymentMonth(value)) return value
  return `${value.slice(0, 4)}-yil ${MONTH_NAMES[Number(value.slice(5, 7)) - 1]} oyi`
}

export function formatDebtMonthName(month) {
  if (!validPaymentMonth(month)) return ''
  return MONTH_NAMES[Number(String(month).slice(5, 7)) - 1]
}

export function formatDebtAmount(amount) {
  return String(Math.round(Number(amount || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

function studentGroupIds(student) {
  const ids = Array.isArray(student.groupIds) ? student.groupIds : [student.groupId]
  return [...new Set(ids.filter(Boolean))]
}

export function monthlyDebtors(db, companyId, month) {
  if (!validPaymentMonth(month)) return []
  const groups = (db.groups || []).filter((group) => group.companyId === companyId && !group.deletedAt)
  const students = (db.students || []).filter((student) =>
    student.companyId === companyId && !student.deletedAt && student.status === 'faol'
  )
  const debtors = []
  for (const student of students) {
    const groupIds = studentGroupIds(student)
    const items = groups
      .filter((group) => groupIds.includes(group.id))
      .map((group) => {
        const info = monthlyPaymentInfo(db, companyId, student, group, month)
        return info.fee > 0 && info.remaining > 0
          ? { groupId: group.id, groupName: group.name, remaining: info.remaining }
          : null
      })
      .filter(Boolean)
    if (!items.length) continue
    const total = items.reduce((sum, item) => sum + item.remaining, 0)
    debtors.push({
      studentId: student.id,
      fullName: student.fullName || "O'quvchi",
      phone: student.phone || '',
      parentPhone: student.parentPhone || '',
      groups: items,
      total
    })
  }
  return debtors.sort((a, b) => a.fullName.localeCompare(b.fullName))
}

export function debtReminderText(debtor, month) {
  if (!validPaymentMonth(month)) return ''
  const monthName = formatDebtMonthName(month)
  const year = String(month).slice(0, 4)
  const blocks = (debtor.groups || []).map((item) => [
    `Guruh nomi: ${item.groupName}`,
    `Qarzdorlik oyi: ${monthName}`,
    `Qarzdorlik yili: ${year}`,
    `Qarzdorlik summasi: ${formatDebtAmount(item.remaining)} so‘m`
  ].join('\n'))
  const lines = [
    `Hurmatli ${debtor.fullName}!`,
    blocks.join('\n\n'),
    `Jami qarz: ${formatDebtAmount(debtor.total)} so‘m.`,
    'Iltimos, to‘lovni markaz administratoriga amalga oshiring.'
  ]
  return lines.filter(Boolean).join('\n')
}

export function recordMonthlyDebtReminders(db, companyId, month) {
  const debtors = monthlyDebtors(db, companyId, month)
  const title = 'Oylik to‘lov eslatmasi'
  const createdAt = new Date().toISOString()
  db.studentNotifications = db.studentNotifications || []
  for (const debtor of debtors) {
    db.studentNotifications.push({
      id: newId(),
      companyId,
      studentId: debtor.studentId,
      chatId: '',
      type: 'payment-reminder',
      title,
      text: debtReminderText(debtor, month),
      dedupeKey: '',
      replyMarkup: null,
      photoFile: '',
      status: 'delivered',
      createdAt
    })
  }
  return {
    month,
    totalDebtors: debtors.length,
    totalAmount: debtors.reduce((sum, debtor) => sum + debtor.total, 0),
    debtors: debtors.map((debtor) => ({
      studentId: debtor.studentId,
      fullName: debtor.fullName,
      groups: debtor.groups.map((item) => ({
        groupId: item.groupId,
        groupName: item.groupName,
        remaining: item.remaining
      })),
      total: debtor.total
    }))
  }
}
