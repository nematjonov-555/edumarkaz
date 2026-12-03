import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { LuArrowLeft, LuBookOpen, LuGraduationCap, LuMapPin, LuSearch, LuSend, LuX } from 'react-icons/lu'
import Brand from '../components/Brand.jsx'
import CenterMap from '../components/CenterMap.jsx'
import { api } from '../lib/api.js'
import { Modal, Spinner } from '../components/ui.jsx'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'
import { LEARNING_DAYS } from '../../shared/learning-center-options.js'

const COURSE_TYPES = {
  russian: 'Rus tili',
  it: 'IT',
  english: 'Ingliz tili',
  ielts: 'IELTS'
}

const emptyInquiry = { fullName: '', phone: '', days: [], startTime: '16:00', endTime: '18:00' }

export default function LearningCenterMap() {
  const { t, language } = useLanguage()
  const [centers, setCenters] = useState([])
  const [selectedCenterId, setSelectedCenterId] = useState('')
  const [search, setSearch] = useState('')
  const [course, setCourse] = useState(null)
  const [form, setForm] = useState(emptyInquiry)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api('/public/learning-centers')
      .then(({ centers: result }) => {
        if (!active) return
        setCenters(result || [])
        if (result?.length) setSelectedCenterId(result[0].id)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || t('Markazlar xaritasini yuklab bo‘lmadi.'))
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [t])

  const visibleCenters = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    if (!query) return centers
    return centers.filter((center) => [center.name, center.address, ...center.courses.map((entry) => COURSE_TYPES[entry.type])]
      .filter(Boolean)
      .some((value) => value.toLocaleLowerCase().includes(query)))
  }, [centers, search])

  const selectedCenter = visibleCenters.find((center) => center.id === selectedCenterId) || visibleCenters[0]
  const setField = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const closeForm = () => {
    setCourse(null)
    setForm(emptyInquiry)
  }
  const toggleDay = (day) => setForm((current) => ({
    ...current,
    days: current.days.includes(day) ? current.days.filter((entry) => entry !== day) : [...current.days, day]
  }))

  const submitInquiry = async (event) => {
    event.preventDefault()
    if (!selectedCenter || !course) return
    setSaving(true)
    try {
      const result = await api('/public/learning-center-inquiries', {
        method: 'POST',
        body: { ...form, centerId: selectedCenter.id, courseId: course.id }
      })
      toast.success(t(result.message))
      closeForm()
    } catch (requestError) {
      toast.error(t(requestError.message))
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label={t('Bosh sahifaga qaytish')} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"><LuArrowLeft className="h-4 w-4" /></Link>
            <Brand to="/" />
            <span className="hidden h-6 w-px bg-slate-200 sm:block" />
            <h1 className="hidden text-sm font-extrabold text-slate-800 sm:block">{t('O‘quv markazlari xaritasi')}</h1>
          </div>
          <LanguageSelector />
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-4 py-5 sm:py-7">
        <div className="mb-5">
          <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-blue-600">{t('EduNur xaritasi')}</p>
          <h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{t('O‘zingizga mos o‘quv markazini toping')}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{t('Markazlar manzili, kurslari va o‘qituvchilar darajalarini ko‘ring. Mos yo‘nalishni tanlab, dars uchun so‘rov yuboring.')}</p>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(320px,.82fr)_minmax(0,1.8fr)]">
          <section className="order-2 flex min-h-[420px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm xl:order-1 xl:max-h-[calc(100vh-210px)]">
            <div className="border-b border-slate-100 p-4">
              <div className="relative">
                <LuSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input className="input pl-10" placeholder={t('Markaz, manzil yoki yo‘nalish bo‘yicha qidiring')} value={search} onChange={(event) => setSearch(event.target.value)} />
              </div>
              <p className="mt-2 text-[11px] font-semibold text-slate-400">{centers.length} {t('ta markaz xaritada')}</p>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
              {loading ? <div className="grid min-h-48 place-items-center"><Spinner className="h-6 w-6 text-blue-600" /></div>
                : error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>
                  : visibleCenters.map((center) => (
                    <button key={center.id} type="button" onClick={() => setSelectedCenterId(center.id)}
                      className={`w-full rounded-2xl border p-4 text-left transition ${selectedCenter?.id === center.id ? 'border-blue-300 bg-blue-50/70 ring-2 ring-blue-100' : 'border-slate-100 bg-white hover:border-blue-200 hover:bg-slate-50'}`}>
                      <span className="flex items-start gap-2">
                        <LuMapPin className={`mt-0.5 h-4 w-4 shrink-0 ${selectedCenter?.id === center.id ? 'text-blue-600' : 'text-slate-400'}`} />
                        <span className="min-w-0">
                          <span className="block text-sm font-black text-slate-900">{center.name}</span>
                          <span className="mt-1 block text-xs leading-5 text-slate-500">{center.address}</span>
                        </span>
                      </span>
                      <span className="mt-3 flex flex-wrap gap-1.5">
                        {center.courses.map((entry) => <span key={entry.id} className="rounded-full bg-white px-2 py-1 text-[10px] font-bold text-blue-700 ring-1 ring-blue-100">{t(COURSE_TYPES[entry.type])} · {entry.qualification}</span>)}
                      </span>
                    </button>
                  ))}
              {!loading && !error && !visibleCenters.length && <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">{t(centers.length ? 'Qidiruv bo‘yicha markaz topilmadi.' : 'Hozircha xaritada markazlar yo‘q.')}</div>}
            </div>
          </section>

          <section className="order-1 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm xl:order-2">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-extrabold">{t('Xaritadagi o‘quv markazlari')}</p>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">{visibleCenters.length} {t('ta joy')}</span>
            </div>
            <div className="h-[52vh] min-h-[360px] sm:h-[62vh] xl:h-[calc(100vh-270px)]">
              <CenterMap centers={visibleCenters} selectedCenterId={selectedCenter?.id || ''} onSelectCenter={setSelectedCenterId} />
            </div>
          </section>
        </div>

        {selectedCenter && (
          <section className="mt-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-lg font-black">{selectedCenter.name}</h3>
                <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-500"><LuMapPin className="mt-0.5 h-4 w-4 shrink-0" />{selectedCenter.address}</p>
              </div>
              <a href={`https://www.openstreetmap.org/?mlat=${selectedCenter.latitude}&mlon=${selectedCenter.longitude}#map=16/${selectedCenter.latitude}/${selectedCenter.longitude}`} target="_blank" rel="noreferrer" className="btn-light text-xs">{t('Xaritada yo‘lni ko‘rish')}</a>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {selectedCenter.courses.map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                  <p className="flex items-center gap-2 text-sm font-extrabold"><LuBookOpen className="h-4 w-4 text-blue-600" />{t(COURSE_TYPES[entry.type])}</p>
                  <p className="mt-2 text-xs text-slate-500"><LuGraduationCap className="mr-1 inline h-3.5 w-3.5" />{entry.teacherName}</p>
                  <p className="mt-1 text-xs font-bold text-slate-700">{t('O‘qituvchi darajasi')}: {entry.qualification}</p>
                  <button type="button" onClick={() => { setCourse(entry); setForm(emptyInquiry) }} className="btn-primary mt-4 w-full text-xs"><LuSend className="h-3.5 w-3.5" />{t('Shu yo‘nalishga yozilish')}</button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <Modal open={Boolean(course)} onClose={closeForm} title={t('Darsga yozilish so‘rovi')} description={course ? `${selectedCenter?.name} · ${t(COURSE_TYPES[course.type])} · ${course.qualification}` : ''} size="md"
        footer={<><button type="button" className="btn-light" onClick={closeForm}><LuX className="h-4 w-4" />{t('Bekor qilish')}</button><button type="submit" form="learning-center-inquiry" disabled={saving} className="btn-primary">{saving ? <Spinner className="h-4 w-4" /> : <LuSend className="h-4 w-4" />}{t('So‘rov yuborish')}</button></>}>
        <form id="learning-center-inquiry" onSubmit={submitInquiry} className="space-y-4">
          <div>
            <label className="label">{t('Ism familiya *')}</label>
            <input className="input" autoComplete="name" minLength={3} maxLength={100} value={form.fullName} onChange={setField('fullName')} required />
          </div>
          <div>
            <label className="label">{t('Aloqa uchun telefon raqam *')}</label>
            <input className="input" type="tel" autoComplete="tel" placeholder="+998 90 123 45 67" value={form.phone} onChange={setField('phone')} required />
          </div>
          <fieldset>
            <legend className="label">{t('Qaysi kunlari darsga bora olasiz? *')}</legend>
            <div className="flex flex-wrap gap-2">
              {LEARNING_DAYS.map((day) => <button key={day} type="button" aria-pressed={form.days.includes(day)} onClick={() => toggleDay(day)}
                className={`h-9 min-w-10 rounded-lg border px-2 text-xs font-bold ${form.days.includes(day) ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300'}`}>{t(day)}</button>)}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">{t('Boshlanish vaqti *')}</label><input type="time" className="input" value={form.startTime} onChange={setField('startTime')} required /></div>
            <div><label className="label">{t('Tugash vaqti *')}</label><input type="time" className="input" value={form.endTime} onChange={setField('endTime')} required /></div>
          </div>
          <p className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-700">{t('So‘rovingiz tanlangan o‘quv markaziga yuboriladi. Markaz siz bilan telefon orqali bog‘lanadi.')}</p>
        </form>
      </Modal>
    </main>
  )
}
