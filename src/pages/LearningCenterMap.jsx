import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { LuArrowLeft, LuBookOpen, LuGraduationCap, LuMapPin, LuNavigation, LuSearch, LuSend, LuX } from 'react-icons/lu'
import Brand from '../components/Brand.jsx'
import CenterMap from '../components/CenterMap.jsx'
import { API_BASE, api } from '../lib/api.js'
import { Modal, Spinner } from '../components/ui.jsx'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'
import { daysLabel, todayInput } from '../lib/format.js'
import { getBestDevicePosition, positionPayload } from '../lib/deviceLocation.js'

const COURSE_TYPES = {
  russian: 'Rus tili',
  it: 'IT',
  english: 'Ingliz tili',
  ielts: 'IELTS'
}

const ROUTING_MODES = [
  { id: 'car', endpoint: 'routed-car', profile: 'driving', label: 'Transport' },
  { id: 'walk', endpoint: 'routed-foot', profile: 'foot', label: 'Piyoda' },
  { id: 'bicycle', endpoint: 'routed-bike', profile: 'bike', label: 'Velosiped' }
]

const emptyInquiry = { fullName: '', phone: '', trialDate: todayInput() }

function isCompactMapViewport() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 1024px)').matches
}

export default function LearningCenterMap() {
  const { t, language } = useLanguage()
  const [centers, setCenters] = useState([])
  const [selectedCenterId, setSelectedCenterId] = useState('')
  const [search, setSearch] = useState('')
  const [compactLayout, setCompactLayout] = useState(isCompactMapViewport)
  const [panelOpen, setPanelOpen] = useState(() => !isCompactMapViewport())
  const [course, setCourse] = useState(null)
  const [selectedGroup, setSelectedGroup] = useState(null)
  const [form, setForm] = useState(emptyInquiry)
  const [directionsOpen, setDirectionsOpen] = useState(false)
  const [routeMode, setRouteMode] = useState('car')
  const [route, setRoute] = useState(null)
  const [routeOrigin, setRouteOrigin] = useState(null)
  const [locationAccuracy, setLocationAccuracy] = useState(null)
  const [locating, setLocating] = useState(false)
  const [choosingOrigin, setChoosingOrigin] = useState(false)
  const [routeError, setRouteError] = useState('')
  const [myLocation, setMyLocation] = useState(null)
  const [routing, setRouting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 1024px)')
    const updateLayout = (event) => {
      setCompactLayout(event.matches)
      if (event.matches) setPanelOpen(false)
    }
    mediaQuery.addEventListener('change', updateLayout)
    return () => mediaQuery.removeEventListener('change', updateLayout)
  }, [])

  useEffect(() => {
    let active = true
    getBestDevicePosition({ timeout: 12000 })
      .then((position) => {
        if (!active) return
        const payload = positionPayload(position)
        if (payload) setMyLocation(payload)
      })
      .catch(() => {})
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    api('/public/learning-centers')
      .then(({ centers: result }) => {
        if (!active) return
        setCenters(result || [])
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
    return centers.filter((center) => [center.name, center.address, ...center.courses.map((entry) => COURSE_TYPES[entry.type] || entry.type)]
      .filter(Boolean)
      .some((value) => value.toLocaleLowerCase().includes(query)))
  }, [centers, search])

  const selectedCenter = visibleCenters.find((center) => center.id === selectedCenterId)
  const visibleRoute = route?.centerId === selectedCenter?.id ? route : null
  const selectCenter = (id) => {
    if (id !== selectedCenterId) {
      setRoute(null)
      setRouteError('')
      setDirectionsOpen(false)
      setChoosingOrigin(false)
    }
    setSelectedCenterId(id)
  }
  const setField = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const closeForm = () => {
    setCourse(null)
    setSelectedGroup(null)
    setForm(emptyInquiry)
  }
  const openInquiry = (entry, group) => {
    setCourse(entry)
    setSelectedGroup(group)
    setForm(emptyInquiry)
  }

  const calculateRouteFrom = async (origin) => {
    if (!selectedCenter) return
    setRouting(true)
    setRoute(null)
    setRouteError('')
    const destination = selectedCenter
    const mode = ROUTING_MODES.find((entry) => entry.id === routeMode) || ROUTING_MODES[0]
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 20000)
    try {
      const url = `https://routing.openstreetmap.de/${mode.endpoint}/route/v1/${mode.profile}/${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}?overview=full&geometries=geojson&steps=false`
      const response = await fetch(url, { signal: controller.signal })
      if (!response.ok) throw new Error('route-service-failed')
      const data = await response.json()
      const selectedRoute = data.routes?.[0]
      const coordinates = selectedRoute?.geometry?.coordinates
      if (data.code !== 'Ok' || !selectedRoute || !Array.isArray(coordinates) ||
        coordinates.length < 2 || !Number.isFinite(selectedRoute.distance) ||
        !Number.isFinite(selectedRoute.duration) ||
        coordinates.some((point) => !Array.isArray(point) || point.length < 2 ||
          !Number.isFinite(point[0]) || point[0] < -180 || point[0] > 180 ||
          !Number.isFinite(point[1]) || point[1] < -90 || point[1] > 90)) {
        throw new Error('route-not-found')
      }
      setRoute({
        centerId: destination.id,
        coordinates,
        distance: selectedRoute.distance,
        duration: selectedRoute.duration
      })
    } catch (requestError) {
      setRouteError(t(requestError.name === 'AbortError'
        ? 'Marshrutni hisoblash vaqti tugadi.'
        : requestError.message === 'route-not-found'
          ? 'Tanlangan transport turi uchun yo‘l topilmadi.'
          : 'Yo‘lni hisoblash xizmati vaqtincha ishlamayapti.'))
    } finally {
      window.clearTimeout(timeout)
      setRouting(false)
    }
  }

  const locateRouteOrigin = async (calculateAfterLocate = false) => {
    setLocating(true)
    setRouteError('')
    setRoute(null)
    setRouteOrigin(null)
    setLocationAccuracy(null)
    try {
      const position = await getBestDevicePosition()
      const payload = positionPayload(position)
      if (!payload) throw Object.assign(new Error('invalid-coordinates'), { code: 2 })
      const origin = { ...payload, source: 'device' }
      setMyLocation(payload)
      setRouteOrigin(origin)
      setLocationAccuracy(payload.accuracy)
      setChoosingOrigin(false)
      if (Number.isFinite(payload.accuracy) && payload.accuracy > 150) {
        setRouteError(t('Joylashuv aniqligi past. Boshlanish nuqtasini xaritada tanlang.'))
        return
      }
      if (calculateAfterLocate) void calculateRouteFrom(origin)
    } catch (positionError) {
      setRouteError(t(positionError.code === 1
        ? 'Joylashuvga ruxsat berilmadi.'
        : positionError.code === 3
          ? 'Joylashuvni aniqlash vaqti tugadi.'
          : 'Joylashuvni aniqlab bo‘lmadi.'))
    } finally {
      setLocating(false)
    }
  }

  const calculateDirections = () => {
    if (!selectedCenter) return
    if (!routeOrigin) {
      locateRouteOrigin(true)
      return
    }
    if (routeOrigin.source === 'device' && locationAccuracy > 150) {
      setRouteError(t('Joylashuv aniqligi past. Boshlanish nuqtasini xaritada tanlang.'))
      return
    }
    void calculateRouteFrom(routeOrigin)
  }

  const chooseOriginOnMap = ({ lat, lng }) => {
    if (!choosingOrigin) return
    setRouteOrigin({ latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), source: 'map' })
    setLocationAccuracy(null)
    setChoosingOrigin(false)
    setRoute(null)
    setRouteError('')
  }

  const durationMinutes = visibleRoute ? Math.max(1, Math.round(visibleRoute.duration / 60)) : 0
  const durationHours = Math.floor(durationMinutes / 60)
  const remainingMinutes = durationMinutes % 60
  const durationLabel = durationHours
    ? `${durationHours} ${t('soat')}${remainingMinutes ? ` ${remainingMinutes} ${t('daqiqa')}` : ''}`
    : `${durationMinutes} ${t('daqiqa')}`
  const numberLocale = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'

  const submitInquiry = async (event) => {
    event.preventDefault()
    if (!selectedCenter || !course || !selectedGroup) return
    setSaving(true)
    try {
      const result = await api('/public/learning-center-inquiries', {
        method: 'POST',
        body: { ...form, centerId: selectedCenter.id, courseId: course.id, groupId: selectedGroup.id }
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
    <main className="learning-map relative h-[100dvh] min-h-[560px] overflow-hidden bg-slate-950 text-slate-900">
      <CenterMap
        centers={visibleCenters}
        selectedCenterId={selectedCenter?.id || ''}
        onSelectCenter={selectCenter}
        onChooseLocation={chooseOriginOnMap}
        route={visibleRoute}
        location={directionsOpen && routeOrigin ? {
          latitude: routeOrigin.latitude,
          longitude: routeOrigin.longitude,
          label: t(routeOrigin.source === 'device' ? 'Sizning joylashuvingiz' : 'Tanlangan boshlanish nuqtasi')
        } : directionsOpen && myLocation ? {
          ...myLocation,
          label: t('Sizning joylashuvingiz')
        } : null}
        focusOffset={panelOpen && !compactLayout ? 220 : 0}
        focusOffsetY={panelOpen && compactLayout ? Math.min(220, Math.round(window.innerHeight * 0.25)) : 0}
        className="absolute inset-0"
      />

      <aside className="absolute inset-y-0 left-0 z-[1200] flex w-16 flex-col items-center gap-2 border-r border-slate-200/70 bg-white/95 py-3 shadow-xl backdrop-blur-xl max-[1024px]:inset-y-auto max-[1024px]:left-3 max-[1024px]:top-3 max-[1024px]:w-auto max-[1024px]:flex-row max-[1024px]:rounded-2xl max-[1024px]:border max-[1024px]:px-2 max-[1024px]:py-2">
        <Brand compact to="/" />
        <Link to="/" title={t('Bosh sahifaga qaytish')} aria-label={t('Bosh sahifaga qaytish')} className="mt-3 grid h-11 w-11 place-items-center rounded-2xl text-slate-500 transition hover:bg-slate-100 hover:text-blue-700 max-[1024px]:mt-0">
          <LuArrowLeft className="h-5 w-5" />
        </Link>
        <button type="button" title={t('O‘quv markazlari xaritasi')} aria-label={t('O‘quv markazlari xaritasi')} aria-pressed={panelOpen} onClick={() => setPanelOpen((open) => !open)} className={`grid h-11 w-11 place-items-center rounded-2xl transition ${panelOpen ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25' : 'text-slate-500 hover:bg-slate-100 hover:text-blue-700'}`}>
          <LuSearch className="h-5 w-5" />
        </button>
      </aside>

      {panelOpen && (
        <section aria-label={t('Xaritadagi o‘quv markazlari')} className="absolute bottom-3 left-[72px] top-3 z-[1100] flex w-[min(410px,calc(100vw-80px))] flex-col overflow-hidden rounded-3xl border border-white/80 bg-white/95 shadow-2xl shadow-slate-950/20 backdrop-blur-xl max-[1024px]:left-3 max-[1024px]:right-3 max-[1024px]:top-auto max-[1024px]:h-[50dvh] max-[1024px]:max-h-[460px] max-[1024px]:w-auto">
          <div className="border-b border-slate-100 p-3">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 shadow-sm focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100">
              <LuSearch className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                className="h-12 min-w-0 flex-1 border-0 bg-transparent text-sm font-semibold outline-none placeholder:font-normal placeholder:text-slate-400 focus:ring-0"
                placeholder={t('Markaz, manzil yoki yo‘nalish bo‘yicha qidiring')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {search && <button type="button" aria-label={t('Qidiruvni tozalash')} onClick={() => setSearch('')} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><LuX className="h-4 w-4" /></button>}
            </div>
            <div className="mt-2 flex items-center justify-between px-1 text-[11px] font-semibold text-slate-400">
              <span>{t('Xaritadagi o‘quv markazlari')}</span>
              <span>{visibleCenters.length} {t('ta joy')}</span>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="space-y-2 p-3">
              {loading ? <div className="grid min-h-32 place-items-center"><Spinner className="h-6 w-6 text-blue-600" /></div>
                : error ? <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>
                  : visibleCenters.map((center) => (
                    <button key={center.id} type="button" onClick={() => selectCenter(center.id)} className={`w-full rounded-2xl border p-3 text-left transition ${selectedCenter?.id === center.id ? 'border-blue-300 bg-blue-50/80 ring-2 ring-blue-100' : 'border-slate-100 bg-white hover:border-blue-200 hover:bg-slate-50'}`}>
                      <span className="flex items-start gap-2.5">
                        <LuMapPin className={`mt-0.5 h-4 w-4 shrink-0 ${selectedCenter?.id === center.id ? 'text-blue-600' : 'text-slate-400'}`} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-black text-slate-900">{center.name}</span>
                          <span className="mt-1 block text-xs leading-5 text-slate-500">{center.address}</span>
                        </span>
                      </span>
                    </button>
                  ))}
              {!loading && !error && !visibleCenters.length && <div className="rounded-2xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">{t(centers.length ? 'Qidiruv bo‘yicha markaz topilmadi.' : 'Hozircha xaritada markazlar yo‘q.')}</div>}
            </div>

            {selectedCenter && (
              <div className="border-t border-slate-100 bg-slate-50/80 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h1 className="text-base font-black leading-5 text-slate-900">{selectedCenter.name}</h1>
                    <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-slate-500"><LuMapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{selectedCenter.address}</p>
                  </div>
                  <button type="button" aria-expanded={directionsOpen} onClick={() => setDirectionsOpen((open) => !open)} className="btn-primary shrink-0 px-3 py-2 text-[11px]"><LuNavigation className="h-3.5 w-3.5" />{t('Yo‘l olish')}</button>
                </div>

                {selectedCenter.photo && (
                  <img
                    src={`${API_BASE}/public/learning-center-photos/${encodeURIComponent(selectedCenter.photo)}`}
                    alt={`${selectedCenter.name} — ${t('Markaz binosining tashqi ko‘rinishi')}`}
                    loading="lazy"
                    className="mt-3 max-h-52 w-full rounded-2xl border border-slate-200 object-cover"
                  />
                )}

                {directionsOpen && (
                  <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-3">
                    <p className="text-xs font-extrabold">{t('Qaysi transport turida borasiz?')}</p>
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      <button type="button" disabled={locating || routing} onClick={() => locateRouteOrigin(false)} className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-[10px] font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-50">
                        {locating ? <Spinner className="mx-auto h-4 w-4" /> : t('Mening joylashuvimni aniqlash')}
                      </button>
                      <button type="button" aria-pressed={choosingOrigin} onClick={() => { setChoosingOrigin((value) => !value); setRouteError('') }} className={`rounded-xl border px-2 py-2 text-[10px] font-bold transition ${choosingOrigin ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700'}`}>
                        {t('Xaritadan boshlanish nuqtasini tanlash')}
                      </button>
                    </div>
                    {routeOrigin && (
                      <p className="mt-2 text-[10px] text-slate-500">
                        {t(routeOrigin.source === 'device' ? 'Sizning joylashuvingiz' : 'Tanlangan boshlanish nuqtasi')}
                        {locationAccuracy != null && routeOrigin.source === 'device' && ` · ${t('Joylashuv aniqligi')}: ±${Math.round(locationAccuracy)} m`}
                      </p>
                    )}
                    {choosingOrigin && <p className="mt-2 rounded-xl bg-blue-50 p-2 text-[10px] leading-4 text-blue-700">{t('Boshlanish nuqtasini xaritada belgilang.')}</p>}
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {ROUTING_MODES.map((mode) => (
                        <button key={mode.id} type="button" aria-pressed={routeMode === mode.id} onClick={() => { setRouteMode(mode.id); setRoute(null); setRouteError('') }} className={`rounded-xl border px-1.5 py-2 text-[11px] font-bold transition ${routeMode === mode.id ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300'}`}>
                          {t(mode.label)}
                        </button>
                      ))}
                    </div>
                    <button type="button" disabled={routing || locating || choosingOrigin} onClick={calculateDirections} className="btn-primary mt-2 w-full text-xs">
                      {routing || locating ? <Spinner className="h-4 w-4" /> : <LuNavigation className="h-4 w-4" />}
                      {routing ? t('Yo‘l hisoblanmoqda...') : locating ? t('Joylashuv aniqlanmoqda...') : t('Yo‘lni ko‘rsat')}
                    </button>
                    <p className="mt-2 text-[10px] leading-4 text-slate-500">{t('Joylashuvingiz marshrut hisoblash uchun OpenStreetMap xizmatiga yuboriladi.')}</p>
                    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-[10px] font-semibold underline underline-offset-2">© OpenStreetMap contributors</a>
                    {routeError && <p role="alert" className="mt-2 rounded-xl bg-red-50 p-2.5 text-xs text-red-700">{routeError}</p>}
                    {visibleRoute && <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">{t('Taxminiy vaqt')}: {durationLabel} · {t('Masofa')}: {(visibleRoute.distance / 1000).toLocaleString(numberLocale, { maximumFractionDigits: 1 })} km</p>}
                  </div>
                )}

                <div className="mt-3 space-y-2">
                  {selectedCenter.courses.map((entry) => (
                    <div key={entry.id} className="rounded-2xl border border-slate-200 bg-white p-3">
                      <div className="flex items-start gap-2">
                        <LuBookOpen className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-extrabold">{t(COURSE_TYPES[entry.type] || entry.type)}</p>
                          <p className="mt-1 text-[11px] text-slate-500"><LuGraduationCap className="mr-1 inline h-3.5 w-3.5" />{entry.teacherName}</p>
                          <p className="mt-1 text-[11px] font-bold text-slate-700">{t('O‘qituvchi darajasi')}: {entry.qualification}</p>
                        </div>
                      </div>
                      <div className="mt-2 space-y-1.5">
                        <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">{t('O‘qituvchi guruhlari va jadvali')}</p>
                        {(entry.groups || []).map((group) => (
                          <div key={group.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-2.5 py-2">
                            <div className="min-w-0">
                              <p className="truncate text-[11px] font-extrabold text-slate-800">{group.name}</p>
                              <p className="text-[10px] text-slate-500">{daysLabel(group.days)} · {group.time}{group.room ? ` · ${group.room}` : ''}</p>
                            </div>
                            <button type="button" onClick={() => openInquiry(entry, group)} className="btn-primary px-2.5 py-1.5 text-[10px]"><LuSend className="h-3 w-3" />{t('Sinov darsiga yozilish')}</button>
                          </div>
                        ))}
                        {!(entry.groups || []).length && <p className="rounded-xl border border-dashed border-slate-200 px-2.5 py-2 text-[10px] text-slate-400">{t('Bu o‘qituvchiga hali faol guruh biriktirilmagan.')}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <div className="absolute right-3 top-3 z-[1200] flex items-center gap-2 rounded-2xl border border-white/80 bg-white/95 p-1.5 shadow-lg backdrop-blur">
        <LanguageSelector />
      </div>

      <Modal open={Boolean(course) && Boolean(selectedGroup)} onClose={closeForm} title={t('Sinov darsini bron qilish')} description={course ? `${selectedCenter?.name} · ${t(COURSE_TYPES[course.type] || course.type)} · ${course.teacherName}` : ''} size="md"
        footer={<><button type="button" className="btn-light" onClick={closeForm}><LuX className="h-4 w-4" />{t('Bekor qilish')}</button><button type="submit" form="learning-center-inquiry" disabled={saving || !selectedGroup} className="btn-primary">{saving ? <Spinner className="h-4 w-4" /> : <LuSend className="h-4 w-4" />}{t('Sinov darsini so‘rash')}</button></>}>
        <form id="learning-center-inquiry" onSubmit={submitInquiry} className="space-y-4">
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-3">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-blue-500">{t('Sinov darsi uchun guruh')}</p>
            <p className="mt-1 text-sm font-extrabold text-blue-900">{selectedGroup?.name}</p>
            <p className="mt-1 text-xs font-semibold text-blue-700">{daysLabel(selectedGroup?.days || [])} · {selectedGroup?.time}{selectedGroup?.room ? ` · ${selectedGroup.room}` : ''}</p>
            <p className="mt-2 text-[10px] leading-4 text-blue-600">{t('Sanani guruhning dars kunlaridan tanlang. Markaz so‘rovni tasdiqlaydi.')}</p>
          </div>
          <div>
            <label className="label">{t('Ism familiya *')}</label>
            <input className="input" autoComplete="name" minLength={3} maxLength={100} value={form.fullName} onChange={setField('fullName')} required />
          </div>
          <div>
            <label className="label">{t('Aloqa uchun telefon raqam *')}</label>
            <input className="input" type="tel" autoComplete="tel" placeholder="+998 90 123 45 67" value={form.phone} onChange={setField('phone')} required />
          </div>
          <div>
            <label className="label">{t('Sinov darsi sanasi *')}</label>
            <input className="input" type="date" min={todayInput()} value={form.trialDate} onChange={setField('trialDate')} required />
          </div>
          <p className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-700">{t('So‘rovingiz tanlangan o‘quv markaziga yuboriladi. Markaz siz bilan telefon orqali bog‘lanadi.')}</p>
        </form>
      </Modal>
    </main>
  )
}
