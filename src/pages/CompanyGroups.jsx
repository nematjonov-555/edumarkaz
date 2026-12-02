import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, DAYS, daysLabel, initials, todayInput } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Modal, Field, Spinner, ConfirmDialog, ButtonSelect, DatePicker } from '../components/ui.jsx'
import MoneyInput from '../components/MoneyInput.jsx'
import ExcelImportModal from '../components/ExcelImportModal.jsx'
import {
  LuCalendarCheck, LuPlus, LuSearch, LuPencil, LuTrash2, LuUsers, LuClock3,
  LuMapPin, LuRefreshCcw, LuGraduationCap, LuUserRound, LuTriangleAlert, LuFileSpreadsheet
} from 'react-icons/lu'

const emptyForm = {
  name: '',
  course: '',
  teacherId: '',
  days: [],
  time: '',
  room: '',
  monthlyFee: '',
  telegramGroupLink: '',
  capacity: 20,
  startDate: todayInput(),
  endDate: '',
  status: 'faol'
}

const STATUSES = [
  { value: 'faol', label: 'Faol', color: 'bg-emerald-100 text-emerald-700' },
  { value: 'kutilmoqda', label: 'Kutilmoqda', color: 'bg-amber-100 text-amber-700' },
  { value: 'yakunlangan', label: 'Yakunlangan', color: 'bg-slate-200 text-slate-600' }
]

