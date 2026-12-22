import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { ROLE_LABELS, initials, dateTimeUz, money, todayInput } from '../lib/format.js'
import MoneyInput from '../components/MoneyInput.jsx'
import ExcelImportModal from '../components/ExcelImportModal.jsx'
import { PageHeader, PageLoader, ErrorState, EmptyState, Modal, Field, Spinner, ConfirmDialog, CredentialModal, CopyButton, ButtonSelect, MonthSelector } from '../components/ui.jsx'
import {
  LuUsersRound, LuPlus, LuSearch, LuTrash2, LuKeyRound, LuRefreshCcw, LuShieldCheck,
  LuUserRound, LuPhone, LuMail, LuCircleAlert, LuEye, LuEyeOff, LuSparkles, LuFileSpreadsheet,
  LuPencil, LuSend
} from 'react-icons/lu'

function makePassword() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const random = (length, alphabet) => Array.from(crypto.getRandomValues(new Uint32Array(length))).map((n) => alphabet[n % alphabet.length]).join('')
  return `Edu-${random(5, letters)}${random(4, digits)}`
}

const emptyForm = { fullName: '', login: '', phone: '', telegramPhone: '', role: 'menejer', password: '' }

export default function CompanyTeam() {
  const { t, language } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const isBoss = account?.user?.role === 'boshliq'

  const [users, setUsers] = useState([])
  const [payrollMonth, setPayrollMonth] = useState(todayInput().slice(0, 7))
  const [salaryForms, setSalaryForms] = useState({})
  const [salarySaving, setSalarySaving] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [editUser, setEditUser] = useState(null)
  const [editForm, setEditForm] = useState({ fullName: '', phone: '', telegramPhone: '' })
  const [editSaving, setEditSaving] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [saving, setSaving] = useState(false)
  const [credentials, setCredentials] = useState(null)
  const [remove, setRemove] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [resetting, setResetting] = useState(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api(`/company/users?month=${encodeURIComponent(payrollMonth)}`)
      setUsers(data.users)
      setSalaryForms(Object.fromEntries(data.users
        .filter((user) => user.role === 'xodim')
        .map((user) => [user.id, {
          type: user.compensation?.type || 'percentage',
          value: String(user.compensation?.value ?? 0)
        }])))
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [payrollMonth])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return users.filter((user) => !term || [user.fullName, user.login, user.phone, user.telegramPhone, ROLE_LABELS[user.role]]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(term)))
  }, [users, query])

  const counts = useMemo(() => ({
    total: users.length,
    managers: users.filter((u) => u.role === 'menejer').length,
    staff: users.filter((u) => u.role === 'xodim').length
  }), [users])

  const openCreate = () => {
    setForm({ ...emptyForm, password: makePassword() })
    setShowPassword(false)
    setFormOpen(true)
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const setEditField = (key) => (event) => setEditForm((current) => ({ ...current, [key]: event.target.value }))

  const openEdit = (user) => {
    setEditUser(user)
    setEditForm({
      fullName: user.fullName || '',
      phone: user.phone || '',
      telegramPhone: user.telegramPhone || ''
    })
  }

  const submitEdit = async (event) => {
    event.preventDefault()
    if (editForm.fullName.trim().length < 3) return toast.error(t("Xodim ismini to‘liq kiriting."))
    setEditSaving(true)
    try {
      const data = await api(`/company/users/${encodeURIComponent(editUser.id)}`, { method: 'PUT', body: editForm })
      toast.success(data.message)
      setEditUser(null)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setEditSaving(false)
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    if (form.fullName.trim().length < 3) return toast.error(t("Xodim ismini to‘liq kiriting."))
    if (form.login.trim().length < 3) return toast.error(t("Login kamida 3 belgidan iborat bo‘lsin."))
    if (form.password.length < 8) return toast.error(t("Parol kamida 8 belgidan iborat bo‘lsin."))
    setSaving(true)
    try {
      const data = await api('/company/users', { method: 'POST', body: form })
      toast.success(data.message)
      setFormOpen(false)
      setCredentials(data.credentials)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving(false)
    }
  }

  const confirmRemove = async () => {
    setRemoving(true)
    try {
      const data = await api(`/company/users/${remove.id}`, { method: 'DELETE' })
      toast.success(data.message)
      setRemove(null)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setRemoving(false)
    }
  }

  const resetPassword = async (user) => {
    if (!window.confirm(`${user.fullName}${t(' uchun vaqtinchalik parol yaratilsinmi? Eski sessiyalar yopiladi.')}`)) return
    setResetting(user.id)
    try {
      const data = await api(`/company/users/${user.id}/reset-password`, { method: 'POST' })
      toast.success(data.message)
      setCredentials({ login: user.login, password: data.password })
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setResetting(null)
    }
  }

  const saveSalary = async (user) => {
    const form = salaryForms[user.id] || {
      type: user.compensation?.type || 'percentage',
      value: String(user.compensation?.value || 0)
    }
    if (!['percentage', 'fixed'].includes(form.type)) return toast.error(t('Maosh turini tanlang.'))
    if (Number(form.value) < 0) return toast.error(t('Maosh qiymati noto‘g‘ri.'))
    setSalarySaving(user.id)
    try {
      const result = await api(`/company/users/${encodeURIComponent(user.id)}/compensation`, {
        method: 'PUT',
        body: { type: form.type, value: Number(form.value) }
      })
      toast.success(result.message)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSalarySaving('')
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Jamoa"
        title="Xodimlar va ruxsatlar"
        description="Menejer lidlar, o‘quvchilar va to‘lovlar bilan ishlaydi. Xodim faqat o‘ziga biriktirilgan lidlarni yangilaydi. Rahbar hisobi faqat platforma egasi tomonidan boshqariladi."
        action={
          <div className="flex gap-2">
            <button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>
            {isBoss && <button type="button" onClick={() => setImportOpen(true)} className="btn-light"><LuFileSpreadsheet className="h-4 w-4" />{t('Excel import')}</button>}
            {isBoss && <button type="button" onClick={openCreate} className="btn-primary"><LuPlus className="h-4 w-4" />{t('Xodim qo‘shish')}</button>}
          </div>
        }
      />

      {!isBoss && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-700">
          <LuShieldCheck className="h-4 w-4" />{t('Xodimlarni faqat markaz rahbari boshqaradi. Siz jamoani ko‘rishingiz mumkin.')}
        </div>
      )}

      {account?.subscription && (
        <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs font-semibold text-blue-700">
          {account.subscription.planName || t('Tarif')} · {t('O‘qituvchilar')}: {counts.staff}/{account.subscription.maxTeachers || t('cheksiz')}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: t('Jami xodim'), value: counts.total, icon: LuUsersRound, tone: 'bg-blue-50 text-electric' },
          { label: t('Menejerlar'), value: counts.managers, icon: LuShieldCheck, tone: 'bg-violet-50 text-violet-600' },
          { label: t('Xodimlar'), value: counts.staff, icon: LuUserRound, tone: 'bg-emerald-50 text-emerald-600' }
        ].map((item) => (
          <div key={item.label} className="card flex items-center justify-between p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{item.value}</p>
            </div>
            <span className={`grid h-10 w-10 place-items-center rounded-xl ${item.tone}`}><item.icon className="h-5 w-5" /></span>
          </div>
        ))}
      </div>

      <div className="card mt-4 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold text-slate-800">{t('O‘qituvchilar maoshi')}</p>
            <p className="mt-0.5 text-[10px] text-slate-400">{t('Guruhlaridagi shu oy tushumi asosida hisoblanadi.')}</p>
          </div>
          <MonthSelector value={payrollMonth} language={language} onChange={setPayrollMonth} t={t} />
        </div>
        <div className="relative">
          <LuSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder={t('Ism, login yoki telefon...')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {loading ? (
        <PageLoader label="Jamoa yuklanmoqda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={LuUsersRound} title="Xodim topilmadi" description={users.length ? "Qidiruvni o‘zgartiring." : isBoss ? "Menejer yoki xodim hisobini yarating." : "Hozircha xodimlar yo‘q."} action={!users.length && isBoss ? <button type="button" onClick={openCreate} className="btn-primary"><LuPlus className="h-4 w-4" />{t('Xodim qo‘shish')}</button> : null} />
        </div>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((user) => {
            const salaryForm = salaryForms[user.id] || {
              type: user.compensation?.type || 'percentage',
              value: String(user.compensation?.value || 0)
            }
            const previewSalary = salaryForm.type === 'fixed'
              ? Number(salaryForm.value || 0)
              : Math.round(Number(user.payroll?.collectedAmount || 0) * Number(salaryForm.value || 0) / 100)
            return (
            <div key={user.id} className="card p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-electric to-sky text-xs font-extrabold text-white">{initials(user.fullName)}</span>
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">{user.fullName}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-400">@{user.login}</p>
                  </div>
                </div>
                <span className={`badge ${user.role === 'boshliq' ? 'bg-violet-100 text-violet-700' : user.role === 'menejer' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {user.role === 'boshliq' && <LuShieldCheck className="h-3 w-3" />}
                  {t(ROLE_LABELS[user.role])}
                </span>
              </div>

              <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3 text-[11px]">
                <p className="flex items-center gap-2 text-slate-500"><LuPhone className="h-3.5 w-3.5 text-slate-400" />{user.phone || t('Telefon kiritilmagan')}</p>
                <p className="flex items-center gap-2 text-slate-500"><LuSend className="h-3.5 w-3.5 text-slate-400" />{user.telegramPhone || t('Telegram raqam kiritilmagan')}</p>
                <p className="flex items-center gap-2 text-slate-500"><LuKeyRound className="h-3.5 w-3.5 text-slate-400" />{user.lastLoginAt ? `${t('Oxirgi kirish')}: ${dateTimeUz(user.lastLoginAt)}` : t('Hali kirmagan')}</p>
                {user.mustChangePassword && <p className="flex items-center gap-2 font-semibold text-amber-600"><LuCircleAlert className="h-3.5 w-3.5" />{t('Parolni almashtirishi kerak')}</p>}
              </div>

              {user.role === 'xodim' && isBoss && (
                <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-white/80 p-2">
                      <p className="text-[9px] font-bold uppercase text-slate-400">{t('O‘quvchilar')}</p>
                      <p className="mt-1 text-xs font-extrabold text-slate-800">{user.payroll?.studentCount || 0}</p>
                    </div>
                    <div className="rounded-lg bg-white/80 p-2">
                      <p className="text-[9px] font-bold uppercase text-slate-400">{t('Oylik to‘lovlar')}</p>
                      <p className="mt-1 text-xs font-extrabold text-slate-800">{money(user.payroll?.monthlyTuitionDue || 0)}</p>
                    </div>
                    <div className="rounded-lg bg-white/80 p-2">
                      <p className="text-[9px] font-bold uppercase text-slate-400">{t('Shu oy yig‘ildi')}</p>
                      <p className="mt-1 text-xs font-extrabold text-slate-800">{money(user.payroll?.collectedAmount || 0)}</p>
                    </div>
                    <div className="rounded-lg bg-white/80 p-2">
                      <p className="text-[9px] font-bold uppercase text-slate-400">{t('O‘qituvchi maoshi')}</p>
                      <p className="mt-1 text-xs font-extrabold text-electric">{money(previewSalary)}</p>
                    </div>
                  </div>
                  {isBoss && (
                    <div className="mt-3 border-t border-blue-100 pt-3">
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-white p-1">
                        {[
                          { value: 'percentage', label: t('Tushumdan foiz') },
                          { value: 'fixed', label: t('Belgilangan summa') }
                        ].map((option) => (
                          <button key={option.value} type="button"
                            onClick={() => setSalaryForms((current) => ({
                              ...current,
                              [user.id]: {
                                ...(current[user.id] || {
                                  value: String(user.compensation?.value || 0)
                                }),
                                type: option.value
                              }
                            }))}
                            className={`rounded-md px-2 py-1.5 text-[9px] font-extrabold transition ${salaryForm.type === option.value ? 'bg-electric text-white' : 'text-slate-500 hover:bg-slate-50'}`}>
                            {option.label}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-2">
                        <label className="min-w-0 flex-1">
                          <span className="sr-only">{t(salaryForm.type === 'fixed' ? 'Oylik summa' : 'Tushumdan foiz')}</span>
                          {salaryForm.type === 'fixed' ? (
                            <MoneyInput className="input h-9 text-xs" value={salaryForm.value} onValueChange={(value) => setSalaryForms((current) => ({ ...current, [user.id]: { ...current[user.id], type: salaryForm.type, value } }))} placeholder={t('Summa, so‘m')} />
                          ) : (
                            <input type="number" min="0" max="100" step="0.1" className="input h-9 text-xs" value={salaryForm.value}
                              onChange={(event) => setSalaryForms((current) => ({ ...current, [user.id]: { ...current[user.id], type: salaryForm.type, value: event.target.value } }))} placeholder={t('Foiz')} />
                          )}
                        </label>
                        <button type="button" onClick={() => saveSalary(user)} disabled={salarySaving === user.id} className="btn-primary h-9 px-3 text-[10px]">
                          {salarySaving === user.id ? <Spinner className="h-3.5 w-3.5" /> : t('Saqlash')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {isBoss && user.role !== 'boshliq' && (
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <button type="button" onClick={() => openEdit(user)} className="btn-light flex-1 text-[11px]">
                    <LuPencil className="h-3.5 w-3.5" />
                    {t('Tahrirlash')}
                  </button>
                  <button type="button" onClick={() => resetPassword(user)} disabled={resetting === user.id} className="btn-light flex-1 text-[11px]">
                    {resetting === user.id ? <Spinner className="h-3.5 w-3.5" /> : <LuKeyRound className="h-3.5 w-3.5" />}
                    {t('Parolni yangilash')}
                  </button>
                  <button type="button" onClick={() => setRemove(user)} className="btn-danger px-2.5"><LuTrash2 className="h-3.5 w-3.5" /></button>
                </div>
              )}
            </div>
          )})}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Yangi xodim hisobi"
        description="Hisob yaratilgach login va parol bir marta ko‘rsatiladi. Ularni xavfsiz usulda xodimga yetkazing."
        size="md"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setFormOpen(false)}>{t('Bekor qilish')}</button>
            <button type="submit" form="team-form" disabled={saving} className="btn-primary">
              {saving ? <Spinner className="h-4 w-4" /> : <LuPlus className="h-4 w-4" />}
              {t('Hisob yaratish')}
            </button>
          </>
        }
      >
        <form id="team-form" onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label="F.I.Sh. *" className="sm:col-span-2"><input className="input" value={form.fullName} onChange={set('fullName')} required /></Field>
          <Field label="Login *"><input className="input" placeholder={t('masalan: aziz.menejer')} value={form.login} onChange={set('login')} required /></Field>
          <Field label="Telefon"><input className="input" placeholder="+998 90 000 00 00" value={form.phone} onChange={set('phone')} /></Field>
          <Field label="Telegram raqami" hint="O‘qituvchini Telegram guruhga qo‘shish uchun ishlatiladi."><input className="input" placeholder="+998 90 123 45 67" value={form.telegramPhone} onChange={set('telegramPhone')} /></Field>
          <Field label="Rol">
            <ButtonSelect value={form.role} onChange={set('role')} options={[
              { value: 'menejer', label: t('Menejer — to‘liq operatsion ruxsat') },
              { value: 'xodim', label: t('Xodim — cheklangan ruxsat') }
            ]} />
          </Field>
          <div>
            <span className="label">{t('Vaqtinchalik parol')} *</span>
            <div className="relative">
              <input type={showPassword ? 'text' : 'password'} className="input pr-10" value={form.password} onChange={set('password')} required />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center text-slate-400 hover:text-slate-700">
                {showPassword ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}
              </button>
            </div>
            <button type="button" onClick={() => setForm({ ...form, password: makePassword() })} className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-electric"><LuSparkles className="h-3 w-3" />{t('Yangi tasodifiy parol')}</button>
          </div>
          <Field label="Login uchun eslatma" className="sm:col-span-2" hint="Login tizim bo‘ylab unikal bo‘lishi shart. Parol kamida 8 belgi, harf va raqamdan iborat bo‘lsin." />
        </form>
      </Modal>

      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title="Xodimni tahrirlash"
        description={editUser?.login ? `@${editUser.login}` : ''}
        size="md"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setEditUser(null)}>{t('Bekor qilish')}</button>
            <button type="submit" form="team-edit-form" disabled={editSaving} className="btn-primary">
              {editSaving ? <Spinner className="h-4 w-4" /> : <LuPencil className="h-4 w-4" />}
              {t('O‘zgarishlarni saqlash')}
            </button>
          </>
        }
      >
        <form id="team-edit-form" onSubmit={submitEdit} className="grid gap-3 sm:grid-cols-2">
          <Field label="F.I.Sh. *" className="sm:col-span-2"><input className="input" value={editForm.fullName} onChange={setEditField('fullName')} required /></Field>
          <Field label="Telefon"><input className="input" placeholder="+998 90 000 00 00" value={editForm.phone} onChange={setEditField('phone')} /></Field>
          <Field label="Telegram raqami" hint="O‘qituvchini Telegram guruhga qo‘shish uchun ishlatiladi."><input className="input" placeholder="+998 90 123 45 67" value={editForm.telegramPhone} onChange={setEditField('telegramPhone')} /></Field>
        </form>
      </Modal>

      <CredentialModal open={Boolean(credentials)} onClose={() => setCredentials(null)} credentials={credentials} />
      <ExcelImportModal open={importOpen} onClose={() => setImportOpen(false)} mode="users" onImported={load} />

      <ConfirmDialog
        open={Boolean(remove)}
        onClose={() => setRemove(null)}
        onConfirm={confirmRemove}
        loading={removing}
        title="Xodim hisobini o‘chirish"
        description={`${remove?.fullName || ''}${t(' hisobi o‘chiriladi va login bo‘shatiladi. Uning barcha sessiyalari yopiladi.')}`}
        confirmText={t('Hisobni o‘chirish')}
      />
    </div>
  )
}
