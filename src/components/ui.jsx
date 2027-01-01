import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  LuX, LuCopy, LuCheck, LuTriangleAlert, LuLoaderCircle, LuChevronLeft, LuChevronRight, LuCalendarDays
} from 'react-icons/lu'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'

const MONTH_NAMES = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  ru: ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
}

function formatMonthLabel(value, language) {
  const [year, month] = String(value).slice(0, 7).split('-').map(Number)
  if (!year || month < 1 || month > 12) return String(value)
  const code = language === 'ru' ? 'ru' : language === 'en' ? 'en' : 'uz'
  return `${MONTH_NAMES[code][month - 1]} ${year}`
}

export function Spinner({ className = 'h-5 w-5' }) {
  return <LuLoaderCircle className={`animate-spin ${className}`} />
}

export function MonthSelector({ value, language, onChange, t }) {
  const today = new Date()
  const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  const currentDate = `${currentMonth}-${String(today.getDate()).padStart(2, '0')}`
  const month = String(value).slice(0, 7)
  const includesDay = String(value).length > 7
  const label = formatMonthLabel(month, language)

  const shiftMonth = (amount) => {
    const [year, monthNumber] = month.split('-').map(Number)
    const target = new Date(year, monthNumber - 1 + amount, 1)
    const targetMonth = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`
    let nextValue = targetMonth

    if (includesDay) {
      const day = Number(String(value).slice(8, 10))
      const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
      nextValue += `-${String(Math.min(day, lastDay)).padStart(2, '0')}`
    }

    const latestValue = includesDay ? currentDate : currentMonth
    onChange(nextValue > latestValue ? latestValue : nextValue)
  }

  return (
    <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1">
      <button type="button" onClick={() => shiftMonth(-1)} aria-label={t('Oldingi oy')} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900">
        <LuChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[126px] text-center text-xs font-extrabold capitalize text-slate-800">{label}</span>
      <button type="button" onClick={() => shiftMonth(1)} aria-label={t('Keyingi oy')} disabled={month >= currentMonth} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30">
        <LuChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}

export function DatePicker({ value, onChange, min, max, disabled = false, required = false, className = '', ariaLabel }) {
  const { language, t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })
  const pickerRef = useRef(null)
  const calendarRef = useRef(null)
  const triggerRef = useRef(null)
  const [calendarPosition, setCalendarPosition] = useState(null)
  const selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? new Date(`${value}T00:00:00`) : null
  const [year, monthNumber] = visibleMonth.split('-').map(Number)
  const firstDay = new Date(year, monthNumber - 1, 1)
  const leadingDays = (firstDay.getDay() + 6) % 7
  const daysInMonth = new Date(year, monthNumber, 0).getDate()
  const monthLabel = formatMonthLabel(visibleMonth, language)

  useEffect(() => {
    if (!open) return undefined
    const closeOutside = (event) => {
      if (!pickerRef.current?.contains(event.target) && !calendarRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open) return undefined
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.min(320, window.innerWidth - 16)
      const height = Math.min(320, window.innerHeight - 16)
      const spaceBelow = window.innerHeight - rect.bottom - 8
      const spaceAbove = rect.top - 8
      const openAbove = spaceBelow < height && spaceAbove > spaceBelow
      const top = Math.max(8, Math.min(
        openAbove ? rect.top - height - 8 : rect.bottom + 8,
        window.innerHeight - height - 8
      ))
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
      setCalendarPosition({ left, top, width, maxHeight: height })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, visibleMonth])

  const canNavigate = (amount) => {
    const next = new Date(year, monthNumber - 1 + amount, 1)
    const nextKey = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`
    return (!min || nextKey >= min.slice(0, 7)) && (!max || nextKey <= max.slice(0, 7))
  }
  const isDisabledDate = (date) => Boolean((min && date < min) || (max && date > max))
  const openCalendar = () => {
    const initial = selectedDate || new Date()
    setVisibleMonth(`${initial.getFullYear()}-${String(initial.getMonth() + 1).padStart(2, '0')}`)
    setOpen((current) => !current)
  }
  const changeInput = (event) => {
    const next = event.target.value
    onChange(next)
    if (next) setVisibleMonth(next.slice(0, 7))
  }

  return (
    <div ref={pickerRef} className="relative">
      <div className="relative">
        <input
          type="date"
          className={`input w-full pr-11 ${className}`}
          value={value || ''}
          onChange={changeInput}
          min={min}
          max={max}
          disabled={disabled}
          required={required}
          aria-label={t(ariaLabel || 'Sana')}
        />
        <button ref={triggerRef} type="button" onClick={openCalendar} disabled={disabled} aria-label={t('Sana tanlash')} aria-expanded={open}
          className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-electric disabled:opacity-40">
          <LuCalendarDays className="h-4 w-4" />
        </button>
      </div>
      {open && calendarPosition && createPortal(
        <div ref={calendarRef} role="dialog" aria-label={t('Sana tanlash')} style={{ position: 'fixed', left: calendarPosition.left, top: calendarPosition.top, width: calendarPosition.width, maxHeight: calendarPosition.maxHeight }}
          className="nur-popover z-[2200] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between gap-2">
            <button type="button" onClick={() => canNavigate(-1) && setVisibleMonth(() => {
              const next = new Date(year, monthNumber - 2, 1)
              return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`
            })} disabled={!canNavigate(-1)} aria-label={t('Oldingi oy')} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30">
              <LuChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-extrabold capitalize text-slate-800">{monthLabel}</span>
            <button type="button" onClick={() => canNavigate(1) && setVisibleMonth(() => {
              const next = new Date(year, monthNumber, 1)
              return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`
            })} disabled={!canNavigate(1)} aria-label={t('Keyingi oy')} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30">
              <LuChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((day) => <span key={day} className="py-1.5 text-center text-[10px] font-bold text-slate-400">{t(day)}</span>)}
            {Array.from({ length: leadingDays }, (_, index) => <span key={`empty-${index}`} />)}
            {Array.from({ length: daysInMonth }, (_, index) => {
              const day = index + 1
              const date = `${visibleMonth}-${String(day).padStart(2, '0')}`
              const today = new Date()
              const isToday = date === `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
              const isSelected = date === value
              return (
                <button key={date} type="button" disabled={disabled || isDisabledDate(date)} onClick={() => { onChange(date); setOpen(false) }}
                  aria-pressed={isSelected} className={`grid h-9 place-items-center rounded-lg text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-25 ${isSelected ? 'bg-electric text-white' : isToday ? 'border border-electric text-electric' : 'text-slate-700 hover:bg-blue-50 hover:text-electric'}`}>
                  {day}
                </button>
              )
            })}
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

export function PageLoader({ label = 'Yuklanmoqda...' }) {
  const { t } = useLanguage()
  return (
    <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 text-slate-500">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-soft">
        <Spinner className="h-6 w-6 text-electric" />
      </div>
      <p className="text-sm font-semibold">{t(label)}</p>
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  const { t } = useLanguage()
  return (
    <div className="card flex flex-col items-center justify-center gap-4 p-10 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-red-500">
        <LuTriangleAlert className="h-6 w-6" />
      </div>
      <div>
        <p className="font-bold text-slate-800">{t('Ma’lumotni yuklab bo‘lmadi')}</p>
        <p className="mt-1 text-sm text-slate-500">{message}</p>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-light">
          {t('Qayta urinish')}
        </button>
      )}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  const { t } = useLanguage()
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-white/45 px-6 py-14 text-center">
      {Icon && (
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-electric shadow-soft">
          <Icon className="h-7 w-7" />
        </div>
      )}
      <div>
        <p className="text-base font-extrabold text-slate-800">{t(title)}</p>
        {description && <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">{t(description)}</p>}
      </div>
      {action}
    </div>
  )
}

export function PageHeader({ eyebrow, title, description, action }) {
  const { t } = useLanguage()
  return (
    <div className="mb-7 flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-electric">{t(eyebrow)}</p>}
        <h1 className="font-display text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">{t(title)}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">{t(description)}</p>}
      </div>
      {action && <div className="flex min-w-0 flex-wrap items-center gap-2 [&>div]:min-w-0 [&>div]:flex-wrap [&>div]:gap-2">{action}</div>}
    </div>
  )
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'blue', variant = 'default' }) {
  const { t } = useLanguage()
  const tones = {
    blue: 'bg-blue-50 text-electric',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    slate: 'bg-slate-100 text-slate-600'
  }
  return (
    <div className={`card min-w-0 p-4 sm:p-5 ${variant === 'workspace' ? 'workspace-stat-card' : ''}`}>
      {variant === 'workspace' ? (
        <>
          <div className="flex min-w-0 items-center justify-between gap-3">
            <p className="workspace-stat-label min-w-0 text-xs font-bold">{t(label)}</p>
            {Icon && (
              <span className={`workspace-stat-icon grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${tones[tone]}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            )}
          </div>
          <div className="workspace-stat-reading mt-4 border-t pt-3">
            <p className="workspace-stat-value text-2xl font-extrabold tracking-tight [overflow-wrap:anywhere]">{value}</p>
            {hint && <p className="workspace-stat-hint mt-1 text-xs font-medium">{t(hint)}</p>}
          </div>
        </>
      ) : (
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{t(label)}</p>
            <p className="mt-2 text-xl font-extrabold tracking-tight text-slate-950 [overflow-wrap:anywhere] sm:text-2xl">{value}</p>
            {hint && <p className="mt-1 text-xs font-medium text-slate-500">{t(hint)}</p>}
          </div>
          {Icon && (
            <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>
              <Icon className="h-5 w-5" />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function Field({ label, hint, children, className = '' }) {
  const { t } = useLanguage()
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{t(label)}</span>}
      {children}
      {hint && <span className="mt-1 block text-[11px] font-medium leading-4 text-slate-400">{t(hint)}</span>}
    </label>
  )
}

export function ButtonSelect({ value, onChange, options, className = '', placeholder = 'Tanlang', disabled = false, ariaLabel }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [menuPosition, setMenuPosition] = useState(null)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const menuRef = useRef(null)
  const selected = options.find((option) => String(option.value) === String(value))

  useEffect(() => {
    if (!open) return undefined
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open) return undefined
    const updatePosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (!rect) return
      const menuHeight = Math.min(256, options.length * 48 + 12)
      const spaceBelow = window.innerHeight - rect.bottom - 8
      const spaceAbove = rect.top - 8
      const openAbove = spaceBelow < menuHeight && spaceAbove > spaceBelow
      const availableHeight = Math.max(80, openAbove ? spaceAbove : spaceBelow)
      const maxHeight = Math.min(menuHeight, availableHeight)
      const top = Math.max(8, Math.min(
        openAbove ? rect.top - maxHeight - 8 : rect.bottom + 8,
        window.innerHeight - maxHeight - 8
      ))
      const width = Math.min(rect.width, window.innerWidth - 16)
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
      setMenuPosition({ left, top, width, maxHeight })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, options.length])

  const choose = (option) => {
    onChange?.({ target: { value: option.value } })
    setOpen(false)
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="input flex items-center justify-between gap-3 text-left disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className={selected ? 'truncate text-slate-800' : 'truncate text-slate-400'}>{t(selected?.label || placeholder)}</span>
        <span className={`shrink-0 text-[10px] text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}>▼</span>
      </button>
      {open && menuPosition && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          style={{ position: 'fixed', left: menuPosition.left, top: menuPosition.top, width: menuPosition.width, maxHeight: menuPosition.maxHeight }}
          className="nur-popover z-[2200] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
          {options.map((option) => {
            const active = String(option.value) === String(value)
            return (
              <button
                type="button"
                role="option"
                aria-selected={active}
                key={option.value}
                onClick={() => choose(option)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition ${active ? 'bg-blue-50 text-electric' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
              >
                <span className="min-w-0">
                  <span className="block truncate">{t(option.label)}</span>
                  {option.description && <span className="mt-0.5 block truncate text-[10px] font-medium text-slate-400">{t(option.description)}</span>}
                </span>
                {active && <LuCheck className="h-4 w-4 shrink-0" />}
              </button>
            )
          })}
        </div>,
        document.body
      )}
    </div>
  )
}

export function Modal({ open, onClose, title, description, children, size = 'md', footer }) {
  const { t } = useLanguage()
  useEffect(() => {
    if (!open) return undefined
    const handler = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', handler)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handler)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl'
  }
  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end justify-center p-0 sm:items-center sm:p-5">
      <button
        type="button"
        aria-label={t('Yopish')}
        className="nur-modal-scrim absolute inset-0 bg-[#020817]/65 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`nur-modal relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-white/70 bg-[#f8fbff] p-5 shadow-2xl sm:rounded-3xl sm:p-7 ${sizes[size] || sizes.md}`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-extrabold tracking-tight text-slate-950">{t(title)}</h3>
            {description && <p className="mt-1 text-sm leading-5 text-slate-500">{t(description)}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 active:scale-95"
          >
            <LuX className="h-4 w-4" />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-5">{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmText = "O'chirish", loading, danger = true }) {
  const { t } = useLanguage()
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-light" onClick={onClose}>{t('Bekor qilish')}</button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={danger ? 'btn-danger' : 'btn-primary'}
          >
            {loading && <Spinner className="h-4 w-4" />}
            {t(confirmText)}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-800">
        <LuTriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
        <p>{t('Bu amalni qaytarish mumkin emas. Ma’lumotlar serverda xavfsiz saqlanadi, lekin ro‘yxatdan yashiriladi.')}</p>
      </div>
    </Modal>
  )
}

export function CopyButton({ value, label = 'Nusxalash', dark = false, className = '' }) {
  const { t } = useLanguage()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(value ?? ''))
      toast.success(t('Nusxalandi'))
    } catch {
      toast.error(t('Nusxalab bo‘lmadi. Qiymatni qo‘lda belgilang.'))
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition active:scale-95 ${
        dark
          ? 'border border-white/15 bg-white/10 text-white hover:bg-white/20'
          : 'border border-slate-200 bg-white text-slate-600 hover:border-electric/30 hover:text-electric'
      } ${className}`}
    >
      <LuCopy className="h-3.5 w-3.5" />
      {t(label)}
    </button>
  )
}

export function CredentialModal({ open, onClose, credentials, title = "Yangi hisob ma'lumotlari" }) {
  const { t } = useLanguage()
  if (!credentials) return null
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={t('Parol xavfsizligi uchun faqat shu oynada bir marta ko‘rsatiladi. Uni xavfsiz joyda saqlang.')}
      size="md"
      footer={<button type="button" className="btn-primary" onClick={onClose}>{t('Tushundim, saqladim')}</button>}
    >
      <div className="space-y-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{t('Login')}</p>
          <div className="mt-1 flex items-center justify-between gap-3">
            <code className="text-base font-bold text-slate-900">{credentials.login}</code>
            <CopyButton value={credentials.login} />
          </div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-blue-500">{t('Parol')}</p>
          <div className="mt-1 flex items-center justify-between gap-3">
            <code className="text-base font-bold text-blue-950">{credentials.password}</code>
            <CopyButton value={credentials.password} />
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium leading-5 text-amber-800">
          <LuTriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {t('Bu parol boshqa ko‘rsatilmaydi. Foydalanuvchi birinchi kirishda parolni almashtirishi tavsiya etiladi.')}
        </div>
      </div>
    </Modal>
  )
}

export function Badge({ children, className = '' }) {
  return <span className={`badge ${className}`}>{children}</span>
}

export function StatusBadge({ status, map }) {
  const { t } = useLanguage()
  return <span className={`badge ${map[status]?.color || 'bg-slate-100 text-slate-600'}`}>{t(map[status]?.label || status)}</span>
}
