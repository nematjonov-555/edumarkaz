import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, dateUz, dateTimeUz, STUDENT_STATUSES, todayInput } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Modal, Field, Spinner, ConfirmDialog, StatusBadge, ButtonSelect, DatePicker } from '../components/ui.jsx'
import ProfileAvatar from '../components/ProfileAvatar.jsx'
import MoneyInput from '../components/MoneyInput.jsx'
import ExcelImportModal from '../components/ExcelImportModal.jsx'
import {
  LuUsers, LuPlus, LuSearch, LuPencil, LuTrash2, LuPhone, LuWallet, LuCircleAlert,
  LuFilter, LuRefreshCcw, LuUserRound, LuArrowUpRight, LuCamera, LuFileSpreadsheet, LuHistory
} from 'react-icons/lu'

const emptyForm = {
  fullName: '',
  phone: '',
  parentName: '',
  parentPhone: '',
  groupIds: [],
  status: 'faol',
  balance: '',
  monthlyFee: '',
  joinedAt: todayInput(),
  birthDate: '',
  notes: ''
}

const MOVEMENT_LABELS = {
  created: 'Qo‘shildi',
  groups: 'Guruh o‘zgardi',
  status: 'Holat o‘zgardi',
  deleted: 'Ro‘yxatdan chiqarildi'
}

function statusLabel(value) {
  return STUDENT_STATUSES.find((item) => item.value === value)?.label || value || '—'
}

function movementDescription(entry, t) {
  if (entry.type === 'groups') return `${entry.fromGroups?.join(', ') || t('Guruhsiz')} → ${entry.toGroups?.join(', ') || t('Guruhsiz')}`
  if (entry.type === 'status') return `${t(statusLabel(entry.fromStatus))} → ${t(statusLabel(entry.toStatus))}`
  if (entry.type === 'created') return entry.toGroups?.length ? `${t('Guruh')}: ${entry.toGroups.join(', ')}` : t('Guruhsiz qo‘shildi')
  if (entry.type === 'deleted') return entry.fromGroups?.length ? `${t('Guruhlar')}: ${entry.fromGroups.join(', ')}` : t('Guruhsiz edi')
  return ''
}

