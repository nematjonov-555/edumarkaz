import crypto from 'node:crypto'
import { formatDebtMonth, formatDebtAmount } from './payment-reminders.js'

const METHOD_LABELS = {
  naqd: 'Naqd pul',
  karta: 'Plastik karta',
  bank: 'Bank o‘tkazmasi',
  boshqa: 'Boshqa'
}

export function createPaymentReceiptNo(now = new Date()) {
  const date = now.toISOString().slice(0, 10).replace(/-/g, '')
  return `CHK-${date}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

export function monthlyPaymentReceiptText({
  companyName = '',
  receiptNo = '',
  studentName = '',
  groupName = '',
  month = '',
  amount = 0,
  method = 'naqd',
  paidAt = '',
  remaining = null,
  note = ''
} = {}) {
  const methodLabel = METHOD_LABELS[method] || method || 'Naqd pul'
  const lines = [
    'OYLIK TO‘LOV KVITANSIYASI',
    receiptNo ? `Kvitansiya raqami: ${receiptNo}` : '',
    companyName ? `Markaz: ${companyName}` : '',
    studentName ? `O‘quvchi: ${studentName}` : '',
    groupName ? `Guruh: ${groupName}` : '',
    month ? `Hisob-kitob oyi: ${formatDebtMonth(month)}` : '',
    `To‘lov summasi: ${formatDebtAmount(amount)} so‘m`,
    `To‘lov usuli: ${methodLabel}`,
    paidAt ? `To‘lov sanasi: ${paidAt}` : '',
    remaining !== null && remaining !== undefined ? `Qolgan oylik qarz: ${formatDebtAmount(remaining)} so‘m` : '',
    note ? `Izoh: ${note}` : '',
    'Oylik to‘lov tasdiqlandi.'
  ]
  return lines.filter(Boolean).join('\n')
}

export { METHOD_LABELS as PAYMENT_RECEIPT_METHOD_LABELS }
