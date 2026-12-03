import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { LuCheck, LuMapPin, LuPhone, LuRefreshCcw } from 'react-icons/lu'
import { api } from '../lib/api.js'
import { dateTimeUz } from '../lib/format.js'
import { EmptyState, ErrorState, PageHeader, PageLoader } from '../components/ui.jsx'
import { useLanguage } from '../lib/language.jsx'

const COURSE_TYPES = {
  russian: 'Rus tili',
  it: 'IT',
  english: 'Ingliz tili',
  ielts: 'IELTS'
}

export default function OwnerLearningCenterInquiries() {
  const { t } = useLanguage()
  const [inquiries, setInquiries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/owner/learning-center-inquiries')
      setInquiries(data.inquiries || [])
    } catch (requestError) {
      setError(requestError.message || t('Arizalarni yuklab bo‘lmadi.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const updateStatus = async (entry) => {
    try {
      const result = await api(`/owner/learning-center-inquiries/${encodeURIComponent(entry.id)}`, {
        method: 'PATCH',
        body: { status: entry.status === 'yangi' ? 'javob berildi' : 'yangi' }
      })
      setInquiries((current) => current.map((item) => item.id === entry.id ? result.inquiry : item))
      toast.success(t(result.message))
    } catch (requestError) {
      toast.error(t(requestError.message))
    }
  }

  if (loading) return <PageLoader label={t('Arizalar yuklanmoqda...')} />

  return (
    <div>
      <PageHeader eyebrow={t('Xarita')} title={t('Markazlarga yozilish arizalari')} description={t('Xaritadagi markaz va yo‘nalishlardan kelgan yozilish so‘rovlari.')}
        action={<button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>} />
      {error ? <ErrorState message={error} onRetry={load} />
        : !inquiries.length ? <EmptyState icon={LuMapPin} title={t('Hozircha arizalar yo‘q')} description={t('Xaritadan kelgan yozilish so‘rovlari shu yerda ko‘rinadi.')} />
          : <div className="space-y-3">
            {inquiries.map((entry) => (
              <article key={entry.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-extrabold text-slate-900">{entry.fullName}</h2>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${entry.status === 'yangi' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{t(entry.status === 'yangi' ? 'Yangi' : 'Javob berildi')}</span>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs font-bold text-blue-700"><LuMapPin className="h-3.5 w-3.5" />{entry.centerName}</p>
                  <p className="mt-2 text-xs text-slate-600">{t(COURSE_TYPES[entry.courseType] || entry.courseType)} · {entry.qualification}{entry.teacherName ? ` · ${entry.teacherName}` : ''}</p>
                  <p className="mt-1 text-xs text-slate-500">{entry.days.map((day) => t(day)).join(', ')} · {entry.startTime}–{entry.endTime}</p>
                  <p className="mt-1 text-[10px] text-slate-400">{dateTimeUz(entry.createdAt)}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <a href={`tel:${entry.phone}`} className="btn-light text-xs"><LuPhone className="h-3.5 w-3.5" />{entry.phone}</a>
                  <button type="button" onClick={() => updateStatus(entry)} className="btn-primary text-xs">{entry.status === 'yangi' ? <LuCheck className="h-3.5 w-3.5" /> : <LuRefreshCcw className="h-3.5 w-3.5" />}{t(entry.status === 'yangi' ? 'Javob berildi' : 'Yangi')}</button>
                </div>
              </article>
            ))}
          </div>}
    </div>
  )
}
