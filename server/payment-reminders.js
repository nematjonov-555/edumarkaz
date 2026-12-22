import { monthlyPaymentInfo } from './student-payment.js'
import { queueParentNotification, queueStudentNotification } from './notification-queue.js'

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
    const target = student.telegramChatId ? 'student' : student.parentTelegramChatId ? 'parent' : ''
    debtors.push({
      studentId: student.id,
      fullName: student.fullName || "O'quvchi",
      groups: items,
      total,
      target
    })
  }
  return debtors.sort((a, b) => a.fullName.localeCompare(b.fullName))
}

export function debtReminderText(debtor, month) {
  const period = formatDebtMonth(month)
  const lines = debtor.target === 'parent'
    ? [
        'Hurmatli ota-ona!',
        `Farzandingiz ${debtor.fullName} bo‘yicha ${period} uchun oylik to‘lov qarzi:`
      ]
    : [
        `Hurmatli ${debtor.fullName}!`,
        `${period} uchun oylik to‘lov qarzingiz:`
      ]
  for (const item of debtor.groups) {
    lines.push(`• ${item.groupName}: ${formatDebtAmount(item.remaining)} so‘m`)
  }
  lines.push(`Jami qarz: ${formatDebtAmount(debtor.total)} so‘m.`)
  lines.push('Iltimos, to‘lovni markaz administratoriga amalga oshiring.')
  return lines.join('\n')
}

export function queueMonthlyDebtReminders(db, companyId, month) {
  const debtors = monthlyDebtors(db, companyId, month)
  let queued = 0
  let studentQueued = 0
  let parentQueued = 0
  let unlinked = 0
  const unlinkedDebtors = []
  const title = 'Oylik to‘lov eslatmasi'
  for (const debtor of debtors) {
    const student = db.students.find((entry) =>
      entry.id === debtor.studentId && entry.companyId === companyId && !entry.deletedAt
    )
    if (!student || !debtor.target) {
      unlinked += 1
      unlinkedDebtors.push({ studentId: debtor.studentId, fullName: debtor.fullName })
      continue
    }
    const text = debtReminderText(debtor, month)
    const notification = debtor.target === 'student'
      ? queueStudentNotification(db, student, { type: 'payment-reminder', title, text })
      : queueParentNotification(db, student, { type: 'payment-reminder', title, text })
    if (notification?.status === 'queued') {
      queued += 1
      if (debtor.target === 'student') studentQueued += 1
      else parentQueued += 1
    } else {
      unlinked += 1
      unlinkedDebtors.push({ studentId: debtor.studentId, fullName: debtor.fullName })
    }
  }
  return {
    month,
    totalDebtors: debtors.length,
    queued,
    studentQueued,
    parentQueued,
    unlinked,
    unlinkedDebtors,
    totalAmount: debtors.reduce((sum, debtor) => sum + debtor.total, 0),
    debtors: debtors.map((debtor) => ({
      studentId: debtor.studentId,
      fullName: debtor.fullName,
      groups: debtor.groups.map((item) => ({
        groupId: item.groupId,
        groupName: item.groupName,
        remaining: item.remaining
      })),
      total: debtor.total,
      target: debtor.target
    }))
  }
}
