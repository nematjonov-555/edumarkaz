import { useState } from 'react'
import { toast } from 'sonner'
import { Modal, Spinner } from './ui.jsx'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { useLanguage } from '../lib/language.jsx'
import { LuEye, LuEyeOff, LuKeyRound } from 'react-icons/lu'

export default function PasswordChangeModal({ open, onClose }) {
  const { t } = useLanguage()
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (form.newPassword !== form.confirm) {
      toast.error(t('Yangi parollar mos kelmadi.'))
      return
    }
    setLoading(true)
    try {
      const data = await api('/auth/change-password', { method: 'POST', body: form })
      toast.success(data.message)
      setForm({ currentPassword: '', newPassword: '', confirm: '' })
      onClose()
    } catch (error) {
      handleError(error, false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('Parolni almashtirish')}
      description={t('Xavfsizlik uchun joriy parolni tasdiqlang. Yangi parol kamida 8 belgi, harf va raqamdan iborat bo‘lsin.')}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-light" onClick={onClose}>{t('Bekor qilish')}</button>
          <button type="submit" form="change-password-form" className="btn-primary" disabled={loading}>
            {loading && <Spinner className="h-4 w-4" />}
            {t('Parolni yangilash')}
          </button>
        </>
      }
    >
      <form id="change-password-form" onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="label">{t('Joriy parol')}</span>
          <input type="password" className="input" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} required />
        </label>
        <label className="block">
          <span className="label">{t('Yangi parol')}</span>
          <div className="relative">
            <input type={show ? 'text' : 'password'} className="input pr-11" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} required />
            <button
              type="button"
              onClick={() => setShow(!show)}
              title={t(show ? 'Parolni yashirish' : 'Parolni ko‘rsatish')}
              aria-label={t(show ? 'Parolni yashirish' : 'Parolni ko‘rsatish')}
              aria-pressed={show}
              className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-slate-500 transition hover:bg-violet-100 hover:text-violet-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600"
            >
              {show ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}
            </button>
          </div>
        </label>
        <label className="block">
          <span className="label">{t('Yangi parolni tasdiqlang')}</span>
          <input type="password" className="input" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required />
        </label>
        <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-700">
          <LuKeyRound className="mt-0.5 h-4 w-4 shrink-0" />
          {t('Parol o‘zgargach boshqa qurilmalardagi sessiyalar yopiladi.')}
        </div>
      </form>
    </Modal>
  )
}
