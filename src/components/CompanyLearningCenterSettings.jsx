import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { LuCheck, LuMapPin, LuPlus, LuSave, LuTrash2 } from 'react-icons/lu'
import CenterMap from './CenterMap.jsx'
import { api } from '../lib/api.js'
import { CENTER_COURSE_LEVELS, CENTER_COURSE_TYPES } from '../../shared/learning-center-options.js'
import { useLanguage } from '../lib/language.jsx'
import { ErrorState, Spinner } from './ui.jsx'

const EMPTY_PROFILE = {
  address: '',
  published: false,
  latitude: null,
  longitude: null,
  courses: []
}

export default function CompanyLearningCenterSettings() {
  const { t } = useLanguage()
  const [profile, setProfile] = useState(EMPTY_PROFILE)
  const [teachers, setTeachers] = useState([])
  const [inquiries, setInquiries] = useState([])
  const [canPublish, setCanPublish] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/company/learning-center')
      setProfile({ ...EMPTY_PROFILE, ...data.profile, courses: data.profile?.courses || [] })
      setTeachers(data.teachers || [])
      setInquiries(data.inquiries || [])
      setCanPublish(Boolean(data.canPublish))
    } catch (requestError) {
      setError(requestError.message || t('Markaz xaritasi ma’lumotlarini yuklab bo‘lmadi.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const updateCourse = (index, key, value) => {
    setProfile((current) => ({
      ...current,
      courses: current.courses.map((course, courseIndex) => {
        if (courseIndex !== index) return course
        if (key === 'type') return { ...course, type: value, qualification: CENTER_COURSE_LEVELS[value][0] }
        return { ...course, [key]: value }
      })
    }))
  }

  const addCourse = () => {
    if (!teachers.length) {
      toast.error(t('Avval jamoa bo‘limida o‘qituvchi hisobini yarating.'))
      return
    }
    setProfile((current) => ({
      ...current,
      courses: [...current.courses, {
        id: globalThis.crypto?.randomUUID?.() || `course-${Date.now()}`,
        type: 'russian',
        teacherId: teachers[0].id,
        qualification: CENTER_COURSE_LEVELS.russian[0]
      }]
    }))
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const body = canPublish ? profile : { ...profile, published: false }
      const result = await api('/company/learning-center', { method: 'PUT', body })
      setProfile({ ...EMPTY_PROFILE, ...result.profile })
      toast.success(t(result.message))
    } catch (requestError) {
      toast.error(t(requestError.message))
    } finally {
      setSaving(false)
    }
  }

  const updateInquiry = async (inquiry) => {
    try {
      const result = await api(`/company/learning-center-inquiries/${encodeURIComponent(inquiry.id)}`, {
        method: 'PATCH',
        body: { status: inquiry.status === 'yangi' ? 'javob berildi' : 'yangi' }
      })
      setInquiries((current) => current.map((entry) => entry.id === inquiry.id ? result.inquiry : entry))
      toast.success(t(result.message))
    } catch (requestError) {
      toast.error(t(requestError.message))
    }
  }

  if (loading) return <div className="card mt-4 grid min-h-40 place-items-center"><Spinner className="h-6 w-6 text-electric" /></div>
  if (error) return <div className="mt-4"><ErrorState message={error} onRetry={load} /></div>

  const hasLocation = profile.latitude != null && profile.longitude != null &&
    Number.isFinite(Number(profile.latitude)) && Number.isFinite(Number(profile.longitude))

  return (
    <div className="mt-4 space-y-4">
      <form onSubmit={save} className="card overflow-hidden">
        <div className="border-b border-slate-100 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold"><LuMapPin className="h-4 w-4 text-electric" />{t('Markaz manzili va xaritadagi profil')}</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">{t('Xaritada ko‘rsatish uchun manzilni kiriting va xaritada markaz joylashgan nuqtani bosing.')}</p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold">
              <input type="checkbox" checked={canPublish && Boolean(profile.published)} disabled={!canPublish} onChange={(event) => setProfile((current) => ({ ...current, published: event.target.checked }))} />
              {t('Xaritada ommaga ko‘rsatish')}
            </label>
          </div>
          {!canPublish && <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">{t('Ommaviy xarita ushbu tarifda yoqilmagan. Owner tarif sozlamalarida xarita modulini yoqishi kerak.')}</p>}
          <div className="mt-4">
            <label className="label">{t('O‘quv markazi manzili *')}</label>
            <input className="input" maxLength={220} value={profile.address} onChange={(event) => setProfile((current) => ({ ...current, address: event.target.value }))} placeholder={t('Shahar, tuman, ko‘cha va bino')} required />
          </div>
        </div>

        <div className="grid lg:grid-cols-[1.4fr_.6fr]">
          <div className="h-[340px] min-h-[300px] border-b border-slate-100 lg:border-b-0 lg:border-r">
            <CenterMap
              location={hasLocation ? { latitude: profile.latitude, longitude: profile.longitude, label: profile.address } : null}
              onChooseLocation={({ lat, lng }) => setProfile((current) => ({
                ...current,
                latitude: Number(lat.toFixed(6)),
                longitude: Number(lng.toFixed(6))
              }))}
            />
          </div>
          <div className="space-y-3 p-4">
            <p className="text-xs font-extrabold text-slate-800">{t('Koordinatalar')}</p>
            <div>
              <label className="label">{t('Kenglik')}</label>
              <input type="number" step="any" min="-90" max="90" className="input" value={profile.latitude ?? ''} onChange={(event) => setProfile((current) => ({ ...current, latitude: event.target.value }))} />
            </div>
            <div>
              <label className="label">{t('Uzunlik')}</label>
              <input type="number" step="any" min="-180" max="180" className="input" value={profile.longitude ?? ''} onChange={(event) => setProfile((current) => ({ ...current, longitude: event.target.value }))} />
            </div>
            <p className="rounded-xl bg-blue-50 p-3 text-[11px] leading-5 text-blue-700">{t('Xaritadagi istalgan joyni bosing yoki koordinatalarni qo‘lda kiriting.')}</p>
          </div>
        </div>

        <div className="border-t border-slate-100 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold">{t('Yo‘nalishlar va o‘qituvchilar')}</h3>
              <p className="mt-1 text-[11px] text-slate-500">{t('Xarita sahifasida ommaga ko‘rinadigan fan, ustoz va malaka darajalarini kiriting.')}</p>
            </div>
            <button type="button" onClick={addCourse} className="btn-light text-xs"><LuPlus className="h-4 w-4" />{t('Yo‘nalish qo‘shish')}</button>
          </div>

          {!teachers.length && <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">{t('Yo‘nalish qo‘shishdan oldin Jamoa bo‘limida o‘qituvchi hisobini yarating.')}</p>}
          <div className="space-y-3">
            {profile.courses.map((course, index) => (
              <div key={course.id} className="grid gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-[1fr_1.2fr_1fr_auto]">
                <div>
                  <label className="label">{t('Yo‘nalish')}</label>
                  <select className="input" value={course.type} onChange={(event) => updateCourse(index, 'type', event.target.value)}>
                    {CENTER_COURSE_TYPES.map((type) => <option key={type} value={type}>{t({ russian: 'Rus tili', it: 'IT', english: 'Ingliz tili', ielts: 'IELTS' }[type])}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">{t('O‘qituvchi')}</label>
                  <select className="input" value={course.teacherId} onChange={(event) => updateCourse(index, 'teacherId', event.target.value)} required>
                    <option value="">{t('O‘qituvchini tanlang')}</option>
                    {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.fullName}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">{t('O‘qituvchi darajasi')}</label>
                  <select className="input" value={course.qualification} onChange={(event) => updateCourse(index, 'qualification', event.target.value)}>
                    {CENTER_COURSE_LEVELS[course.type].map((level) => <option key={level} value={level}>{level}</option>)}
                  </select>
                </div>
                <button type="button" aria-label={t('Yo‘nalishni o‘chirish')} onClick={() => setProfile((current) => ({ ...current, courses: current.courses.filter((_, courseIndex) => courseIndex !== index) }))} className="grid h-10 w-10 place-items-center self-end rounded-xl border border-red-100 bg-white text-red-500 hover:bg-red-50"><LuTrash2 className="h-4 w-4" /></button>
              </div>
            ))}
            {!profile.courses.length && <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">{t('Hali yo‘nalish qo‘shilmagan.')}</p>}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-slate-400">{t('Ommaga chiqarish uchun manzil, xaritadagi nuqta va kamida bitta o‘qituvchili yo‘nalish kerak.')}</p>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? <Spinner className="h-4 w-4" /> : <LuSave className="h-4 w-4" />}{t('Xarita profilini saqlash')}</button>
          </div>
        </div>
      </form>

      <section className="card p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold">{t('Xaritadan kelgan yozilish so‘rovlari')}</h2>
            <p className="mt-1 text-[11px] text-slate-500">{t('Qiziqqanlar tanlagan kursi, kun va vaqti bilan shu yerda ko‘rinadi.')}</p>
          </div>
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">{inquiries.filter((entry) => entry.status === 'yangi').length} {t('yangi')}</span>
        </div>
        <div className="space-y-2">
          {inquiries.map((inquiry) => (
            <div key={inquiry.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
              <div>
                <p className="text-xs font-extrabold">{inquiry.fullName} <span className="font-semibold text-slate-400">· {inquiry.courseType === 'russian' ? t('Rus tili') : inquiry.courseType === 'english' ? t('Ingliz tili') : t(inquiry.courseType.toUpperCase())} · {inquiry.qualification}</span></p>
                <p className="mt-1 text-[11px] text-slate-500">{inquiry.days.map((day) => t(day)).join(', ')} · {inquiry.startTime}–{inquiry.endTime} · <a href={`tel:${inquiry.phone}`} className="font-bold text-blue-700">{inquiry.phone}</a></p>
              </div>
              <button type="button" onClick={() => updateInquiry(inquiry)} className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${inquiry.status === 'javob berildi' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                {inquiry.status === 'javob berildi' && <LuCheck className="h-3 w-3" />}{t(inquiry.status === 'javob berildi' ? 'Javob berildi' : 'Yangi')}
              </button>
            </div>
          ))}
          {!inquiries.length && <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">{t('Hozircha yozilish so‘rovlari yo‘q.')}</p>}
        </div>
      </section>
    </div>
  )
}