export default function CompanyStudents() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const { account } = useSelector((state) => state.auth)
  const [students, setStudents] = useState([])
  const [groups, setGroups] = useState([])
  const [branches, setBranches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [groupFilter, setGroupFilter] = useState('all')
  const [branchFilter, setBranchFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState('')
  const [remove, setRemove] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [historyStudent, setHistoryStudent] = useState(null)
  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/company/students')
      setStudents(data.students)
      setGroups(data.groups)
      setBranches(data.branches || [])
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
    return students.filter((student) => {
      const matchStatus = status === 'all' || student.status === status
      const groupIds = student.groupIds || (student.groupId ? [student.groupId] : [])
      const matchGroup = groupFilter === 'all' || (groupFilter === 'none' ? groupIds.length === 0 : groupIds.includes(groupFilter))
      const matchBranch = branchFilter === 'all' || (branchFilter === 'none' ? !student.branchId : student.branchId === branchFilter)
      const matchQuery = !term || [student.fullName, student.phone, student.parentName, student.parentPhone, student.groupName, student.branchName]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
      return matchStatus && matchGroup && matchBranch && matchQuery
    })
  }, [students, query, status, groupFilter, branchFilter])

  const stats = useMemo(() => ({
    total: students.length,
    active: students.filter((s) => s.status === 'faol').length,
    debt: students.reduce((sum, s) => sum + Math.max(0, Number(s.balance || 0)), 0)
  }), [students])
  const studentLimit = Number(account?.subscription?.maxStudents || 0)
  const studentLimitReached = studentLimit > 0 && stats.total >= studentLimit

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, joinedAt: todayInput() })
    setFormOpen(true)
  }

  const openEdit = (student) => {
    setEditing(student)
    setForm({
      fullName: student.fullName || '',
      phone: student.phone || '',
      parentName: student.parentName || '',
      parentPhone: student.parentPhone || '',
      groupIds: student.groupIds || (student.groupId ? [student.groupId] : []),
      status: student.status || 'faol',
      balance: student.balance ?? '',
      monthlyFee: student.monthlyFee ?? '',
      joinedAt: student.joinedAt || todayInput(),
      birthDate: student.birthDate || '',
      notes: student.notes || ''
    })
    setFormOpen(true)
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const toggleGroup = (groupId) => {
    const nextGroup = groups.find((group) => group.id === groupId)
    setForm((current) => {
      if (current.groupIds.includes(groupId)) {
        return { ...current, groupIds: current.groupIds.filter((id) => id !== groupId) }
      }
      const currentBranch = current.groupIds
        .map((id) => groups.find((group) => group.id === id))
        .find((group) => group?.branchId)?.branchId
      const nextBranch = nextGroup?.branchId || ''
      if (currentBranch && nextBranch && currentBranch !== nextBranch) {
        toast.info(t('Filial o‘zgardi: avvalgi filial guruhlari almashtirildi.'))
        return { ...current, groupIds: [groupId] }
      }
      return { ...current, groupIds: [...current.groupIds, groupId] }
    })
  }

  const submit = async (event) => {
    event.preventDefault()
    if (form.fullName.trim().length < 3) return toast.error(t("O‘quvchi ismini to‘liq kiriting."))
    if (!form.phone.trim()) return toast.error(t('Telefon raqamini kiriting.'))
    setSaving(true)
    try {
      const payload = {
        ...form,
        balance: Number(form.balance || 0),
        monthlyFee: Number(form.monthlyFee || 0),
        groupIds: form.groupIds
      }
      const data = editing
        ? await api(`/company/students/${editing.id}`, { method: 'PATCH', body: payload })
        : await api('/company/students', { method: 'POST', body: payload })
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
      const data = await api(`/company/students/${remove.id}`, { method: 'DELETE' })
      toast.success(data.message)
      setRemove(null)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setRemoving(false)
    }
  }

  const openHistory = async (student) => {
    setHistoryStudent(student)
    setHistory([])
    setHistoryLoading(true)
    try {
      const data = await api(`/company/students/${student.id}/movements`)
      setHistory(data.movements || [])
    } catch (err) {
      handleError(err, false)
    } finally {
      setHistoryLoading(false)
    }
  }

  const uploadStudentPhoto = async (studentId, event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) {
      toast.error(t('JPG, PNG yoki WEBP rasm tanlang (3 MB gacha).'))
      return
    }
    const formData = new FormData()
    formData.append('photo', file)
    setUploadingPhoto(studentId)
    try {
      const result = await api(`/company/teacher/students/${encodeURIComponent(studentId)}/photo`, { method: 'POST', body: formData, isForm: true })
      setStudents((current) => current.map((student) => student.id === studentId ? { ...student, profilePhoto: result.profilePhoto } : student))
      toast.success(result.message)
    } catch (err) {
      handleError(err, false)
    } finally {
      setUploadingPhoto('')
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="CRM"
        title="O‘quvchilar"
        description="O‘quvchi kartalari, guruh birikmasi, balans va ota-ona aloqalari yagona joyda."
        action={
          <div className="flex gap-2">
            <button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>
            <button type="button" onClick={() => setImportOpen(true)} className="btn-light"><LuFileSpreadsheet className="h-4 w-4" />{t('Excel import')}</button>
            <button type="button" onClick={openCreate} disabled={studentLimitReached} className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"><LuPlus className="h-4 w-4" />{t('Yangi o‘quvchi')}</button>
          </div>
        }
      />

      {account?.subscription && (
        <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs font-semibold text-blue-700">
          {t(account.subscription.planName) || t('Tarif')} · {t('O‘quvchilar')}: {stats.total}/{studentLimit || t('Cheksiz')}
          {studentLimitReached && <span className="ml-2 text-red-600">{t('Tarif limiti to‘ldi.')}</span>}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: t('Jami o‘quvchi'), value: stats.total, icon: LuUsers, tone: 'bg-blue-50 text-electric' },
          { label: t('Faol o‘quvchi'), value: stats.active, icon: LuUserRound, tone: 'bg-emerald-50 text-emerald-600' },
          { label: t('Qarzdorlik'), value: money(stats.debt), icon: LuCircleAlert, tone: 'bg-red-50 text-red-600' }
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

      <div className="card mt-4 p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_150px_150px_170px]">
          <div className="relative">
            <LuSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder={t('Ism, telefon, ota-ona yoki guruh...')} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <ButtonSelect value={status} onChange={(event) => setStatus(event.target.value)} options={[{ value: 'all', label: 'Barcha holatlar' }, ...STUDENT_STATUSES]} />
          <ButtonSelect value={branchFilter} onChange={(event) => setBranchFilter(event.target.value)} options={[
            { value: 'all', label: 'Barcha filiallar' },
            { value: 'none', label: 'Filialsiz' },
            ...branches.map((branch) => ({ value: branch.id, label: branch.name }))
          ]} />
          <ButtonSelect value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)} options={[
            { value: 'all', label: 'Barcha guruhlar' },
            { value: 'none', label: 'Guruhsiz' },
            ...groups.map((group) => ({ value: group.id, label: group.name }))
          ]} />
        </div>
        <div className="mt-3 flex items-center justify-between text-[10px] font-semibold text-slate-400">
          <span className="flex items-center gap-1.5"><LuFilter className="h-3 w-3" />{filtered.length} {t('ta natija')}</span>
          <span>{t('Balans manfiy bo‘lsa avans, musbat bo‘lsa qarzdorlik sifatida ko‘riladi')}</span>
        </div>
      </div>

      {loading ? (
        <PageLoader label="O‘quvchilar yuklanmoqda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={LuUsers} title="O‘quvchi topilmadi" description={students.length ? "Filtrlarni o‘zgartirib ko‘ring." : "Birinchi o‘quvchini qo‘shishdan boshlang."} action={!students.length ? <button type="button" onClick={openCreate} className="btn-primary"><LuPlus className="h-4 w-4" />{t('O‘quvchi qo‘shish')}</button> : null} />
        </div>
      ) : (
        <div className="card mt-4 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead className="border-b border-slate-100 bg-slate-50/70">
                <tr className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3.5">{t('O‘quvchi')}</th>
                  <th className="px-5 py-3.5">{t('Aloqa')}</th>
                  <th className="px-5 py-3.5">{t('Guruh')}</th>
                  <th className="px-5 py-3.5">{t('Holat')}</th>
                  <th className="px-5 py-3.5 text-right">{t('Balans')}</th>
                  <th className="px-5 py-3.5 text-right">{t('Amallar')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((student) => (
                  <tr
                    key={student.id}
                    role={Number(student.balance) > 0 ? 'button' : undefined}
                    tabIndex={Number(student.balance) > 0 ? 0 : undefined}
                    onClick={() => {
                      if (Number(student.balance) > 0) navigate('/panel/oylik-tolov')
                    }}
                    onKeyDown={(event) => {
                      if (Number(student.balance) > 0 && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault()
                        navigate('/panel/oylik-tolov')
                      }
                    }}
                    className={`student-debt-row group text-xs transition ${Number(student.balance) > 0 ? 'cursor-pointer bg-red-50/80 hover:bg-red-100/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500' : 'hover:bg-blue-50/30'}`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <ProfileAvatar photo={student.profilePhoto} name={student.fullName} className="h-9 w-9" fallbackClassName="bg-gradient-to-br from-electric to-sky text-white" />
                        <div>
                          <p className={`font-bold ${Number(student.balance) > 0 ? 'text-red-700' : 'text-slate-800'}`}>{student.fullName}</p>
                          <p className="mt-0.5 text-[10px] text-slate-400">{t('Qabul')}: {dateUz(student.joinedAt)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-600">{student.phone}</p>
                      {student.parentName && <p className="mt-0.5 text-[10px] text-slate-400">{student.parentName}: {student.parentPhone}</p>}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`badge ${(student.groupIds || (student.groupId ? [student.groupId] : [])).length ? 'bg-blue-50 text-electric' : 'bg-slate-100 text-slate-500'}`}>{student.groupName}</span>
                      {student.branchName && <p className="mt-1 text-[10px] font-bold text-violet-600">{student.branchName}</p>}
                      <p className="mt-1 text-[10px] text-slate-400">{money(student.monthlyFee)} / {t('oy')}</p>
                    </td>
                    <td className="px-5 py-3.5"><StatusBadge status={student.status} map={Object.fromEntries(STUDENT_STATUSES.map((s) => [s.value, s]))} /></td>
                    <td className="px-5 py-3.5 text-right">
                      <span className={`font-extrabold ${Number(student.balance) > 0 ? 'text-red-600' : 'text-slate-700'}`}>{money(student.balance)}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                        <label title={t('Profil rasmini yuklash')} className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-electric/30 hover:text-electric">
                          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" disabled={uploadingPhoto === student.id} onChange={(event) => uploadStudentPhoto(student.id, event)} />
                          {uploadingPhoto === student.id ? <Spinner className="h-3.5 w-3.5" /> : <LuCamera className="h-3.5 w-3.5" />}
                        </label>
                        <button type="button" onClick={() => openHistory(student)} title={t('Harakatlar tarixi')} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-electric/30 hover:text-electric"><LuHistory className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => openEdit(student)} title={t('Tahrirlash')} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-electric/30 hover:text-electric"><LuPencil className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => setRemove(student)} title={t('O‘chirish')} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"><LuTrash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'O‘quvchi ma’lumotlarini tahrirlash' : 'Yangi o‘quvchi qo‘shish'}
        description="Majburiy maydonlar: ism va telefon. Oylik to‘lov guruh tarifi bo‘yicha olinadi; alohida summa kiritsangiz, shu o‘quvchiga qo‘llanadi."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setFormOpen(false)}>{t('Bekor qilish')}</button>
            <button type="submit" form="student-form" disabled={saving} className="btn-primary">
              {saving ? <Spinner className="h-4 w-4" /> : <LuPlus className="h-4 w-4" />}
              {editing ? t('Saqlash') : t('Qo‘shish')}
            </button>
          </>
        }
      >
        <form id="student-form" onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label="F.I.Sh. *" className="sm:col-span-2"><input className="input" value={form.fullName} onChange={set('fullName')} required /></Field>
          <Field label="Telefon *"><input className="input" placeholder="+998 90 000 00 00" value={form.phone} onChange={set('phone')} required /></Field>
          <div><span className="label">{t('Tug‘ilgan sana')}</span><DatePicker value={form.birthDate} onChange={(value) => setForm((current) => ({ ...current, birthDate: value }))} /></div>
          <Field label="Ota-ona ismi"><input className="input" value={form.parentName} onChange={set('parentName')} /></Field>
          <Field label="Ota-ona telefoni"><input className="input" value={form.parentPhone} onChange={set('parentPhone')} /></Field>
          <Field label="Guruhlar / filiallararo ko‘chirish" className="sm:col-span-2" hint="Boshqa filial guruhini tanlasangiz, avvalgi filial guruhlari almashtiriladi. Ko‘chirish faqat shu markaz ichida amalga oshadi.">
            {groups.length === 0 ? <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">{t('Avval guruh yarating.')}</p> : (
              <div className="flex flex-wrap gap-2">
                {groups.map((group) => {
                  const selected = form.groupIds.includes(group.id)
                  return (
                    <button type="button" key={group.id} aria-pressed={selected} onClick={() => toggleGroup(group.id)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${selected ? 'border-electric bg-blue-50 text-electric' : 'border-slate-200 bg-white text-slate-500 hover:border-electric/40'}`}>
                      <span className="block">{group.name}</span>
                      {group.branchName && <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-wide text-violet-500">{group.branchName}</span>}
                    </button>
                  )
                })}
              </div>
            )}
          </Field>
          <Field label="Holat">
            <ButtonSelect value={form.status} onChange={set('status')} options={STUDENT_STATUSES} />
          </Field>
          <Field label="Oylik to‘lov (so‘m)" hint="Bo‘sh yoki 0 qoldirilsa, har bir guruh tarifi ishlatiladi."><MoneyInput className="input" value={form.monthlyFee} onValueChange={(value) => setForm((current) => ({ ...current, monthlyFee: value }))} /></Field>
          <Field label="Qarzdorlik / avans (so‘m)" hint="Musbat qiymat qarzdorlikni bildiradi."><MoneyInput className="input" value={form.balance} onValueChange={(value) => setForm((current) => ({ ...current, balance: value }))} /></Field>
          <div><span className="label">{t('Qabul sanasi')}</span><DatePicker value={form.joinedAt} onChange={(value) => setForm((current) => ({ ...current, joinedAt: value }))} /></div>
          <Field label="Izoh" className="sm:col-span-2"><textarea className="input min-h-[80px] resize-y" value={form.notes} onChange={set('notes')} /></Field>
        </form>
      </Modal>

      <Modal
        open={Boolean(historyStudent)}
        onClose={() => setHistoryStudent(null)}
        title="O‘quvchi harakatlari"
        description={historyStudent ? `${historyStudent.fullName} ${t('bo‘yicha guruh va holat o‘zgarishlari tarixi.')}` : ''}
        size="lg"
      >
        {historyLoading ? (
          <PageLoader label="Tarix yuklanmoqda..." />
        ) : history.length === 0 ? (
          <EmptyState icon={LuHistory} title="Tarix bo‘sh" description="O‘quvchi guruhi yoki holati o‘zgarganda bu yerda paydo bo‘ladi." />
        ) : (
          <div className="relative grid gap-3 before:absolute before:bottom-3 before:left-[15px] before:top-3 before:w-px before:bg-slate-200">
            {history.map((entry) => (
              <div key={entry.id} className="relative flex gap-3">
                <span className="relative z-10 mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-500">
                  <LuHistory className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-slate-800">{t(MOVEMENT_LABELS[entry.type] || entry.type)}</p>
                    <p className="text-[10px] font-semibold text-slate-400">{dateTimeUz(entry.createdAt)}</p>
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-slate-500">{movementDescription(entry, t)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ExcelImportModal open={importOpen} onClose={() => setImportOpen(false)} mode="students" onImported={load} />

      <ConfirmDialog
        open={Boolean(remove)}
        onClose={() => setRemove(null)}
        onConfirm={confirmRemove}
        loading={removing}
        title="O‘quvchini o‘chirish"
        description={`${remove?.fullName || ''}${t(' ro‘yxatdan yashiriladi. To‘lov tarixi saqlanib qoladi.')}`}
        confirmText="O‘chirish"
      />
    </div>
  )
}
