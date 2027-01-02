import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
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
  LuMapPin, LuRefreshCcw, LuGraduationCap, LuUserRound, LuTriangleAlert, LuFileSpreadsheet,
  LuListPlus, LuPhone, LuUserPlus, LuX, LuSend, LuCircleCheck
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
  branchId: '',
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

const WAITLIST_STATUSES = [
  { value: 'kutmoqda', label: 'Kutmoqda', color: 'bg-amber-100 text-amber-700' },
  { value: 'aloqada', label: 'Aloqada', color: 'bg-blue-100 text-blue-700' },
  { value: 'yozildi', label: 'Yozildi', color: 'bg-emerald-100 text-emerald-700' },
  { value: 'bekor', label: 'Bekor', color: 'bg-slate-100 text-slate-500' }
]

const emptyWaitlistForm = {
  fullName: '',
  phone: '',
  parentName: '',
  parentPhone: '',
  groupId: '',
  note: ''
}

function TelegramGroupStatus({ summary, connected, syncing, deleting, onSync, onDeleteTelegram, t }) {
  const statusMeta = {
    synced: { label: t('Guruh tayyor'), color: 'bg-emerald-100 text-emerald-700' },
    partial: { label: t('Qisman tayyor'), color: 'bg-amber-100 text-amber-700' },
    failed: { label: t('Xato'), color: 'bg-red-100 text-red-700' },
    manual: { label: t('Qo‘lda havola'), color: 'bg-slate-100 text-slate-600' },
    deleted: { label: t('Telegramda o‘chirilgan'), color: 'bg-red-100 text-red-700' },
    not_connected: { label: t('Akkaunt ulanmagan'), color: 'bg-slate-100 text-slate-600' },
    idle: { label: t('Telegram guruhi yo‘q'), color: 'bg-slate-100 text-slate-500' }
  }[summary.status] || { label: summary.status || t('Noma’lum'), color: 'bg-slate-100 text-slate-500' }
  const teacherLabels = {
    admin: t('O‘qituvchi admin qilingan'),
    no_teacher: t('O‘qituvchi biriktirilmagan'),
    missing_teacher: t('O‘qituvchi topilmadi'),
    missing_phone: t('O‘qituvchi telefoni noto‘g‘ri'),
    failed: t('O‘qituvchi qo‘shilmadi'),
    manual: t('O‘qituvchi qo‘lda qo‘shiladi')
  }
  const invite = summary.studentInvite
  const inviteProblem = invite?.failed > 0 ? invite.errors?.[0]?.error : ''
  const problem = summary.teacherError || summary.photoError || summary.error || inviteProblem || summary.lastError
  const hasDelivery = Boolean(summary.link && summary.studentCount > 0)
  return (
    <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {summary.status === 'synced' ? <LuCircleCheck className="h-3.5 w-3.5 text-emerald-600" /> : <LuSend className="h-3.5 w-3.5 text-slate-400" />}
          <span className="text-[10px] font-extrabold text-slate-700">{t('Telegram guruh')}</span>
          <span className={`badge !px-1.5 !py-0.5 !text-[9px] ${statusMeta.color}`}>{statusMeta.label}</span>
        </div>
        {connected && (
          <div className="flex flex-wrap items-center gap-1">
            {summary.linkSource === 'auto' && onDeleteTelegram && (
              <button type="button" onClick={onDeleteTelegram} disabled={syncing || deleting} title={t('Telegram guruhini o‘chirish')} className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[10px] font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-50">
                {deleting ? <Spinner className="h-3 w-3" /> : <LuTrash2 className="h-3 w-3" />}
                {t('TG guruhni o‘chirish')}
              </button>
            )}
            <button type="button" onClick={onSync} disabled={syncing || deleting} className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[10px] font-bold text-electric transition hover:bg-blue-50 disabled:opacity-50">
              {syncing ? <Spinner className="h-3 w-3" /> : <LuRefreshCcw className="h-3 w-3" />}
              {t('Sinxronlash')}
            </button>
          </div>
        )}
      </div>
      <div className="mt-1.5 grid gap-0.5 text-[10px] leading-4 text-slate-500">
        {summary.teacherStatus && <p>{teacherLabels[summary.teacherStatus] || summary.teacherStatus}</p>}
        {invite && invite.total > 0 && (
          <p>
            {t('Guruhga qo‘shildi')}: <strong className="text-slate-700">{invite.invited + invite.already}/{invite.total}</strong>
            {invite.failed > 0 && <span className="font-semibold text-red-600"> · {t('xato')}: {invite.failed}</span>}
          </p>
        )}
        {hasDelivery && (
          <p>
            {t('Havola yuborildi')}: <strong className="text-slate-700">{summary.sentCount}/{summary.studentCount}</strong>
            {summary.pendingCount > 0 && <span> · {t('kutilmoqda')}: {summary.pendingCount}</span>}
            {summary.failedCount > 0 && <span className="font-semibold text-red-600"> · {t('xato')}: {summary.failedCount}</span>}
          </p>
        )}
        {problem && <p className="line-clamp-2 text-[10px] font-semibold text-amber-700" title={problem}>{problem}</p>}
      </div>
    </div>
  )
}

