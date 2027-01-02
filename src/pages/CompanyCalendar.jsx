import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { DAYS, todayInput } from '../lib/format.js'
import { useLanguage } from '../lib/language.jsx'
import { buildScheduleGroupColors, scheduleGroupColor } from '../lib/schedule-colors.js'
import { ErrorState, PageHeader, PageLoader } from '../components/ui.jsx'
import { LuCalendarDays, LuChevronLeft, LuChevronRight, LuClock3, LuMapPin, LuPlus, LuUserRound } from 'react-icons/lu'

const MONTH_NAMES = {
  uz: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
}
const WEEKDAY_NAMES = {
  uz: ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'],
  ru: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
}
const WEEKDAY_SHORT_NAMES = {
  uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
}
const RUSSIAN_MONTH_GENITIVE = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

function parseDate(value) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function scheduleDay(date) {
  return DAYS[(date.getDay() + 6) % 7]
}

function dayEvents(groups, date) {
  const day = scheduleDay(date)
  const key = dateKey(date)
  return groups
    .filter((group) => (group.days || []).includes(day) && (!group.startDate || group.startDate <= key) && (!group.endDate || group.endDate >= key))
    .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')) || String(a.name || '').localeCompare(String(b.name || '')))
}

function formatSelectedDate(date, language) {
  const dayIndex = (date.getDay() + 6) % 7
  const weekday = (WEEKDAY_NAMES[language] || WEEKDAY_NAMES.uz)[dayIndex]
  const month = (MONTH_NAMES[language] || MONTH_NAMES.uz)[date.getMonth()]
  if (language === 'en') return `${weekday}, ${month} ${date.getDate()}, ${date.getFullYear()}`
  if (language === 'ru') return `${weekday}, ${date.getDate()} ${RUSSIAN_MONTH_GENITIVE[date.getMonth()]} ${date.getFullYear()}`
  return `${weekday}, ${date.getDate()}-${month.toLowerCase()} ${date.getFullYear()}`
}