export default function CompanyGroups() {
  const { t } = useLanguage()
  const [groups, setGroups] = useState([])
  const [teachers, setTeachers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [remove, setRemove] = useState(null)
  const [removing, setRemoving] = useState(false)
  const monthKey = todayInput().slice(0, 7)

  const topicFor = (group) => {
    if (group.currentPlan) return group.currentPlan
    const dates = daysInMonth(monthKey).filter((d) => (group.days || []).includes(dayCode(new Date(`${d}T00:00:00`))))
    const idx = Math.max(0, dates.filter((d) => d <= todayInput()).length - 1)
    // topic derived by teacher plans count isn't in payload; show currentPlan if set
    return null
  }

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/company/groups')
      setGroups(data.groups)
      setTeachers(data.teachers)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return groups.filter((group) => {
      const matchStatus = status === 'all' || group.status === status
      const matchQuery = !term || [group.name, group.course, group.teacherName, group.room]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
      return matchStatus && matchQuery
    })
  }, [groups, query, status])

  const totals = useMemo(() => ({
    groups: groups.length,
    students: groups.reduce((sum, g) => sum + Number(g.studentCount || 0), 0),
    capacity: groups.reduce((sum, g) => sum + Number(g.capacity || 0), 0),
    monthly: groups.reduce((sum, g) => sum + Number(g.monthlyFee || 0), 0)
  }), [groups])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, startDate: todayInput() })
    setFormOpen(true)
  }

  const openEdit = (group) => {
    setEditing(group)
    setForm({
      name: group.name || '',
      course: group.course || '',
      teacherId: group.teacherId || '',
      days: group.days || [],
      time: group.time || '',
      room: group.room || '',
      monthlyFee: group.monthlyFee ?? '',
      telegramGroupLink: group.telegramGroupLink || '',
      capacity: group.capacity ?? 20,
      startDate: group.startDate || todayInput(),
      endDate: group.endDate || '',
      status: group.status || 'faol'
    })
    setFormOpen(true)
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const toggleDay = (day) => {
    setForm((current) => ({
      ...current,
      days: current.days.includes(day) ? current.days.filter((d) => d !== day) : [...current.days, day]
    }))
  }

  const submit = async (event) => {
    event.preventDefault()
    if (form.name.trim().length < 2) return toast.error(t('Guruh nomini kiriting.'))
    if (!form.course.trim()) return toast.error(t("Kurs yo‘nalishini kiriting."))
    setSaving(true)
    try {
      const payload = { ...form, monthlyFee: Number(form.monthlyFee || 0), capacity: Number(form.capacity || 20) }
      const data = editing
        ? await api(`/company/groups/${editing.id}`, { method: 'PATCH', body: payload })
        : await api('/company/groups', { method: 'POST', body: payload })
      toast.success(data.message)
      setFormOpen(false)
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
      const data = await api(`/company/groups/${remove.id}`, { method: 'DELETE' })
      toast.success(data.message)
      setRemove(null)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="O‘quv jarayoni"
        title="Guruhlar"
        description="Kurs yo‘nalishlari, o‘qituvchilar, jadval va bandlikni boshqaring. Guruhga o‘quvchilar o‘quvchilar bo‘limidan biriktiriladi."
        action={
          <div className="flex gap-2">
            <button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>
            <button type="button" onClick={() => setImportOpen(true)} className="btn-light"><LuFileSpreadsheet className="h-4 w-4" />{t('Excel import')}</button>
            <button type="button" onClick={openCreate} className="btn-primary"><LuPlus className="h-4 w-4" />{t('Yangi guruh')}</button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: t('Guruhlar'), value: totals.groups, icon: LuCalendarCheck, tone: 'bg-blue-50 text-electric' },
          { label: t('O‘quvchilar'), value: totals.students, icon: LuUsers, tone: 'bg-emerald-50 text-emerald-600' },
          { label: t('Sig‘im'), value: totals.capacity, icon: LuGraduationCap, tone: 'bg-violet-50 text-violet-600' },
          { label: t('O‘rtacha oylik'), value: money(totals.groups ? Math.round(totals.monthly / totals.groups) : 0), icon: LuUserRound, tone: 'bg-slate-100 text-slate-600' }
        ].map((item) => (
          <div key={item.label} className="card flex items-center justify-between p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
              <p className="mt-1 text-lg font-extrabold text-slate-900">{item.value}</p>
            </div>
            <span className={`grid h-10 w-10 place-items-center rounded-xl ${item.tone}`}><item.icon className="h-5 w-5" /></span>
          </div>
        ))}
      </div>

      <div className="card mt-4 flex flex-col gap-2 p-4 sm:flex-row">
        <div className="relative flex-1">
          <LuSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder={t('Guruh, kurs, o‘qituvchi yoki xona...')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <ButtonSelect className="sm:max-w-[190px]" value={status} onChange={(event) => setStatus(event.target.value)} options={[{ value: 'all', label: 'Barcha holatlar' }, ...STATUSES]} />
      </div>

      {loading ? (
        <PageLoader label="Guruhlar yuklanmoqda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={LuCalendarCheck} title="Guruh topilmadi" description={groups.length ? "Filtrlarni o‘zgartiring yoki yangi guruh yarating." : "Birinchi guruhni yaratib, jadvalni belgilang."} action={!groups.length ? <button type="button" onClick={openCreate} className="btn-primary"><LuPlus className="h-4 w-4" />{t('Guruh yaratish')}</button> : null} />
        </div>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((group) => {
            const fill = group.capacity ? Math.round((group.studentCount / group.capacity) * 100) : 0
            const statusMeta = STATUSES.find((s) => s.value === group.status) || STATUSES[0]
            return (
              <div key={group.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-electric to-sky text-xs font-extrabold text-white">{initials(group.name)}</span>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">{group.name}</h3>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-400">{group.course}</p>
                    </div>
                  </div>
                  <span className={`badge ${statusMeta.color}`}>{t(statusMeta.label)}</span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-slate-50 p-2.5"><p className="text-slate-400">{t('O‘qituvchi')}</p><p className="mt-0.5 truncate font-bold text-slate-700">{group.teacherName}</p></div>
                  <div className="rounded-lg bg-slate-50 p-2.5"><p className="text-slate-400">{t('Oylik to‘lov')}</p><p className="mt-0.5 font-bold text-slate-700">{money(group.monthlyFee)}</p></div>
                  <div className="rounded-lg bg-slate-50 p-2.5"><p className="flex items-center gap-1 text-slate-400"><LuClock3 className="h-3 w-3" />{t('Vaqt')}</p><p className="mt-0.5 font-bold text-slate-700">{group.time || '—'}</p></div>
                  <div className="rounded-lg bg-slate-50 p-2.5"><p className="flex items-center gap-1 text-slate-400"><LuMapPin className="h-3 w-3" />{t('Xona')}</p><p className="mt-0.5 font-bold text-slate-700">{group.room || '—'}</p></div>
                </div>

                <p className="mt-3 text-[10px] font-semibold text-slate-400">{daysLabel(group.days)}</p>

                <div className="mt-3">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                    <span>{t('Bandlik')}</span>
                    <span className={fill >= 90 ? 'text-amber-600' : 'text-slate-500'}>{group.studentCount}/{group.capacity} ({fill}%)</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div className={`h-full rounded-full ${fill >= 90 ? 'bg-amber-500' : 'bg-electric'}`} style={{ width: `${Math.min(100, fill)}%` }} />
                  </div>
                </div>

                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <button type="button" onClick={() => openEdit(group)} className="btn-light flex-1 text-xs"><LuPencil className="h-3.5 w-3.5" />{t('Tahrirlash')}</button>
                  <button type="button" onClick={() => setRemove(group)} className="btn-danger px-3 text-xs"><LuTrash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Guruhni tahrirlash' : 'Yangi guruh yaratish'}
        description="O‘qituvchi ixtiyoriy. Agar guruhda o‘quvchi bo‘lsa, uni o‘chirishdan oldin ularni boshqa guruhga o‘tkazing."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setFormOpen(false)}>{t('Bekor qilish')}</button>
            <button type="submit" form="group-form" disabled={saving} className="btn-primary">
              {saving ? <Spinner className="h-4 w-4" /> : <LuPlus className="h-4 w-4" />}
              {editing ? t('Saqlash') : t('Yaratish')}
            </button>
          </>
        }
      >
        <form id="group-form" onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label="Guruh nomi *"><input className="input" placeholder={t('Masalan: Ingliz tili — A1')} value={form.name} onChange={set('name')} required /></Field>
          <Field label="Kurs yo‘nalishi *"><input className="input" placeholder={t('IELTS, Matematika...')} value={form.course} onChange={set('course')} required /></Field>
          <Field label="O‘qituvchi">
            <ButtonSelect value={form.teacherId} onChange={set('teacherId')} options={[{ value: '', label: 'Tayinlanmagan' }, ...teachers.map((teacher) => ({ value: teacher.id, label: teacher.fullName }))]} />
          </Field>
          <Field label="Xona"><input className="input" placeholder={`${t('Xona')} 201`} value={form.room} onChange={set('room')} /></Field>
          <Field label="Dars vaqti"><input className="input" placeholder="14:00 - 15:30" value={form.time} onChange={set('time')} /></Field>
          <Field label="Oylik to‘lov (so‘m)"><MoneyInput className="input" value={form.monthlyFee} onValueChange={(value) => setForm((current) => ({ ...current, monthlyFee: value }))} /></Field>
          <Field label="Telegram guruh havolasi" hint="Masalan: https://t.me/..."><input type="url" className="input" value={form.telegramGroupLink} onChange={set('telegramGroupLink')} placeholder="https://t.me/..." /></Field>
          <Field label="Sig‘im"><input type="number" min="1" className="input" value={form.capacity} onChange={set('capacity')} /></Field>
          <Field label="Holat">
            <ButtonSelect value={form.status} onChange={set('status')} options={STATUSES} />
          </Field>
          <div><span className="label">{t('Boshlanish sanasi')}</span><DatePicker value={form.startDate} onChange={(value) => setForm((current) => ({ ...current, startDate: value }))} /></div>
          <div><span className="label">{t('Tugash sanasi')}</span><DatePicker value={form.endDate} onChange={(value) => setForm((current) => ({ ...current, endDate: value }))} /></div>
          <div className="sm:col-span-2">
            <span className="label">{t('Dars kunlari')}</span>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => (
                <button key={day} type="button" onClick={() => toggleDay(day)} className={`h-9 w-10 rounded-lg border text-xs font-extrabold transition ${form.days.includes(day) ? 'border-electric bg-electric text-white' : 'border-slate-200 bg-white text-slate-500 hover:border-electric/30'}`}>{t(day)}</button>
              ))}
            </div>
          </div>
          {editing && editing.studentCount > 0 && (
            <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] font-semibold text-amber-700 sm:col-span-2">
              <LuTriangleAlert className="h-4 w-4 shrink-0" />{t('Bu guruhda')} {editing.studentCount} {t('o‘quvchi bor. O‘chirish bloklanadi.')}
            </p>
          )}
        </form>
      </Modal>

      <ExcelImportModal open={importOpen} onClose={() => setImportOpen(false)} mode="groups" onImported={load} />

      <ConfirmDialog
        open={Boolean(remove)}
        onClose={() => setRemove(null)}
        onConfirm={confirmRemove}
        loading={removing}
        title="Guruhni o‘chirish"
        description={`${remove?.name || ''}${t(' guruhi ro‘yxatdan yashiriladi. Guruhda o‘quvchi bo‘lsa server o‘chirishni bloklaydi.')}`}
        confirmText="O‘chirish"
      />
    </div>
  )
}
