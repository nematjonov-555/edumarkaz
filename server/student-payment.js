import { studentGroupIds } from './student-coins.js'
import { todayISO } from './utils.js'

export function groupMonthlyFee(student, group) {
  const studentFee = Number(student.monthlyFeesByGroup?.[group.id] ?? student.monthlyFee ?? 0)
  return studentFee > 0 ? studentFee : Number(group.monthlyFee || 0)
}

export function monthlyPaymentInfo(db, companyId, student, group, month) {
  const fee = groupMonthlyFee(student, group)
  const groupIds = studentGroupIds(student)
  const paid = (db.payments || [])
    .filter((payment) => {
      if (payment.companyId !== companyId || payment.studentId !== student.id) return false
      const monthMatches = String(payment.monthKey || payment.paidAt || '').slice(0, 7) === month
      const groupMatches = payment.groupId
        ? payment.groupId === group.id
        : groupIds.length === 1 && groupIds[0] === group.id
      const isMonthly = payment.paymentType === 'monthly' || !payment.paymentType
      return monthMatches && groupMatches && isMonthly
    })
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const remaining = Math.max(0, fee - paid)
  const today = todayISO()
  const beforeDeadline = month > today.slice(0, 7) || (month === today.slice(0, 7) && Number(today.slice(8, 10)) <= 15)
  const status = fee <= 0 ? 'not_set' : remaining === 0 ? 'paid' : beforeDeadline ? 'pending' : 'overdue'
  return { fee, paid, remaining, status, month }
}
