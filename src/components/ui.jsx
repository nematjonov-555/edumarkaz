import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LuX, LuCopy, LuCheck, LuTriangleAlert, LuLoaderCircle, LuChevronLeft, LuChevronRight } from 'react-icons/lu'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'

export function Spinner({ className = 'h-5 w-5' }) {
  return <LuLoaderCircle className={`animate-spin ${className}`} />
}

export function MonthSelector({ value, language, onChange, t }) {
  const today = new Date()
  const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  const currentDate = `${currentMonth}-${String(today.getDate()).padStart(2, '0')}`
  const month = String(value).slice(0, 7)
  const includesDay = String(value).length > 7
  const locale = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'
  const label = new Date(`${month}-01T00:00:00`).toLocaleDateString(locale, { month: 'long', year: 'numeric' })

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
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-electric">{t(eyebrow)}</p>}
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">{t(title)}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">{t(description)}</p>}
      </div>
      {action}
    </div>
  )
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'blue' }) {
  const { t } = useLanguage()
  const tones = {
    blue: 'bg-blue-50 text-electric',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    slate: 'bg-slate-100 text-slate-600'
  }
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{t(label)}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">{value}</p>
          {hint && <p className="mt-1 text-xs font-medium text-slate-500">{t(hint)}</p>}
        </div>
        {Icon && (
          <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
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
      const menuHeight = Math.min(256, options.length * 60 + 12)
      const spaceBelow = window.innerHeight - rect.bottom - 8
      const spaceAbove = rect.top - 8
      const openAbove = spaceBelow < Math.min(menuHeight, 180) && spaceAbove > spaceBelow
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
          className="z-[120] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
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
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-5">
      <button
        type="button"
        aria-label={t('Yopish')}
        className="absolute inset-0 bg-[#020817]/65 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-white/70 bg-[#f8fbff] p-5 shadow-2xl sm:rounded-3xl sm:p-7 ${sizes[size] || sizes.md}`}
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
