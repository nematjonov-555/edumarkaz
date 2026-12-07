import { isAmountsHidden } from './amountVisibility.js'

export function money(value, withCurrency = true, allowMask = true) {
  const language = typeof document === 'undefined' ? 'uz' : document.documentElement.lang
  const formatted = new Intl.NumberFormat(activeLocale()).format(Number(value || 0))
  const currency = language === 'uz' ? 'so‘m' : 'UZS'
  const result = withCurrency ? `${formatted} ${currency}` : formatted
  return allowMask && isAmountsHidden() ? (withCurrency ? `**** ${currency}` : '****') : result
}

export function compact(value) {
  const n = Number(value || 0)
  if (n >= 1000000000) return `${(n / 1000000000).toFixed(1)} mlrd`
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)} mln`
  if (n >= 1000) return `${(n / 1000).toFixed(0)} ming`
  return String(n)
}

function activeLocale() {
  const language = typeof document === 'undefined' ? 'uz' : document.documentElement.lang
  return language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'
}

export function dateUz(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(activeLocale(), { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

export function dateTimeUz(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(activeLocale(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

export function todayInput() {
  return new Date().toISOString().slice(0, 10)
}

export function monthUz(value) {
  if (!value) return '—'
  const date = new Date(`${value}-01T00:00:00`)
  return new Intl.DateTimeFormat(activeLocale(), { month: 'long', year: 'numeric' }).format(date)
}

export const ROLE_LABELS = {
  owner: 'Platforma egasi',
  boshliq: 'Boshliq / Rahbar',
  menejer: 'Menejer',
  xodim: 'O‘qituvchi'
}

export const LEAD_STATUSES = [
  { value: 'yangi', label: 'Yangi lid', color: 'bg-sky-100 text-sky-700' },
  { value: 'aloqa', label: "Aloqada", color: 'bg-blue-100 text-blue-700' },
  { value: 'sinov', label: "Sinov darsi", color: 'bg-amber-100 text-amber-700' },
  { value: 'yozildi', label: "O'quvchi bo'ldi", color: 'bg-emerald-100 text-emerald-700' },
  { value: "yo'qotilgan", label: "Yo'qotilgan", color: 'bg-slate-200 text-slate-600' }
]

export const STUDENT_STATUSES = [
  { value: 'faol', label: 'Faol', color: 'bg-emerald-100 text-emerald-700' },
  { value: 'muzlatilgan', label: 'Muzlatilgan', color: 'bg-amber-100 text-amber-700' },
  { value: 'bitirgan', label: 'Bitirgan', color: 'bg-slate-200 text-slate-600' }
]

export const ATTENDANCE_STATUSES = [
  { value: 'present', label: 'Keldi', color: 'bg-emerald-500 text-white', soft: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  { value: 'late', label: 'Kechikdi', color: 'bg-amber-500 text-white', soft: 'border-amber-200 bg-amber-50 text-amber-700' },
  { value: 'absent', label: 'Kelmadi', color: 'bg-red-500 text-white', soft: 'border-red-200 bg-red-50 text-red-700' },
  { value: 'excused', label: 'Sababli', color: 'bg-slate-500 text-white', soft: 'border-slate-200 bg-slate-50 text-slate-700' }
]

export const PAYMENT_METHODS = [
  { value: 'naqd', label: 'Naqd' },
  { value: 'karta', label: 'Karta' },
  { value: 'bank', label: 'Bank o‘tkazmasi' },
  { value: 'boshqa', label: 'Boshqa' }
]

export const BILLING_STATUS = {
  none: { label: 'Yuborilmagan', color: 'bg-slate-100 text-slate-600' },
  pending: { label: "Ko'rib chiqilmoqda", color: 'bg-amber-100 text-amber-700' },
  approved: { label: 'Tasdiqlangan', color: 'bg-emerald-100 text-emerald-700' },
  rejected: { label: 'Rad etilgan', color: 'bg-red-100 text-red-700' }
}

export const DAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']

export function initials(name) {
  return String(name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export function daysLabel(days = []) {
  const language = typeof document === 'undefined' ? 'uz' : document.documentElement.lang
  if (!days.length) {
    return language === 'ru' ? 'Расписание не указано' : language === 'en' ? 'No schedule set' : 'Jadval kiritilmagan'
  }
  const weekdays = language === 'ru'
    ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
    : language === 'en'
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : DAYS
  return days.map((day) => {
    const index = DAYS.indexOf(day)
    return index === -1 ? day : weekdays[index]
  }).join(' · ')
}
