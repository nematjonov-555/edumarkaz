import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { dateUz } from '../lib/format.js'
import { useLanguage, localizedPath } from '../lib/language.jsx'
import { ButtonSelect, EmptyState, ErrorState, Field, PageHeader, PageLoader } from '../components/ui.jsx'
import { LuArrowLeft, LuCalendarClock, LuCheck, LuClipboardList, LuPlus, LuRefreshCcw } from 'react-icons/lu'

const emptyForm = { title: '', description: '', assignedTo: '', dueDate: '' }

const statusLabel = {
  yangi: 'Yangi',
  jarayonda: 'Jarayonda',
  bajarildi: 'Bajarildi'
}

export default function CompanyTasks({ teacherView = false }) {
  const { t, language } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const canManage = ['boshliq', 'menejer'].includes(account?.user?.role)
  const [tasks, setTasks] = useState([])
  const [team, setTeam] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [updating, setUpdating] = useState('')
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/company/tasks')
      setTasks(data.tasks || [])
      setTeam(data.team || [])
      setForm((current) => ({
        ...current,
        assignedTo: current.assignedTo || data.team?.[0]?.id || ''
      }))
    } catch (requestError) {
      setError(handleError(requestError, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const createTask = async (event) => {
    event.preventDefault()
    if (!form.assignedTo) return toast.error(t('Xodimni tanlang'))
    setSaving(true)
    try {
      const result = await api('/company/tasks', { method: 'POST', body: form })
      toast.success(t(result.message))
      setForm((current) => ({ ...emptyForm, assignedTo: current.assignedTo }))
      await load()
    } catch (requestError) {
      toast.error(handleError(requestError, false))
    } finally {
      setSaving(false)
    }
  }

  const updateStatus = async (task, status) => {
    setUpdating(task.id)
    try {
      const result = await api(`/company/tasks/${encodeURIComponent(task.id)}`, {
        method: 'PATCH',
        body: { status }
      })
      setTasks((current) => current.map((entry) => entry.id === task.id ? result.task : entry))
      toast.success(t(result.message))
    } catch (requestError) {
      toast.error(handleError(requestError, false))
    } finally {
      setUpdating('')
    }
  }

  if (loading) return <PageLoader label={t('Vazifalar yuklanmoqda...')} />
  if (error) return <ErrorState message={error} onRetry={load} />

  const completed = tasks.filter((task) => task.status === 'bajarildi').length

  return (
    <div className={teacherView ? 'page-bg min-h-screen p-4 sm:p-6' : ''}>
      {teacherView && (
        <Link to={localizedPath('/oqituvchi', language)} className="mb-4 inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-electric">
          <LuArrowLeft className="h-4 w-4" />{t('O‘qituvchi paneliga qaytish')}
        </Link>
      )}
      <PageHeader
        eyebrow={t('Jamoa')}
        title={t('Xodimlar vazifalari')}
        description={t('Biriktirilgan ishlar, mas’ullar va bajarish muddatlarini kuzating.')}
        action={<button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>}
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="card flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-electric"><LuClipboardList className="h-5 w-5" /></span>
          <div><p className="text-xs font-semibold text-slate-500">{t('Jami vazifalar')}</p><p className="text-lg font-extrabold text-slate-900">{tasks.length}</p></div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><LuCheck className="h-5 w-5" /></span>
          <div><p className="text-xs font-semibold text-slate-500">{t('Bajarilgan')}</p><p className="text-lg font-extrabold text-slate-900">{completed}</p></div>
        </div>
      </div>

      {canManage && (
        <form onSubmit={createTask} className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Vazifa nomi *" className="lg:col-span-2">
            <input className="input" minLength={3} maxLength={120} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} required />
          </Field>
          <Field label="Mas’ul xodim *">
            <ButtonSelect
              value={form.assignedTo}
              ariaLabel={t('Mas’ul xodim *')}
              placeholder="Xodimni tanlang"
              disabled={!team.length}
              onChange={(event) => setForm((current) => ({ ...current, assignedTo: event.target.value }))}
              options={[{ value: '', label: 'Xodimni tanlang' }, ...team.map((member) => ({ value: member.id, label: member.fullName }))]}
            />
          </Field>
          <Field label="Bajarish muddati">
            <input className="input" type="date" value={form.dueDate} onChange={(event) => setForm((current) => ({ ...current, dueDate: event.target.value }))} />
          </Field>
          <button type="submit" disabled={saving || !team.length} className="btn-primary self-end">
            <LuPlus className="h-4 w-4" />{t(saving ? 'Saqlanmoqda...' : 'Vazifa biriktirish')}
          </button>
          <Field label="Tavsif" className="sm:col-span-2 lg:col-span-5">
            <textarea className="input min-h-[72px] resize-y" maxLength={500} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
          </Field>
        </form>
      )}

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-extrabold text-slate-800">{t(canManage ? 'Vazifalar ro‘yxati' : 'Menga biriktirilgan vazifalar')}</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {tasks.map((task) => {
            const nextStatus = task.status === 'yangi' ? 'jarayonda' : task.status === 'jarayonda' ? 'bajarildi' : 'yangi'
            const buttonLabel = task.status === 'yangi' ? 'Boshlash' : task.status === 'jarayonda' ? 'Bajarildi' : 'Qayta ochish'
            return (
              <article key={task.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-800">{task.title}</h3>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${task.status === 'bajarildi' ? 'bg-emerald-50 text-emerald-700' : task.status === 'jarayonda' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'}`}>{t(statusLabel[task.status] || task.status)}</span>
                  </div>
                  {task.description && <p className="mt-1 max-w-3xl whitespace-pre-wrap text-xs leading-5 text-slate-600">{task.description}</p>}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                    {canManage && <span>{t('Mas’ul')}: {task.assignedName}</span>}
                    {task.dueDate && <span className="inline-flex items-center gap-1"><LuCalendarClock className="h-3.5 w-3.5" />{t('Muddat')}: {dateUz(task.dueDate)}</span>}
                  </div>
                </div>
                <button type="button" disabled={updating === task.id} onClick={() => updateStatus(task, nextStatus)} className="btn-light shrink-0">
                  {task.status === 'jarayonda' ? <LuCheck className="h-4 w-4" /> : <LuRefreshCcw className="h-4 w-4" />}
                  {t(buttonLabel)}
                </button>
              </article>
            )
          })}
          {!tasks.length && <EmptyState icon={LuClipboardList} title={t('Hozircha vazifa yo‘q')} description={t(canManage ? 'Xodimga vazifa biriktiring, u shu ro‘yxatda ko‘rinadi.' : 'Rahbaringiz sizga vazifa biriktirganda shu yerda ko‘rinadi.')} />}
        </div>
      </section>
    </div>
  )
}
