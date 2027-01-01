import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage, localizedPath } from '../lib/language.jsx'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { PageHeader, PageLoader, ErrorState, EmptyState } from '../components/ui.jsx'
import { LuCalendarDays, LuClock3, LuMapPin, LuPencil, LuRefreshCcw, LuTriangleAlert } from 'react-icons/lu'

const DAYS = [
  { code: 'Du', name: 'Dushanba' },
  { code: 'Se', name: 'Seshanba' },
  { code: 'Ch', name: 'Chorshanba' },
  { code: 'Pa', name: 'Payshanba' },
  { code: 'Ju', name: 'Juma' },
  { code: 'Sh', name: 'Shanba' },
  { code: 'Ya', name: 'Yakshanba' }
]
const START_HOUR = 7
const END_HOUR = 22
const HOUR_HEIGHT = 64
const BOARD_HEIGHT = (END_HOUR - START_HOUR) * HOUR_HEIGHT

function parseScheduleTime(value) {
  const times = [...String(value || '').matchAll(/(?:^|[^\d])([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g)]
  if (!times.length) return null
  const start = Number(times[0][1]) * 60 + Number(times[0][2])
  const end = times[1]
    ? Number(times[1][1]) * 60 + Number(times[1][2])
    : start + 90
  if (end <= start || start >= END_HOUR * 60 || end <= START_HOUR * 60) return null
  return {
    start: Math.max(start, START_HOUR * 60),
    end: Math.min(end, END_HOUR * 60)
  }
}

function arrangeByDay(groups) {
  return Object.fromEntries(DAYS.map(({ code }) => {
    const events = groups
      .filter((group) => (group.days || []).includes(code))
      .map((group) => ({ group, time: parseScheduleTime(group.time) }))
      .filter((event) => event.time)
      .sort((a, b) => a.time.start - b.time.start)
    const laneEnds = []
    const placed = events.map((event) => {
      let lane = laneEnds.findIndex((end) => end <= event.time.start)
      if (lane === -1) lane = laneEnds.length
      laneEnds[lane] = event.time.end
      return { ...event, lane }
    })
    return [code, { events: placed, laneCount: Math.max(1, laneEnds.length) }]
  }))
}

export default function CompanySchedule() {
  const { language, t } = useLanguage()
  const [groups, setGroups] = useState([])
  const [selectedRoom, setSelectedRoom] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/company/groups')
      setGroups(data.groups.filter((group) => group.status !== 'yakunlangan'))
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const rooms = useMemo(() => {
    const counts = new Map()
    groups.forEach((group) => {
      const room = group.room?.trim() || t('Xona belgilanmagan')
      counts.set(room, (counts.get(room) || 0) + 1)
    })
    return [...counts].sort(([a], [b]) => a.localeCompare(b))
  }, [groups, t])

  const visibleGroups = useMemo(() => groups.filter((group) => {
    if (!selectedRoom) return true
    const room = group.room?.trim() || t('Xona belgilanmagan')
    return room === selectedRoom
  }), [groups, selectedRoom, t])
  const eventsByDay = useMemo(() => arrangeByDay(visibleGroups), [visibleGroups])
  const unscheduled = visibleGroups.filter((group) => !parseScheduleTime(group.time) || !(group.days || []).some((day) => DAYS.some(({ code }) => code === day)))
  const todayCode = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][new Date().getDay()]

  const editGroupPath = (group) => localizedPath(
    `/panel/guruhlar?edit=${encodeURIComponent(group.id)}`,
    language
  )

  return (
    <div>
      <PageHeader
        title={t('Haftalik jadval')}
        action={<button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>}
      />

      {loading ? (
        <PageLoader label="Jadval yuklanmoqda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !groups.length ? (
        <EmptyState icon={LuCalendarDays} title="Guruh topilmadi" description="Jadvalni ko‘rish uchun avval guruh yarating." />
      ) : (
        <>
          <div className="grid gap-3 xl:grid-cols-[190px_minmax(0,1fr)]">
            <section className="card h-fit overflow-hidden">
              <h2 className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-700">{t('Xonalar')}</h2>
              <div className="space-y-1 p-2">
                <button
                  type="button"
                  aria-pressed={!selectedRoom}
                  onClick={() => setSelectedRoom('')}
                  className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-xs font-semibold transition-colors ${!selectedRoom ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                  <span className="flex min-w-0 items-center gap-2"><LuCalendarDays className="h-4 w-4 shrink-0" />{t('Barcha xonalar')}</span>
                  <span>{groups.length}</span>
                </button>
                {rooms.map(([room, count]) => (
                  <button
                    key={room}
                    type="button"
                    aria-pressed={selectedRoom === room}
                    onClick={() => setSelectedRoom(selectedRoom === room ? '' : room)}
                    className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-xs font-semibold transition-colors ${selectedRoom === room ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50'}`}
                  >
                    <span className="flex min-w-0 items-center gap-2"><LuMapPin className="h-4 w-4 shrink-0 text-emerald-600" /><span className="truncate">{room}</span></span>
                    <span>{count}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="card min-w-0 overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h2 className="text-xs font-bold text-slate-700">{selectedRoom || t('Hafta jadvali')}</h2>
                <span className="text-[10px] font-medium text-slate-500">{visibleGroups.length} {t('guruh')}</span>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[1040px]">
                  <div className="grid border-b border-slate-200 bg-slate-50/80" style={{ gridTemplateColumns: '56px repeat(7, minmax(140px, 1fr))' }}>
                    <div className="flex items-center justify-center text-[10px] font-semibold text-slate-400">{t('Vaqt')}</div>
                    {DAYS.map((day) => (
                      <div key={day.code} className={`border-l border-slate-200 px-3 py-2 ${day.code === todayCode ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600'}`}>
                        <p className="text-xs font-bold">{t(day.name)}</p>
                        <p className="mt-0.5 text-[10px]">{t(day.code)}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid" style={{ gridTemplateColumns: '56px repeat(7, minmax(140px, 1fr))' }}>
                    <div className="relative border-r border-slate-200 bg-white" style={{ height: BOARD_HEIGHT }}>
                      {Array.from({ length: END_HOUR - START_HOUR }, (_, index) => (
                        <span key={index} className="absolute right-2 -translate-y-1/2 text-[9px] font-medium text-slate-400" style={{ top: index * HOUR_HEIGHT + (index === 0 ? 8 : 0) }}>
                          {String(START_HOUR + index).padStart(2, '0')}:00
                        </span>
                      ))}
                    </div>
                    {DAYS.map((day) => {
                      const { events, laneCount } = eventsByDay[day.code]
                      return (
                        <div
                          key={day.code}
                          className={`relative border-r border-slate-200 ${day.code === todayCode ? 'bg-emerald-50/20' : 'bg-white'}`}
                          style={{
                            height: BOARD_HEIGHT,
                            backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0, transparent 63px, #edf0f2 63px, #edf0f2 64px)'
                          }}
                        >
                          {events.map(({ group, time, lane }) => {
                            const top = ((time.start - START_HOUR * 60) / 60) * HOUR_HEIGHT
                            const height = Math.max(56, ((time.end - time.start) / 60) * HOUR_HEIGHT - 4)
                            return (
                              <Link
                                key={`${group.id}-${day.code}`}
                                to={editGroupPath(group)}
                                title={`${group.name} · ${group.time} · ${t('Tahrirlash')}`}
                                aria-label={`${group.name}, ${t(day.name)}, ${group.time}. ${t('Jadvalni tahrirlash')}`}
                                className="absolute z-10 overflow-hidden rounded-xl border border-emerald-100 bg-emerald-50 px-2 py-1.5 text-left text-emerald-950 transition-colors hover:border-emerald-300 hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                                style={{
                                  top: `${top + 2}px`,
                                  left: `calc(${(lane / laneCount) * 100}% + 3px)`,
                                  width: `calc(${100 / laneCount}% - 6px)`,
                                  height: `${height}px`
                                }}
                              >
                                <span className="flex items-center justify-between gap-1">
                                  <span className="truncate text-[10px] font-bold">{group.name}</span>
                                  <LuPencil className="h-3 w-3 shrink-0" aria-hidden="true" />
                                </span>
                                <span className="mt-1 flex items-center gap-1 text-[9px] font-medium text-emerald-800"><LuClock3 className="h-3 w-3 shrink-0" />{group.time}</span>
                                {height >= 76 && <span className="mt-1 block truncate text-[9px] text-slate-600">{group.course}</span>}
                              </Link>
                            )
                          })}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {unscheduled.length > 0 && (
            <section className="card mt-3 overflow-hidden">
              <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
                <LuTriangleAlert className="h-4 w-4 text-amber-600" />
                <h2 className="text-xs font-bold text-slate-700">{t('Jadvalni to‘ldirish')}</h2>
                <span className="text-[10px] text-slate-500">{unscheduled.length}</span>
              </div>
              <div className="flex flex-wrap gap-2 p-3">
                {unscheduled.map((group) => (
                  <Link key={group.id} to={editGroupPath(group)} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50">
                    <span>{group.name}</span>
                    <LuPencil className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
