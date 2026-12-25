import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { LuCheck, LuChevronDown, LuExternalLink, LuImage, LuMapPin, LuPlus, LuSave, LuTrash2 } from 'react-icons/lu'
import CenterMap from './CenterMap.jsx'
import { api, apiBlob } from '../lib/api.js'
import { useLanguage } from '../lib/language.jsx'
import { getBestDevicePosition, positionPayload } from '../lib/deviceLocation.js'
import { ErrorState, PageHeader, Spinner } from './ui.jsx'

const EMPTY_PROFILE = {
  address: '',
  published: false,
  latitude: null,
  longitude: null,
  courses: []
}

const COURSE_TYPE_LABELS = {
  russian: 'Rus tili',
  it: 'IT',
  english: 'Ingliz tili',
  ielts: 'IELTS'
}

function TeacherPicker({ teachers, value, onChange, label, t }) {
  const [open, setOpen] = useState(false)
  const selected = teachers.find((teacher) => teacher.id === value)
  return (
    <div className="relative">
      <label className="label">{label}</label>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)} className="input flex items-center justify-between gap-2 text-left">
        <span className={selected ? 'truncate text-slate-800' : 'truncate text-slate-400'}>{selected?.fullName || t('O‘qituvchini tanlang')}</span>
        <LuChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="listbox" className="absolute left-0 right-0 top-full z-[1200] mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
          {teachers.map((teacher) => (
            <button key={teacher.id} type="button" role="option" aria-selected={value === teacher.id} onClick={() => { onChange(teacher.id); setOpen(false) }} className={`block w-full rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${value === teacher.id ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'}`}>
              {teacher.fullName}
            </button>
          ))}
          {!teachers.length && <p className="px-3 py-2 text-xs text-slate-400">{t('O‘qituvchilar mavjud emas.')}</p>}
        </div>
      )}
    </div>
  )
}

