import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { dateUz, todayInput } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Field, Modal, Spinner, ButtonSelect } from '../components/ui.jsx'
import { LuCalendarDays, LuClock3, LuMapPin, LuPencil, LuRefreshCcw, LuTriangleAlert, LuUsers, LuUserCheck } from 'react-icons/lu'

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
const MIN_DAY_WIDTH = 146
const EVENT_LANE_WIDTH = 146

function parseScheduleTime(value) {
  const times = [...String(value || '').matchAll(/(?:^|[^\d])([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g)]
  if (!times.length) return null
  const start = Number(times[0][1]) * 60 + Number(times[0][2])
  const end = times[1]
    ? Number(times[1][1]) * 60 + Number(times[1][2])
    : start + 90
  return end > start ? { start, end } : null
}

function isVisibleTime(time) {
  return time && time.start >= START_HOUR * 60 && time.start < END_HOUR * 60 && time.end <= END_HOUR * 60
}

function formatTime(minutes) {
  const hour = Math.floor(minutes / 60)
  const minute = minutes % 60
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

function shiftedDays(days, shift) {
  if (!days.length || !shift) return days
  return DAYS
    .map(({ code }, index) => ({ code, index }))
    .filter(({ code }) => days.includes(code))
    .map(({ index }) => DAYS[(index + shift + DAYS.length) % DAYS.length].code)
    .sort((a, b) => DAYS.findIndex((day) => day.code === a) - DAYS.findIndex((day) => day.code === b))
}

function groupHue(group) {
  const key = String(group.id || group.name || '')
  let hash = 0
  for (const character of key) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return hash % 360
}

function hslHex(hue, saturation, lightness) {
  const normalizedHue = ((hue % 360) + 360) % 360
  const s = saturation / 100
  const l = lightness / 100
  const chroma = (1 - Math.abs(2 * l - 1)) * s
  const x = chroma * (1 - Math.abs((normalizedHue / 60) % 2 - 1))
  const segment = Math.floor(normalizedHue / 60)
  const rgb = segment === 0 ? [chroma, x, 0]
    : segment === 1 ? [x, chroma, 0]
      : segment === 2 ? [0, chroma, x]
        : segment === 3 ? [0, x, chroma]
          : segment === 4 ? [x, 0, chroma]
            : [chroma, 0, x]
  const match = l - chroma / 2
  return `#${rgb.map((value) => Math.round((value + match) * 255).toString(16).padStart(2, '0')).join('')}`
}

function groupColor(hue) {
  return {
    bg: hslHex(hue, 48, 84),
    border: hslHex(hue, 62, 48),
    text: '#17212b',
    accent: hslHex(hue, 64, 42),
    hover: hslHex(hue, 50, 78)
  }
}

function arrangeByDay(groups) {
  return Object.fromEntries(DAYS.map(({ code }) => {
    const events = groups
      .filter((group) => (group.days || []).includes(code))
      .map((group) => ({ group, time: parseScheduleTime(group.time) }))
      .filter((event) => isVisibleTime(event.time))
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
  const { t } = useLanguage()
  const boardRef = useRef(null)
  const interactionRef = useRef(null)
  const ignoreClickUntilRef = useRef(0)
  const [groups, setGroups] = useState([])
  const [teachers, setTeachers] = useState([])
  const [selectedRoom, setSelectedRoom] = useState('')
  const [selectedTeacher, setSelectedTeacher] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dragPreview, setDragPreview] = useState(null)
  const [savingGroupId, setSavingGroupId] = useState('')
  const [interactionActive, setInteractionActive] = useState(false)
  const [editingGroup, setEditingGroup] = useState(null)
  const [scheduleForm, setScheduleForm] = useState({ days: [], start: '', end: '', room: '', teacherId: '' })
  const groupColors = useMemo(() => {
    const assigned = new Map()
    const assignedHues = []
    const minimumHueGap = Math.min(18, 270 / Math.max(groups.length, 1))
    for (const group of [...groups].sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
      let hue = groupHue(group)
      let attempts = 0
      while (
        attempts < 360 &&
        assignedHues.some((existingHue) => {
          const distance = Math.abs(existingHue - hue)
          return Math.min(distance, 360 - distance) < minimumHueGap
        })
      ) {
        hue = (hue + 137.508) % 360
        attempts += 1
      }
      assignedHues.push(hue)
      assigned.set(group.id, groupColor(hue))
    }
    return assigned
  }, [groups])

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/company/groups')
      setGroups(data.groups.filter((group) => group.status !== 'yakunlangan'))
      setTeachers(data.teachers || [])
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const saveSchedule = async (group) => {
    setSavingGroupId(group.id)
    try {
      const data = await api(`/company/groups/${group.id}`, {
        method: 'PATCH',
        body: {
          name: group.name,
          course: group.course,
          teacherId: group.teacherId || '',
          days: group.days,
          time: group.time,
          room: group.room || '',
          monthlyFee: Number(group.monthlyFee || 0),
          telegramGroupLink: group.telegramGroupLink || '',
          branchId: group.branchId || '',
          capacity: Number(group.capacity || 20),
          startDate: group.startDate || '',
          endDate: group.endDate || '',
          status: group.status || 'faol'
        }
      })
      setGroups((current) => current.map((item) => item.id === group.id ? data.group : item))
      toast.success(data.message)
      if (data.telegramWarning) toast.warning(data.telegramWarning)
      setEditingGroup(null)
      return true
    } catch (err) {
      handleError(err, false)
      return false
    } finally {
      setSavingGroupId('')
      setDragPreview(null)
    }
  }

  const getDraft = (event, interaction) => {
    const rect = boardRef.current?.getBoundingClientRect()
    if (!rect) return interaction.group
    let remainingX = event.clientX - rect.left - 56
    let targetDay = 0
    while (targetDay < DAYS.length - 1 && remainingX >= interaction.dayWidths[targetDay]) {
      remainingX -= interaction.dayWidths[targetDay]
      targetDay += 1
    }
    const quarterHours = Math.round(((event.clientY - interaction.startY) / HOUR_HEIGHT) * 4)
    const delta = quarterHours * 15
    const duration = interaction.time.end - interaction.time.start
    const start = interaction.mode === 'resize'
      ? interaction.time.start
      : Math.max(START_HOUR * 60, Math.min(END_HOUR * 60 - duration, interaction.time.start + delta))
    const end = interaction.mode === 'resize'
      ? Math.max(start + 15, Math.min(END_HOUR * 60, interaction.time.end + delta))
      : start + duration
    const dayShift = interaction.mode === 'move' ? targetDay - interaction.dayIndex : 0
    return {
      ...interaction.group,
      days: shiftedDays(interaction.days, dayShift),
      time: `${formatTime(start)} - ${formatTime(end)}`
    }
  }

  const startInteraction = (event, group, dayIndex, mode) => {
    if (event.button !== 0 || savingGroupId || !isVisibleTime(parseScheduleTime(group.time))) return
    interactionRef.current = {
      group,
      dayIndex,
      dayWidths: Array.from(boardRef.current?.children || [])
        .slice(1)
        .map((column) => column.getBoundingClientRect().width),
      days: [...(group.days || [])],
      time: parseScheduleTime(group.time),
      mode,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      didMove: false
    }
    setInteractionActive(true)
  }

  const moveInteraction = (event) => {
    const interaction = interactionRef.current
    if (!interaction || interaction.pointerId !== event.pointerId) return
    if (Math.hypot(event.clientX - interaction.startX, event.clientY - interaction.startY) < 4) return
    interaction.didMove = true
    const draft = getDraft(event, interaction)
    interaction.draft = draft
    setDragPreview(draft)
  }

  const finishInteraction = (event) => {
    const interaction = interactionRef.current
    if (!interaction || interaction.pointerId !== event.pointerId) return
    const didMove = interaction.didMove || Math.hypot(event.clientX - interaction.startX, event.clientY - interaction.startY) >= 4
    const draft = didMove ? getDraft(event, interaction) : null
    interactionRef.current = null
    setInteractionActive(false)
    if (!draft) {
      setDragPreview(null)
      return
    }
    const oldTime = parseScheduleTime(interaction.group.time)
    const newTime = parseScheduleTime(draft.time)
    const daysChanged = interaction.days.join(',') !== draft.days.join(',')
    if (!oldTime || !newTime || (!daysChanged && oldTime.start === newTime.start && oldTime.end === newTime.end)) {
      setDragPreview(null)
      return
    }
    ignoreClickUntilRef.current = Date.now() + 500
    setDragPreview(draft)
    void saveSchedule(draft)
  }

  const cancelInteraction = (event) => {
    if (interactionRef.current?.pointerId !== event.pointerId) return
    interactionRef.current = null
    setInteractionActive(false)
    setDragPreview(null)
  }

  useEffect(() => {
    if (!interactionActive) return undefined
    const onMove = (event) => moveInteraction(event)
    const onUp = (event) => finishInteraction(event)
    const onCancel = (event) => cancelInteraction(event)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
    }
  }, [interactionActive])

  const rooms = useMemo(() => {
    const counts = new Map()
    groups.forEach((group) => {
      const room = group.room?.trim() || t('Xona belgilanmagan')
      counts.set(room, (counts.get(room) || 0) + 1)
    })
    return [...counts].sort(([a], [b]) => a.localeCompare(b))
  }, [groups, t])

  const positionedGroups = useMemo(() => dragPreview
    ? groups.map((group) => group.id === dragPreview.id ? dragPreview : group)
    : groups, [groups, dragPreview])
  const visibleGroups = useMemo(() => positionedGroups.filter((group) => {
    const roomMatches = !selectedRoom || (group.room?.trim() || t('Xona belgilanmagan')) === selectedRoom
    const teacherMatches = !selectedTeacher || (selectedTeacher === '__none__' ? !group.teacherId : group.teacherId === selectedTeacher)
    return roomMatches && teacherMatches
  }), [positionedGroups, selectedRoom, selectedTeacher, t])
  const eventsByDay = useMemo(() => arrangeByDay(visibleGroups), [visibleGroups])
  const scheduleGridColumns = `56px ${DAYS.map(({ code }) => `minmax(${eventsByDay[code].laneCount * EVENT_LANE_WIDTH}px, ${eventsByDay[code].laneCount}fr)`).join(' ')}`
  const unscheduled = visibleGroups.filter((group) => !isVisibleTime(parseScheduleTime(group.time)) || !(group.days || []).some((day) => DAYS.some(({ code }) => code === day)))
  const todayCode = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][new Date().getDay()]
  const timetableTeachers = selectedTeacher
    ? (selectedTeacher === '__none__' ? [{ id: '__none__', fullName: t('O‘qituvchi belgilanmagan') }] : teachers.filter((teacher) => teacher.id === selectedTeacher))
    : [...teachers, ...(visibleGroups.some((group) => !group.teacherId) ? [{ id: '__none__', fullName: t('O‘qituvchi belgilanmagan') }] : [])]

  const openScheduleEditor = (group) => {
    const time = parseScheduleTime(group.time)
    setEditingGroup(group)
    setScheduleForm({
      days: [...(group.days || [])],
      start: time ? formatTime(time.start) : '',
      end: time ? formatTime(time.end) : '',
      room: group.room || '',
      teacherId: group.teacherId || ''
    })
  }

  const submitScheduleEdit = async (event) => {
    event.preventDefault()
    if (!editingGroup) return
    if (!scheduleForm.days.length) return toast.error(t('Kamida bitta hafta kunini tanlang.'))
    const time = parseScheduleTime(`${scheduleForm.start} - ${scheduleForm.end}`)
    if (!time || time.start >= time.end) return toast.error(t('Boshlanish vaqti tugash vaqtidan oldin bo‘lishi kerak.'))
    await saveSchedule({
      ...editingGroup,
      days: scheduleForm.days,
      time: `${scheduleForm.start} - ${scheduleForm.end}`,
      room: scheduleForm.room.trim(),
      teacherId: scheduleForm.teacherId
    })
  }

  const toggleScheduleDay = (dayCode) => {
    setScheduleForm((current) => ({
      ...current,
      days: current.days.includes(dayCode)
        ? current.days.filter((day) => day !== dayCode)
        : [...current.days, dayCode].sort((a, b) => DAYS.findIndex((day) => day.code === a) - DAYS.findIndex((day) => day.code === b))
    }))
  }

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
            <section className="card schedule-room-card h-fit overflow-hidden">
              <h2 className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-700">{t('O‘qituvchilar')}</h2>
              <div className="space-y-1 p-2">
                <button
                  type="button"
                  aria-pressed={!selectedTeacher}
                  onClick={() => setSelectedTeacher('')}
                  className={`schedule-room-button flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-xs font-semibold transition ${!selectedTeacher ? 'is-active bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                  <span className="flex min-w-0 items-center gap-2"><LuUsers className="h-4 w-4 shrink-0" />{t('Barcha o‘qituvchilar')}</span>
                  <span>{groups.length}</span>
                </button>
                {teachers.map((teacher) => (
                  <button
                    key={teacher.id}
                    type="button"
                    aria-pressed={selectedTeacher === teacher.id}
                    onClick={() => setSelectedTeacher(selectedTeacher === teacher.id ? '' : teacher.id)}
                    className={`schedule-room-button flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-xs font-semibold transition ${selectedTeacher === teacher.id ? 'is-active bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50'}`}
                  >
                    <span className="flex min-w-0 items-center gap-2"><LuUserCheck className="h-4 w-4 shrink-0 text-emerald-600" /><span className="truncate">{teacher.fullName}</span></span>
                    <span>{groups.filter((group) => group.teacherId === teacher.id).length}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="card schedule-board-card timetable-board min-w-0 overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">{t('Jadval')}</h2>
                  <p className="mt-0.5 text-[10px] font-medium text-slate-500">{dateUz(todayInput())}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[10px] font-bold text-slate-600">{t('Hafta')}</span>
                  <span className="text-[10px] font-medium text-slate-500">{visibleGroups.length} {t('guruh')}</span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[1180px]">
                  <div className="grid border-b border-slate-200 bg-slate-50/90" style={{ gridTemplateColumns: '220px repeat(8, minmax(120px, 1fr))' }}>
                    <div className="flex items-center px-4 text-[10px] font-extrabold text-slate-500">{t('O‘qituvchi')}</div>
                    {[8, 9, 10, 11, 12, 13, 14, 15].map((hour) => (
                      <div key={hour} className="border-l border-slate-200 px-3 py-3 text-center">
                        <p className="text-[10px] font-extrabold text-slate-600">{String(hour).padStart(2, '0')}:00</p>
                        <p className="mt-0.5 text-[9px] font-semibold text-slate-400">{hour >= 12 ? 'PM' : 'AM'}</p>
                      </div>
                    ))}
                  </div>
                  {timetableTeachers.map((teacher, teacherIndex) => {
                    const teacherGroups = visibleGroups.filter((group) =>
                      teacher.id === '__none__' ? !group.teacherId : group.teacherId === teacher.id
                    )
                    return (
                      <div
                        key={teacher.id}
                        className={`grid min-h-[112px] border-b border-slate-100 ${teacherIndex % 2 ? 'bg-slate-50/35' : 'bg-white'}`}
                        style={{ gridTemplateColumns: '220px 960px' }}
                      >
                        <div className="flex items-center gap-3 border-r border-slate-200 px-4">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-xs font-extrabold text-white shadow-sm">
                            {teacher.fullName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-slate-800">{teacher.fullName}</p>
                            <p className="mt-1 text-[9px] font-semibold text-slate-400">{teacherGroups.length} {t('guruh')}</p>
                          </div>
                        </div>
                        <div
                          className="relative h-[112px]"
                          style={{
                            backgroundImage: 'repeating-linear-gradient(to right, transparent 0, transparent 119px, #edf0f2 119px, #edf0f2 120px)'
                          }}
                        >
                          {teacherGroups.map((group) => {
                            const time = parseScheduleTime(group.time)
                            if (!time) return null
                            const left = ((time.start - 8 * 60) / 60) * 120
                            const width = Math.max(112, ((time.end - time.start) / 60) * 120 - 8)
                            const colors = groupColors.get(group.id) || groupColor(groupHue(group))
                            return (
                              <button
                                key={group.id}
                                type="button"
                                title={`${group.name} · ${group.time} · ${group.room || t('Xona belgilanmagan')}`}
                                onClick={() => openScheduleEditor(group)}
                                className="timetable-group-card absolute top-[12px] z-10 flex h-[88px] flex-col overflow-hidden rounded-xl border text-left"
                                style={{
                                  '--schedule-group-bg': colors.bg,
                                  '--schedule-group-border': colors.border,
                                  '--schedule-group-text': colors.text,
                                  '--schedule-group-hover': colors.hover,
                                  left: `${Math.max(4, left + 4)}px`,
                                  width: `${width}px`
                                }}
                              >
                                <span className="block w-full truncate px-2.5 pt-2 text-[11px] font-extrabold leading-4">{group.name}</span>
                                <span className="schedule-group-time mt-1 inline-flex w-fit items-center gap-1 rounded-full px-2 py-1 text-[9px] font-extrabold"><LuClock3 className="h-3 w-3" />{group.time}</span>
                                <span className="mt-auto block truncate px-2.5 pb-2 text-[9px] font-bold opacity-75">{group.room || t('Xona belgilanmagan')}</span>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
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
                {unscheduled.map((group) => {
                  const colors = groupColors.get(group.id) || groupColor(groupHue(group))
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => openScheduleEditor(group)}
                      className="schedule-group-chip inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors"
                      style={{
                        '--schedule-group-bg': colors.bg,
                        '--schedule-group-border': colors.border,
                        '--schedule-group-text': colors.text,
                        '--schedule-group-hover': colors.hover
                      }}
                    >
                      <span>{group.name}</span>
                      <LuPencil className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )
                })}
              </div>
            </section>
          )}
        </>
      )}

      <Modal
        open={Boolean(editingGroup)}
        onClose={() => setEditingGroup(null)}
        title={editingGroup?.name || t('Jadvalni tahrirlash')}
        description={t('Guruhning kunlari, vaqti, xonasi va o‘qituvchisini shu sahifada o‘zgartiring.')}
        size="md"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setEditingGroup(null)} disabled={Boolean(savingGroupId)}>{t('Bekor qilish')}</button>
            <button type="submit" form="schedule-edit-form" className="btn-primary" disabled={Boolean(savingGroupId)}>
              {savingGroupId ? <Spinner className="h-4 w-4" /> : <LuPencil className="h-4 w-4" />}
              {t('Saqlash')}
            </button>
          </>
        }
      >
        <form id="schedule-edit-form" onSubmit={submitScheduleEdit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="O‘qituvchi">
              <ButtonSelect
                value={scheduleForm.teacherId}
                onChange={(event) => setScheduleForm((current) => ({ ...current, teacherId: event.target.value }))}
                options={[
                  { value: '', label: 'O‘qituvchi tanlanmagan' },
                  ...teachers.map((teacher) => ({ value: teacher.id, label: teacher.fullName }))
                ]}
                ariaLabel={t('O‘qituvchi')}
              />
            </Field>
            <Field label="Xona">
              <input
                className="input"
                list="schedule-room-options"
                value={scheduleForm.room}
                onChange={(event) => setScheduleForm((current) => ({ ...current, room: event.target.value }))}
                placeholder={t('Masalan: 2-xona')}
              />
              <datalist id="schedule-room-options">
                {rooms.map(([room]) => <option key={room} value={room} />)}
              </datalist>
            </Field>
          </div>
          <fieldset>
            <legend className="label">{t('Hafta kunlari')}</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {DAYS.map((day) => {
                const selected = scheduleForm.days.includes(day.code)
                return (
                  <button
                    key={day.code}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleScheduleDay(day.code)}
                    className={`min-h-10 min-w-10 rounded-xl border px-3 text-xs font-bold transition-colors ${selected ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
                  >
                    {t(day.code)}
                  </button>
                )
              })}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Boshlanish vaqti">
              <input
                className="input"
                type="time"
                step="900"
                value={scheduleForm.start}
                onChange={(event) => setScheduleForm((current) => ({ ...current, start: event.target.value }))}
                required
              />
            </Field>
            <Field label="Tugash vaqti">
              <input
                className="input"
                type="time"
                step="900"
                value={scheduleForm.end}
                onChange={(event) => setScheduleForm((current) => ({ ...current, end: event.target.value }))}
                required
              />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  )
}