export default function CompanyCalendar() {
  const { t, language } = useLanguage()
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedDate, setSelectedDate] = useState(todayInput())
  const [month, setMonth] = useState(() => {
    const date = parseDate(todayInput())
    return new Date(date.getFullYear(), date.getMonth(), 1)
  })
  const groupColors = useMemo(() => buildScheduleGroupColors(groups), [groups])

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/company/groups')
      setGroups((data.groups || []).filter((group) => group.status !== 'yakunlangan'))
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const offset = (first.getDay() + 6) % 7
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    const count = Math.ceil((offset + daysInMonth) / 7) * 7
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(month.getFullYear(), month.getMonth(), index - offset + 1)
      return { date, key: dateKey(date), inMonth: date.getMonth() === month.getMonth() }
    })
  }, [month])

  const selectedDateValue = parseDate(selectedDate)
  const selectedEvents = dayEvents(groups, selectedDateValue)
  const monthNames = MONTH_NAMES[language] || MONTH_NAMES.uz
  const weekdays = WEEKDAY_NAMES[language] || WEEKDAY_NAMES.uz
  const weekdayShortNames = WEEKDAY_SHORT_NAMES[language] || WEEKDAY_SHORT_NAMES.uz
  const monthLabel = `${monthNames[month.getMonth()]} ${month.getFullYear()}`
  const selectedLabel = formatSelectedDate(selectedDateValue, language)
  const monthEventCount = cells
    .filter(({ inMonth }) => inMonth)
    .reduce((count, { date }) => count + dayEvents(groups, date).length, 0)
  const today = todayInput()

  const shiftMonth = (amount) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1))
  }

  const goToToday = () => {
    const date = parseDate(today)
    setSelectedDate(today)
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1))
  }

  const selectDate = (key) => {
    const date = parseDate(key)
    setSelectedDate(key)
    if (date.getMonth() !== month.getMonth() || date.getFullYear() !== month.getFullYear()) {
      setMonth(new Date(date.getFullYear(), date.getMonth(), 1))
    }
  }

  if (loading) return <PageLoader label={t('Kalendar yuklanmoqda...')} />
  if (error) return <ErrorState message={error} onRetry={load} />

  return (
    <div>
      <PageHeader
        title="Kalendar"
        description="Guruh va individual darslarning haftalik jadvalini oy ko‘rinishida kuzating."
        action={
          <Link to="/panel/guruhlar" className="btn-light">
            <LuPlus className="h-4 w-4" />
            {t('Jadvalni tahrirlash')}
          </Link>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <section className="card min-w-0 p-4 sm:p-5" aria-label={t('Oylik kalendar')}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700">
                <LuCalendarDays className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">{monthLabel}</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">{monthEventCount} {t('dars shu oyda')}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={goToToday} className="btn-light min-h-9 px-3 text-xs">{t('Bugun')}</button>
              <button type="button" onClick={() => shiftMonth(-1)} aria-label={t('Oldingi oy')} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-electric">
                <LuChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => shiftMonth(1)} aria-label={t('Keyingi oy')} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-electric">
                <LuChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-7 border-b border-slate-100 pb-2">
                {weekdayShortNames.map((day, index) => (
                  <div key={day} title={weekdays[index]} className="px-2 text-center text-[11px] font-extrabold text-slate-500">{day}</div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {cells.map(({ date, key, inMonth }) => {
                  const events = dayEvents(groups, date)
                  const selected = selectedDate === key
                  const isToday = today === key
                  return (
                    <button
                      type="button"
                      key={key}
                      aria-pressed={selected}
                      aria-label={formatSelectedDate(date, language)}
                      onClick={() => selectDate(key)}
                      className={`min-h-[124px] border-b border-r border-slate-100 p-2.5 text-left align-top transition-colors focus-visible:relative focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-electric ${
                        selected ? 'bg-violet-50/70' : inMonth ? 'hover:bg-slate-50' : 'bg-slate-50/50 hover:bg-slate-100/70'
                      }`}
                    >
                      <span className={`grid h-8 w-8 place-items-center rounded-full text-sm font-bold ${
                        isToday ? 'bg-violet-700 text-white' : selected ? 'bg-violet-100 text-violet-800' : inMonth ? 'text-slate-700' : 'text-slate-400'
                      }`}>{date.getDate()}</span>
                      <span className="mt-1.5 grid gap-1">
                        {events.slice(0, 2).map((group) => {
                          const colors = groupColors.get(group.id) || scheduleGroupColor(group)
                          return (
                            <span
                              key={group.id}
                              className="calendar-event block truncate rounded-md border px-1.5 py-1 text-[10px] font-bold"
                              style={{
                                '--schedule-group-bg': colors.bg,
                                '--schedule-group-border': colors.border,
                                '--schedule-group-text': colors.text,
                                '--schedule-group-accent': colors.accent,
                                '--schedule-group-hover': colors.hover
                              }}
                              title={`${group.time || t('Vaqt belgilanmagan')} · ${group.name}`}
                            >
                              {group.time && <span className="font-extrabold">{group.time.split('-')[0].trim()} </span>}{group.name}
                            </span>
                          )
                        })}
                        {events.length > 2 && <span className="px-1 text-[10px] font-bold text-slate-500">+{events.length - 2} {t('dars')}</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        <aside className="card h-fit p-4 sm:p-5">
          <div className="border-b border-slate-100 pb-3">
            <p className="text-[10px] font-bold text-slate-400">{t('Tanlangan kun')}</p>
            <h2 className="mt-1 text-base font-extrabold text-slate-900">{selectedLabel}</h2>
            <p className="mt-1 text-xs text-slate-500">{selectedEvents.length} {t('dars rejalashtirilgan')}</p>
          </div>
          {selectedEvents.length ? (
            <div className="mt-3 space-y-2">
              {selectedEvents.map((group) => {
                const colors = groupColors.get(group.id) || scheduleGroupColor(group)
                return (
                  <div
                    key={group.id}
                    className="calendar-detail-card rounded-xl border p-3"
                    style={{
                      '--schedule-group-bg': colors.bg,
                      '--schedule-group-border': colors.border,
                      '--schedule-group-text': colors.text,
                      '--schedule-group-accent': colors.accent,
                      '--schedule-group-hover': colors.hover
                    }}
                  >
                    <h3 className="text-sm font-extrabold text-slate-800">{group.name}</h3>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-500">{group.course || t('Kurs belgilanmagan')}</p>
                    <div className="mt-3 grid gap-1.5 text-[11px] text-slate-600">
                      <p className="flex items-center gap-2"><LuClock3 className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />{group.time || t('Vaqt belgilanmagan')}</p>
                      <p className="flex items-center gap-2"><LuUserRound className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />{group.teacherName || t('O‘qituvchi biriktirilmagan')}</p>
                      {group.room && <p className="flex items-center gap-2"><LuMapPin className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />{group.room}</p>}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="py-8 text-center">
              <LuCalendarDays className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
              <p className="mt-2 text-sm font-bold text-slate-600">{t('Bu kunda dars yo‘q')}</p>
              <p className="mt-1 text-xs leading-5 text-slate-400">{t('Dars kunlarini guruh jadvalidan belgilang.')}</p>
              <Link to="/panel/guruhlar" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-electric">
                {t('Guruhlarni ochish')} <LuChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