export default function CompanyLearningCenterSettings({ view = 'map' }) {
  const { t } = useLanguage()
  const [profile, setProfile] = useState(EMPTY_PROFILE)
  const [teachers, setTeachers] = useState([])
  const [inquiries, setInquiries] = useState([])
  const [canPublish, setCanPublish] = useState(false)
  const [addCourseOpen, setAddCourseOpen] = useState(false)
  const [newCourse, setNewCourse] = useState({ type: '', teacherId: '', qualification: '' })
  const [centerPhotoUrl, setCenterPhotoUrl] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let objectUrl = ''
    setCenterPhotoUrl('')
    setPhotoError('')
    if (!profile.photo) return () => { active = false }
    apiBlob(`/company/learning-center/photo/${encodeURIComponent(profile.photo)}`)
      .then((blob) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setCenterPhotoUrl(objectUrl)
      })
      .catch((requestError) => {
        if (active) setPhotoError(requestError.message || t('Markaz rasmini yuklab bo‘lmadi.'))
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [profile.photo, t])

  const requestLocation = useCallback(async (automatic = false) => {
    setLocating(true)
    setLocationError('')
    try {
      const position = await getBestDevicePosition()
      const payload = positionPayload(position)
      if (!payload) throw Object.assign(new Error('invalid-coordinates'), { code: 2 })
      setProfile((current) => ({
        ...current,
        latitude: payload.latitude,
        longitude: payload.longitude
      }))
      if (!automatic) toast.success(t('Joylashuv xaritaga qo‘shildi.'))
    } catch (positionError) {
      const message = t(positionError.code === 1
        ? 'Joylashuvga ruxsat berilmadi.'
        : positionError.code === 3
          ? 'Joylashuvni aniqlash vaqti tugadi.'
          : 'Joylashuvni aniqlab bo‘lmadi.')
      setLocationError(message)
      if (!automatic) toast.error(message)
    } finally {
      setLocating(false)
    }
  }, [t])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/company/learning-center')
      setProfile({ ...EMPTY_PROFILE, ...data.profile, courses: data.profile?.courses || [] })
      setTeachers(data.teachers || [])
      setInquiries(data.inquiries || [])
      setCanPublish(Boolean(data.canPublish))
      const hasSavedLocation = data.profile?.latitude != null && data.profile?.latitude !== '' &&
        data.profile?.longitude != null && data.profile?.longitude !== ''
      if (view === 'map' && !hasSavedLocation) requestLocation(true)
    } catch (requestError) {
      setError(requestError.message || t('Markaz xaritasi ma’lumotlarini yuklab bo‘lmadi.'))
    } finally {
      setLoading(false)
    }
  }, [requestLocation, t, view])

  useEffect(() => { void load() }, [load])

  const updateCourse = (index, key, value) => {
    setProfile((current) => ({
      ...current,
      courses: current.courses.map((course, courseIndex) => courseIndex === index ? { ...course, [key]: value } : course)
    }))
  }

  const addCourse = () => {
    const type = newCourse.type.trim().replace(/\s+/g, ' ')
    const qualification = newCourse.qualification.trim().replace(/\s+/g, ' ')
    if (!type || !qualification || !newCourse.teacherId) {
      toast.error(t('Yo‘nalish, o‘qituvchi va darajani to‘liq kiriting.'))
      return
    }
    setProfile((current) => ({
      ...current,
      courses: [...current.courses, {
        id: globalThis.crypto?.randomUUID?.() || `course-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        type,
        teacherId: newCourse.teacherId,
        qualification
      }]
    }))
    setNewCourse({ type: '', teacherId: '', qualification: '' })
    setAddCourseOpen(false)
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const body = canPublish ? profile : { ...profile, published: false }
      const result = await api('/company/learning-center', { method: 'PUT', body })
      setProfile({ ...EMPTY_PROFILE, ...result.profile, courses: result.profile?.courses || [] })
      toast.success(t(result.message))
    } catch (requestError) {
      toast.error(t(requestError.message))
    } finally {
      setSaving(false)
    }
  }

  const uploadCenterPhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) {
      toast.error(t('JPG, PNG yoki WEBP rasm tanlang (3 MB gacha).'))
      return
    }
    const formData = new FormData()
    formData.append('photo', file)
    setUploadingPhoto(true)
    setPhotoError('')
    try {
      const result = await api('/company/learning-center/photo', { method: 'POST', body: formData, isForm: true })
      setProfile((current) => ({ ...current, photo: result.photo }))
      toast.success(t(result.message))
    } catch (requestError) {
      toast.error(t(requestError.message))
    } finally {
      setUploadingPhoto(false)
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
      <PageHeader
        eyebrow={t('Xarita')}
        title={t(view === 'map' ? 'Markaz xaritasi va yo‘nalishlari' : 'Xaritadan kelgan yozilish so‘rovlari')}
        description={t(view === 'map' ? 'Markaz manzili, joylashuvi va xaritada ko‘rinadigan kurslarni boshqaring.' : 'Xarita orqali kelgan yozilish so‘rovlarini ko‘ring va holatini yangilang.')}
        action={view === 'map' ? <Link to="/xarita" className="btn-light"><LuExternalLink className="h-4 w-4" />{t('Ommaviy xaritani ko‘rish')}</Link> : <button type="button" onClick={load} className="btn-light"><LuCheck className="h-4 w-4" />{t('Yangilash')}</button>}
      />

      {view === 'map' && <form onSubmit={save} className="card overflow-hidden">
        <div className="border-b border-slate-100 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold"><LuMapPin className="h-4 w-4 text-electric" />{t('Markaz manzili va xaritadagi profil')}</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">{t('Xaritada ko‘rsatish uchun manzilni kiriting va xaritada markaz joylashgan nuqtani bosing.')}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={canPublish && Boolean(profile.published)}
              aria-label={t('Xaritada ommaga ko‘rsatish')}
              disabled={!canPublish}
              onClick={() => setProfile((current) => ({ ...current, published: !current.published }))}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{t('Xaritada ommaga ko‘rsatish')}</span>
              <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${canPublish && profile.published ? 'bg-blue-600' : 'bg-slate-300'}`}>
                <span className={`absolute left-0 top-1 h-4 w-4 rounded-full bg-white shadow transition-transform ${canPublish && profile.published ? 'translate-x-6' : 'translate-x-1'}`} />
              </span>
            </button>
          </div>
          {!canPublish && <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">{t('Ommaviy xarita ushbu tarifda yoqilmagan. Owner tarif sozlamalarida xarita modulini yoqishi kerak.')}</p>}
          <div className="mt-4">
            <label className="label">{t('O‘quv markazi manzili *')}</label>
            <input className="input" maxLength={220} value={profile.address} onChange={(event) => setProfile((current) => ({ ...current, address: event.target.value }))} placeholder={t('Shahar, tuman, ko‘cha va bino')} required />
          </div>
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold text-slate-800">{t('Markaz binosining tashqi ko‘rinishi')}</p>
                <p className="mt-1 text-[11px] text-slate-500">{t('JPG, PNG yoki WEBP, 3 MB gacha.')}</p>
              </div>
              <label className="btn-light relative cursor-pointer text-xs">
                {uploadingPhoto ? <Spinner className="h-4 w-4" /> : <LuImage className="h-4 w-4" />}
                {t(profile.photo ? 'Rasmni almashtirish' : 'Rasm yuklash')}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploadingPhoto} onChange={uploadCenterPhoto} />
              </label>
            </div>
            {centerPhotoUrl && <img src={centerPhotoUrl} alt={t('Markaz binosining tashqi ko‘rinishi')} className="mt-3 max-h-56 w-full rounded-xl object-cover" />}
            {photoError && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-[11px] leading-5 text-red-700">{photoError}</p>}
          </div>
        </div>

        <div className="grid lg:grid-cols-[1.4fr_.6fr]">
          <div className="h-[340px] min-h-[300px] border-b border-slate-100 lg:border-b-0 lg:border-r">
            <CenterMap
              location={hasLocation ? { latitude: profile.latitude, longitude: profile.longitude, label: profile.address } : null}
              onChooseLocation={({ lat, lng }) => {
                setLocationError('')
                setProfile((current) => ({
                  ...current,
                  latitude: Number(lat.toFixed(6)),
                  longitude: Number(lng.toFixed(6))
                }))
              }}
            />
          </div>
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-slate-800">{t('Koordinatalar')}</p>
              <button type="button" disabled={locating} onClick={() => requestLocation(false)} className="btn-light px-3 py-2 text-[10px]">
                {locating ? <Spinner className="h-3.5 w-3.5" /> : <LuMapPin className="h-3.5 w-3.5" />}
                {t('Joylashuvimdan foydalanish')}
              </button>
            </div>
            <div>
              <label className="label">{t('Kenglik')}</label>
              <input type="number" step="any" min="-90" max="90" className="input" value={profile.latitude ?? ''} onChange={(event) => setProfile((current) => ({ ...current, latitude: event.target.value }))} />
            </div>
            <div>
              <label className="label">{t('Uzunlik')}</label>
              <input type="number" step="any" min="-180" max="180" className="input" value={profile.longitude ?? ''} onChange={(event) => setProfile((current) => ({ ...current, longitude: event.target.value }))} />
            </div>
            <p className="rounded-xl bg-blue-50 p-3 text-[11px] leading-5 text-blue-700">{t('Xaritadagi istalgan joyni bosing yoki koordinatalarni qo‘lda kiriting.')}</p>
            {locationError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-[11px] leading-5 text-red-700">{locationError}</p>}
          </div>
        </div>

        <div className="border-t border-slate-100 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold">{t('Yo‘nalishlar va o‘qituvchilar')}</h3>
              <p className="mt-1 text-[11px] text-slate-500">{t('Xarita sahifasida ommaga ko‘rinadigan fan, ustoz va malaka darajalarini kiriting.')}</p>
            </div>
            <button type="button" aria-expanded={addCourseOpen} onClick={() => setAddCourseOpen((open) => !open)} className="btn-light text-xs"><LuPlus className="h-4 w-4" />{t('Yo‘nalish qo‘shish')}</button>
          </div>

          {addCourseOpen && (
            <div className="mb-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <div>
                  <label className="label">{t('Yo‘nalish')}</label>
                  <input className="input" maxLength={80} value={newCourse.type} onChange={(event) => setNewCourse((current) => ({ ...current, type: event.target.value }))} placeholder={t('Yo‘nalish nomini yozing')} required />
                </div>
                <TeacherPicker teachers={teachers} value={newCourse.teacherId} onChange={(teacherId) => setNewCourse((current) => ({ ...current, teacherId }))} label={t('O‘qituvchi')} t={t} />
                <div>
                  <label className="label">{t('O‘qituvchi darajasi')}</label>
                  <input className="input" maxLength={60} value={newCourse.qualification} onChange={(event) => setNewCourse((current) => ({ ...current, qualification: event.target.value }))} placeholder={t('Darajani yozing')} required />
                </div>
              </div>
              {!teachers.length && <p className="mt-2 text-[11px] text-amber-700">{t('Avval jamoa bo‘limida o‘qituvchi hisobini yarating.')}</p>}
              <div className="mt-3 flex justify-end">
                <button type="button" onClick={addCourse} disabled={!teachers.length} className="btn-primary text-xs"><LuPlus className="h-4 w-4" />{t('Qo‘shish')}</button>
              </div>
            </div>
          )}
          <div className="space-y-3">
            {profile.courses.map((course, index) => (
              <div key={course.id} className="grid gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-[1fr_1.2fr_1fr_auto]">
                <div>
                  <label className="label">{t('Yo‘nalish')}</label>
                  <input className="input" maxLength={80} value={COURSE_TYPE_LABELS[course.type] || course.type} onChange={(event) => updateCourse(index, 'type', event.target.value)} required />
                </div>
                <TeacherPicker teachers={teachers} value={course.teacherId} onChange={(teacherId) => updateCourse(index, 'teacherId', teacherId)} label={t('O‘qituvchi')} t={t} />
                <div>
                  <label className="label">{t('O‘qituvchi darajasi')}</label>
                  <input className="input" maxLength={60} value={course.qualification} onChange={(event) => updateCourse(index, 'qualification', event.target.value)} required />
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
      </form>}

      {view === 'inquiries' && <section className="card p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold">{t('Xaritadan kelgan sinov darsi so‘rovlari')}</h2>
            <p className="mt-1 text-[11px] text-slate-500">{t('Sinov darsi so‘rovlari tanlangan kurs, sana va guruh vaqti bilan shu yerda ko‘rinadi.')}</p>
          </div>
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">{inquiries.filter((entry) => entry.status === 'yangi').length} {t('yangi')}</span>
        </div>
        <div className="space-y-2">
          {inquiries.map((inquiry) => (
            <div key={inquiry.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
              <div>
                <p className="text-xs font-extrabold">{inquiry.fullName} <span className="font-semibold text-slate-400">· {t({ russian: 'Rus tili', it: 'IT', english: 'Ingliz tili', ielts: 'IELTS' }[inquiry.courseType] || inquiry.courseType)} · {inquiry.qualification}</span></p>
                <p className="mt-1 text-[11px] text-slate-500">{inquiry.trialDate ? `${t('Sinov darsi')}: ${inquiry.trialDate} · ` : ''}{inquiry.days.map((day) => t(day)).join(', ')} · {inquiry.startTime}–{inquiry.endTime} · <a href={`tel:${inquiry.phone}`} className="font-bold text-blue-700">{inquiry.phone}</a></p>
              </div>
              <button type="button" onClick={() => updateInquiry(inquiry)} className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${inquiry.status === 'javob berildi' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                {inquiry.status === 'javob berildi' && <LuCheck className="h-3 w-3" />}{t(inquiry.status === 'javob berildi' ? 'Javob berildi' : 'Yangi')}
              </button>
            </div>
          ))}
          {!inquiries.length && <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">{t('Hozircha yozilish so‘rovlari yo‘q.')}</p>}
        </div>
      </section>}
    </div>
  )
}