export default function CompanyGroups() {
  const { t } = useLanguage()
  const [groups, setGroups] = useState([])
  const [teachers, setTeachers] = useState([])
  const [branches, setBranches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const individualCreateHandled = useRef(false)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [branchFilter, setBranchFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [remove, setRemove] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [waitlistOpen, setWaitlistOpen] = useState(false)
  const [waitlist, setWaitlist] = useState([])
  const [waitlistLoading, setWaitlistLoading] = useState(false)
  const [waitlistSaving, setWaitlistSaving] = useState(false)
  const [waitlistForm, setWaitlistForm] = useState(emptyWaitlistForm)
  const [telegramConnected, setTelegramConnected] = useState(false)
  const [telegramGroupsEnabled, setTelegramGroupsEnabled] = useState(false)
  const [syncingTelegramId, setSyncingTelegramId] = useState('')
  const [deletingTelegramId, setDeletingTelegramId] = useState('')
  const [deleteTelegramTarget, setDeleteTelegramTarget] = useState(null)
  const [deletingTelegram, setDeletingTelegram] = useState(false)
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
      setBranches(data.branches || [])
      setTelegramConnected(Boolean(data.telegramAccountConnected))
      setTelegramGroupsEnabled(Boolean(data.telegramGroupsEnabled))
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
      const matchBranch = branchFilter === 'all' || (branchFilter === 'none' ? !group.branchId : group.branchId === branchFilter)
      const matchQuery = !term || [group.name, group.course, group.teacherName, group.room, group.branchName]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
      return matchStatus && matchBranch && matchQuery
    })
  }, [groups, query, status, branchFilter])

  const totals = useMemo(() => ({
    groups: groups.length,
    students: groups.reduce((sum, g) => sum + Number(g.studentCount || 0), 0),
    capacity: groups.reduce((sum, g) => sum + Number(g.capacity || 0), 0),
    monthly: groups.reduce((sum, g) => sum + Number(g.monthlyFee || 0), 0)
  }), [groups])

  const openCreate = () => {
    setEditing(null)
    setForm({
      ...emptyForm,
      capacity: searchParams.get('individual') === '1' ? 1 : emptyForm.capacity,
      startDate: todayInput()
    })
    setFormOpen(true)
  }

  useEffect(() => {
    if (loading || individualCreateHandled.current || searchParams.get('individual') !== '1') return
    individualCreateHandled.current = true
    openCreate()
  }, [loading, searchParams])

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
      branchId: group.branchId || '',
      capacity: group.capacity ?? 20,
      startDate: group.startDate || todayInput(),
      endDate: group.endDate || '',
      status: group.status || 'faol'
    })
    setFormOpen(true)
  }

  useEffect(() => {
    if (loading) return
    const editId = searchParams.get('edit')
    if (!editId) return
    const group = groups.find((item) => String(item.id) === editId)
    if (!group) return
    openEdit(group)
    setSearchParams({}, { replace: true })
  }, [groups, loading, searchParams, setSearchParams])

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
      if (data.telegramWarning) toast.warning(data.telegramWarning)
      setFormOpen(false)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving(false)
    }
  }

  const syncTelegram = async (group) => {
    setSyncingTelegramId(group.id)
    try {
      const data = await api(`/company/groups/${group.id}/telegram-sync`, { method: 'POST' })
      toast.success(data.message)
      if (data.warning) toast.warning(data.warning)
      await load()
    } catch (err) {
      handleError(err, false)
      await load()
    } finally {
      setSyncingTelegramId('')
    }
  }

  const confirmDeleteTelegram = async () => {
    if (!deleteTelegramTarget) return
    setDeletingTelegram(true)
    setDeletingTelegramId(deleteTelegramTarget.id)
    try {
      const data = await api(`/company/groups/${deleteTelegramTarget.id}/telegram-group`, { method: 'DELETE' })
      toast.success(data.message)
      setDeleteTelegramTarget(null)
      await load()
    } catch (err) {
      handleError(err, false)
      await load()
    } finally {
      setDeletingTelegram(false)
      setDeletingTelegramId('')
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

  const loadWaitlist = async () => {
    setWaitlistLoading(true)
    try {
      const data = await api('/company/waitlist')
      setWaitlist(data.entries || [])
    } catch (err) {
      handleError(err, false)
    } finally {
      setWaitlistLoading(false)
    }
  }

  const openWaitlist = (group = null) => {
    setWaitlistForm({ ...emptyWaitlistForm, groupId: group?.id || groups[0]?.id || '' })
    setWaitlistOpen(true)
    void loadWaitlist()
  }

  const setWaitlistField = (key) => (event) => setWaitlistForm((current) => ({ ...current, [key]: event.target.value }))

  const addToWaitlist = async (event) => {
    event.preventDefault()
    if (waitlistForm.fullName.trim().length < 3) return toast.error('O‘quvchi ismini to‘liq kiriting.')
    if (!waitlistForm.phone.trim()) return toast.error('Telefon raqamini kiriting.')
    if (!waitlistForm.groupId) return toast.error('Guruhni tanlang.')
    setWaitlistSaving(true)
    try {
      const data = await api('/company/waitlist', { method: 'POST', body: waitlistForm })
      toast.success(data.message)
      setWaitlistForm({ ...emptyWaitlistForm, groupId: waitlistForm.groupId })
      await Promise.all([loadWaitlist(), load()])
    } catch (err) {
      handleError(err, false)
    } finally {
      setWaitlistSaving(false)
    }
  }

  const setWaitlistStatus = async (entry, status) => {
    try {
      await api(`/company/waitlist/${entry.id}`, { method: 'PATCH', body: { status } })
      await Promise.all([loadWaitlist(), load()])
    } catch (err) {
      handleError(err, false)
    }
  }

  const removeFromWaitlist = async (entry) => {
    try {
      const data = await api(`/company/waitlist/${entry.id}`, { method: 'DELETE' })
      toast.success(data.message)
      await Promise.all([loadWaitlist(), load()])
    } catch (err) {
      handleError(err, false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Guruhlar"
        action={
          <div className="flex gap-2">
            <button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>
            <button type="button" onClick={() => openWaitlist()} className="btn-light"><LuListPlus className="h-4 w-4" />{t('Navbat')}</button>
            <button type="button" onClick={() => setImportOpen(true)} className="btn-light"><LuFileSpreadsheet className="h-4 w-4" />{t('Excel import')}</button>
            <button type="button" onClick={openCreate} className="btn-primary"><LuPlus className="h-4 w-4" />{t('Yangi guruh')}</button>
          </div>
        }
      />

      {telegramGroupsEnabled && !telegramConnected && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs font-semibold text-sky-800">
          <span className="flex items-center gap-1.5"><LuSend className="h-4 w-4" />{t('Telegram avtomatik guruh yaratish uchun administrator akkauntini ulang.')}</span>
          <Link to="/panel/sozlamalar" className="btn-light text-xs">{t('Sozlamalarga o‘tish')}</Link>
        </div>
      )}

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
        <ButtonSelect className="sm:max-w-[190px]" value={branchFilter} onChange={(event) => setBranchFilter(event.target.value)} options={[
          { value: 'all', label: 'Barcha filiallar' },
          { value: 'none', label: 'Filialsiz' },
          ...branches.map((branch) => ({ value: branch.id, label: branch.name }))
        ]} />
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
                      {Number(group.capacity) === 1 && <span className="mt-1 inline-flex rounded-full bg-violet-50 px-2 py-0.5 text-[9px] font-extrabold text-violet-700">{t('Yakka tartib')}</span>}
                      {group.branchName && <p className="mt-0.5 text-[10px] font-bold text-violet-500">{group.branchName}</p>}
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

                {telegramGroupsEnabled && group.telegramSummary && (
                  <TelegramGroupStatus
                    summary={group.telegramSummary}
                    connected={telegramConnected}
                    syncing={syncingTelegramId === group.id}
                    deleting={deletingTelegramId === group.id}
                    onSync={() => syncTelegram(group)}
                    onDeleteTelegram={() => setDeleteTelegramTarget(group)}
                    t={t}
                  />
                )}

                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <button type="button" onClick={() => openEdit(group)} className="btn-light flex-1 text-xs"><LuPencil className="h-3.5 w-3.5" />{t('Tahrirlash')}</button>
                  <button type="button" onClick={() => openWaitlist(group)} className={`btn-light px-3 text-xs ${group.waitlistCount ? 'text-amber-600' : ''}`} title={t('Navbat')}><LuListPlus className="h-3.5 w-3.5" />{group.waitlistCount || 0}</button>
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
        title={editing ? 'Guruhni tahrirlash' : searchParams.get('individual') === '1' ? 'Individual dars yaratish' : 'Yangi guruh yaratish'}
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
          <Field label="Dars vaqti"><input className="input" placeholder="14:00 - 15:30 yoki 14:00 15:30" value={form.time} onChange={set('time')} /></Field>
          <Field label="Oylik to‘lov (so‘m)"><MoneyInput className="input" value={form.monthlyFee} onValueChange={(value) => setForm((current) => ({ ...current, monthlyFee: value }))} /></Field>
          {telegramGroupsEnabled && (
            <Field label="Telegram guruh havolasi" hint={telegramConnected ? "Bo‘sh qoldirsangiz akkaunt orqali yangi guruh ochiladi." : "Masalan: https://t.me/..."}><input type="url" className="input" value={form.telegramGroupLink} onChange={set('telegramGroupLink')} placeholder="https://t.me/..." /></Field>
          )}
          <Field label="Filial">
            <ButtonSelect value={form.branchId} onChange={set('branchId')} options={[{ value: '', label: 'Filialsiz' }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]} />
          </Field>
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
              <LuTriangleAlert className="h-4 w-4 shrink-0" />{t('Bu guruhda')} {editing.studentCount} {t('o‘quvchi bor. Filialni o‘zgartirish va o‘chirish bloklanadi.')}
            </p>
          )}
        </form>
      </Modal>

      <Modal
        open={waitlistOpen}
        onClose={() => setWaitlistOpen(false)}
        title="Guruh navbati"
        description="To‘lgan guruhlarga yozilmoqchi bo‘lganlarni navbatga qo‘shing, aloqa holatini belgilang va yozilganda yangilang."
        size="lg"
      >
        <form onSubmit={addToWaitlist} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2">
          <Field label="O‘quvchi ismi *"><input className="input" value={waitlistForm.fullName} onChange={setWaitlistField('fullName')} placeholder="Masalan: Ali Valiyev" required /></Field>
          <Field label="Telefon *"><input className="input" value={waitlistForm.phone} onChange={setWaitlistField('phone')} placeholder="+998 90 123 45 67" required /></Field>
          <Field label="Ota-ona ismi"><input className="input" value={waitlistForm.parentName} onChange={setWaitlistField('parentName')} placeholder="Ixtiyoriy" /></Field>
          <Field label="Ota-ona telefoni"><input className="input" value={waitlistForm.parentPhone} onChange={setWaitlistField('parentPhone')} placeholder="+998 90 123 45 67" /></Field>
          <Field label="Guruh *">
            <ButtonSelect value={waitlistForm.groupId} onChange={setWaitlistField('groupId')} options={groups.map((group) => ({ value: group.id, label: `${group.name} (${group.studentCount}/${group.capacity})` }))} />
          </Field>
          <Field label="Izoh"><input className="input" value={waitlistForm.note} onChange={setWaitlistField('note')} placeholder="Masalan: ertalabki guruhga" /></Field>
          <div className="sm:col-span-2">
            <button type="submit" disabled={waitlistSaving || !groups.length} className="btn-primary w-full sm:w-auto">
              {waitlistSaving ? <Spinner className="h-4 w-4" /> : <LuUserPlus className="h-4 w-4" />}
              {t('Navbatga qo‘shish')}
            </button>
          </div>
        </form>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{t('Navbatdagilar')}</h3>
            <button type="button" onClick={loadWaitlist} className="text-[11px] font-bold text-electric">{t('Yangilash')}</button>
          </div>
          {waitlistLoading ? (
            <PageLoader label="Navbat yuklanmoqda..." />
          ) : waitlist.length === 0 ? (
            <EmptyState icon={LuListPlus} title="Navbat bo‘sh" description="To‘lgan guruhga o‘quvchi qo‘shilmoqchi bo‘lsa, yuqoridagi shakldan navbatga yozing." />
          ) : (
            <div className="grid gap-2">
              {waitlist.map((entry) => {
                const statusMeta = WAITLIST_STATUSES.find((item) => item.value === entry.status) || WAITLIST_STATUSES[0]
                return (
                  <div key={entry.id} className="rounded-xl border border-slate-200 bg-white p-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-extrabold text-slate-900">{entry.fullName}</p>
                          <span className={`badge ${statusMeta.color}`}>{t(statusMeta.label)}</span>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-500">
                          <span className="inline-flex items-center gap-1"><LuPhone className="h-3 w-3" />{entry.phone}</span>
                          <span>{entry.groupName}</span>
                          {entry.parentPhone && <span>{t('Ota-ona')}: {entry.parentPhone}</span>}
                        </p>
                        {entry.note && <p className="mt-1 text-[11px] text-slate-400">{entry.note}</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <ButtonSelect className="min-w-[130px]" value={entry.status} onChange={(event) => setWaitlistStatus(entry, event.target.value)} options={WAITLIST_STATUSES} />
                        <button type="button" onClick={() => removeFromWaitlist(entry)} className="btn-danger px-3" title={t('Navbatdan chiqarish')}><LuX className="h-4 w-4" /></button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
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

      <ConfirmDialog
        open={Boolean(deleteTelegramTarget)}
        onClose={() => setDeleteTelegramTarget(null)}
        onConfirm={confirmDeleteTelegram}
        loading={deletingTelegram}
        title="Telegram guruhini o‘chirish"
        description={`${deleteTelegramTarget?.name || ''}${t(' — Telegramdagi guruh butunlay o‘chiriladi. Saytdagi guruh va o‘quvchilar saqlanib qoladi.')}`}
        confirmText="Telegramdan o‘chirish"
      />
    </div>
  )
}
