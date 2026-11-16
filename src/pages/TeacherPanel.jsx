import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import Brand from '../components/Brand.jsx'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { ATTENDANCE_STATUSES, dateUz, daysLabel, money, todayInput } from '../lib/format.js'
import { logout, setAccount } from '../store/authSlice.js'
import ProfileAvatar from '../components/ProfileAvatar.jsx'
import {
  LuArrowLeft, LuBookOpen, LuCalendarCheck, LuCheck, LuClipboardCheck, LuGraduationCap,
  LuLogOut, LuRefreshCcw, LuSave, LuUsers, LuCamera, LuTrash2, LuMenu, LuX, LuHeadphones,
  LuClock3, LuCircleHelp, LuWallet, LuCreditCard
} from 'react-icons/lu'

const TABS = [
  { id: 'students', label: 'O‘quvchilar', icon: LuUsers },
  { id: 'attendance', label: 'Davomat', icon: LuCalendarCheck },
  { id: 'homework', label: 'Vazifalar', icon: LuBookOpen },
  { id: 'grades', label: 'Baholash', icon: LuClipboardCheck },
  { id: 'plans', label: 'Ish reja', icon: LuCalendarCheck },
  { id: 'finance', label: 'Moliya', icon: LuWallet }
]

const GRADE_COLORS = [
  'border-red-300 bg-red-50 text-red-700',
  'border-orange-300 bg-orange-50 text-orange-700',
  'border-amber-300 bg-amber-50 text-amber-700',
  'border-lime-300 bg-lime-50 text-lime-700',
  'border-emerald-300 bg-emerald-50 text-emerald-700'
]
const GRADE_BUTTON_COLORS = [
  'border-red-900 bg-red-800',
  'border-orange-900 bg-orange-800',
  'border-amber-900 bg-amber-700',
  'border-lime-900 bg-lime-800',
  'border-emerald-900 bg-emerald-800'
]

const emptyGroupData = { students: [], attendance: [], homework: [], grades: [] }
const WEEKDAY_CODES = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']
const ATTENDANCE_BUTTONS = [
  { value: 'present', label: 'Keldi', Icon: LuCheck, tone: 'border-emerald-200 bg-emerald-500 text-white' },
  { value: 'absent', label: 'Kelmadi', Icon: LuX, tone: 'border-red-200 bg-red-500 text-white' },
  { value: 'late', label: 'Kechikdi', Icon: LuClock3, tone: 'border-amber-200 bg-amber-500 text-white' },
  { value: 'excused', label: 'Sababli', Icon: LuCircleHelp, tone: 'border-slate-300 bg-slate-500 text-white' }
]

function nestedRecords(days, getValue) {
  return Object.fromEntries(days.map((day) => [
    day.date,
    Object.fromEntries(day.records.map((record) => [record.studentId, getValue(record)]))
  ]))
}

function MatrixRows({ students, dates, renderCell, renderActions, editingStudentId, onToggleEditing }) {
  const [selectedDate, setSelectedDate] = useState(dates[0] || '')
  const [anchor, setAnchor] = useState(null)
  const [isMobile, setIsMobile] = useState(false)
  const columns = `190px repeat(${dates.length}, 68px) 44px`
  const activeStudent = students.find((student) => student.id === editingStudentId)
  const activeDate = isMobile ? todayInput() : dates.includes(selectedDate) ? selectedDate : dates[0] || todayInput()

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)')
    const update = () => setIsMobile(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  const togglePopover = (student, event) => {
    if (editingStudentId === student.id) {
      setAnchor(null)
      onToggleEditing(student.id)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    setAnchor({ top: rect.top, right: rect.right })
    setSelectedDate(window.matchMedia('(max-width: 767px)').matches ? todayInput() : dates[0] || todayInput())
    onToggleEditing(student.id)
  }

  return (
    <>
    <div className="overflow-x-auto rounded-xl border border-slate-100">
      <div className="divide-y divide-slate-100 md:min-w-max">
        {students.map((student) => (
          <div key={student.id} className="grid grid-cols-[minmax(0,1fr)_40px] items-center gap-1.5 px-2 py-2 first:pt-2 md:grid-cols-[var(--calendar-columns)]" style={{ '--calendar-columns': columns }}>
            <div className="sticky left-0 z-10 flex min-w-0 items-center bg-white px-2">
              <p className="truncate text-xs font-bold text-slate-800" title={student.fullName}>{student.fullName}</p>
            </div>
            {dates.map((sessionDate) => (
              <div key={`${student.id}-${sessionDate}`} className="hidden md:block">{renderCell(student, sessionDate, false)}</div>
            ))}
            <button type="button" aria-label={`${student.fullName} uchun belgilash`} title="Belgilash" aria-expanded={editingStudentId === student.id} onClick={(event) => togglePopover(student, event)}
              className={`grid h-10 w-10 place-items-center rounded-lg border transition ${editingStudentId === student.id ? 'border-electric bg-blue-50 text-electric' : 'border-slate-200 bg-white text-slate-500 hover:border-electric/40 hover:text-electric'}`}>
              <LuCheck className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
    {activeStudent && anchor && createPortal(
      <div role="dialog" aria-label={`${activeStudent.fullName} uchun belgilash`} className="fixed z-[110] max-h-[calc(100vh-24px)] w-[min(320px,calc(100vw-24px))] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-2xl"
        style={{ right: Math.max(12, window.innerWidth - anchor.right), top: Math.max(12, Math.min(anchor.top - 240, window.innerHeight - 260)) }}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="truncate text-xs font-extrabold text-slate-800">{activeStudent.fullName}</p>
          <button type="button" onClick={() => { setAnchor(null); onToggleEditing(activeStudent.id) }} className="rounded px-2 py-1 text-[10px] font-bold text-slate-400 hover:bg-slate-100">Yopish</button>
        </div>
        <p className="mb-1.5 text-[10px] font-semibold text-slate-500">Sanani tanlang</p>
        <p className="mb-1.5 text-[10px] font-bold text-electric md:hidden">Sana avtomatik: {dateUz(todayInput())}</p>
        <div className="no-scrollbar hidden max-h-20 flex-wrap gap-1 overflow-y-auto md:flex">
          {dates.map((sessionDate) => (
            <button type="button" key={sessionDate} aria-pressed={activeDate === sessionDate} onClick={() => setSelectedDate(sessionDate)}
              className={`rounded-md border px-2 py-1 text-[10px] font-bold ${activeDate === sessionDate ? 'border-electric bg-electric text-white' : 'border-slate-200 bg-white text-slate-600'}`}>
              {sessionDate.slice(8, 10)}.{sessionDate.slice(5, 7)}
            </button>
          ))}
        </div>
        {activeDate && <div className="mt-3 border-t border-slate-100 pt-3">{renderActions(activeStudent, activeDate)}</div>}
      </div>,
      document.body
    )}
    </>
  )
}

function TeacherFinance({ payroll, loading }) {
  if (loading) return <p className="rounded-xl border border-slate-100 p-6 text-center text-sm text-slate-500">Moliya hisoboti yuklanmoqda...</p>
  if (!payroll) return <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">Moliya ma’lumotlari topilmadi.</p>
  const items = [
    { label: 'Jami o‘quvchilar soni', value: payroll.studentCount, hint: `${payroll.groupCount} ta guruh`, icon: LuUsers },
    { label: 'Oylik to‘lov miqdori', value: money(payroll.monthlyTuitionDue), hint: 'Belgilangan oylik to‘lovlar jami', icon: LuWallet },
    { label: 'Shu oyda yig‘ildi', value: money(payroll.collectedAmount), hint: 'Haqiqiy qabul qilingan to‘lovlar', icon: LuCreditCard },
    {
      label: 'Shu oydagi maoshingiz',
      value: money(payroll.salaryAmount),
      hint: payroll.compensation.type === 'percentage'
        ? `${payroll.compensation.value}% × ${money(payroll.collectedAmount)} tushumdan`
        : `Belgilangan summa: ${money(payroll.compensation.value)}`,
      icon: LuWallet
    }
  ]
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-electric"><item.icon className="h-4 w-4" /></span>
          <p className="mt-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
          <p className="mt-1 text-lg font-extrabold text-slate-900">{item.value}</p>
          <p className="mt-1 text-[10px] text-slate-500">{item.hint}</p>
        </div>
      ))}
    </div>
  )
}

function scheduledDatesInMonth(date, days = []) {
  const [year, month] = date.split('-').map(Number)
  const dayCount = new Date(year, month, 0).getDate()
  const dates = Array.from({ length: dayCount }, (_, index) => {
    const day = index + 1
    const value = new Date(year, month - 1, day)
    return WEEKDAY_CODES[value.getDay()] && days.includes(WEEKDAY_CODES[value.getDay()])
      ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      : null
  }).filter(Boolean)
  return dates.length ? dates : [date]
}

function TeacherSidebar({ account, groups, groupId, tab, onHome, onFinance, onSelectGroup }) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-6 pt-5">
        <Brand light to="/oqituvchi" />
        <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/30">O‘qituvchi</p>
          <p className="mt-1 truncate text-sm font-extrabold text-white">{account?.user?.fullName}</p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="text-[10px] font-semibold text-white/40">O‘qituvchi paneli</span>
          </div>
        </div>
      </div>
      <div className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4">
        <p className="mb-2 px-3 text-[9px] font-extrabold uppercase tracking-[0.18em] text-white/20">Mening bo‘limim</p>
        <button type="button" onClick={onHome}
          className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all duration-200 ${!groupId && tab !== 'finance' ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
          <LuUsers className={`h-[17px] w-[17px] shrink-0 ${!groupId && tab !== 'finance' ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
          <span className="flex-1">O‘quvchilarim</span>
        </button>
        <button type="button" onClick={onFinance}
          className={`group mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all duration-200 ${!groupId && tab === 'finance' ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
          <LuWallet className={`h-[17px] w-[17px] shrink-0 ${!groupId && tab === 'finance' ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
          <span className="flex-1">Moliya</span>
        </button>
        <p className="mb-2 mt-6 px-3 text-[9px] font-extrabold uppercase tracking-[0.18em] text-white/20">
          Biriktirilgan guruhlar · {groups.length}
        </p>
        {groups.length === 0 ? (
          <p className="rounded-xl px-3 py-2 text-[11px] leading-5 text-white/35">Hozircha guruh biriktirilmagan.</p>
        ) : groups.map((group) => (
          <button type="button" key={group.id} onClick={() => onSelectGroup(group.id)}
            className={`group mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[12px] font-bold transition-all duration-200 ${groupId === group.id ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
            <LuGraduationCap className={`h-4 w-4 shrink-0 ${groupId === group.id ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
            <span className="min-w-0 flex-1 truncate">{group.name}</span>
            <span className={`shrink-0 text-[10px] ${groupId === group.id ? 'text-white/70' : 'text-white/30'}`}>{group.studentCount}</span>
          </button>
        ))}
      </div>
      <div className="border-t border-white/10 p-4">
        <a href="https://t.me/edumarkaz_support" target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl px-2 py-2 text-[11px] font-semibold text-white/35 transition hover:bg-white/5 hover:text-white">
          <LuHeadphones className="h-4 w-4 text-sky" /> Qo‘llab-quvvatlash
        </a>
        <p className="px-2 pt-2 text-[9px] text-white/20">EduNur · O‘qituvchi kabineti</p>
      </div>
    </div>
  )
}

export default function TeacherPanel() {
  const { account } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const photoInput = useRef(null)
  const [groups, setGroups] = useState([])
  const [groupId, setGroupId] = useState('')
  const [date, setDate] = useState(todayInput())
  const [tab, setTab] = useState('students')
  const [data, setData] = useState(emptyGroupData)
  const [plans, setPlans] = useState([])
  const [payroll, setPayroll] = useState(null)
  const [attendance, setAttendance] = useState({})
  const [homework, setHomework] = useState({})
  const [grades, setGrades] = useState({})
  const [homeworkTitles, setHomeworkTitles] = useState({})
  const [planTitle, setPlanTitle] = useState('')
  const [planDescription, setPlanDescription] = useState('')
  const [editingStudentId, setEditingStudentId] = useState('')
  const [loadingGroups, setLoadingGroups] = useState(true)
  const [loadingGroup, setLoadingGroup] = useState(false)
  const [payrollLoading, setPayrollLoading] = useState(true)
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [uploadingStudent, setUploadingStudent] = useState('')
  const [drawer, setDrawer] = useState(false)

  const loadGroups = async () => {
    setLoadingGroups(true)
    setError('')
    try {
      const result = await api('/company/teacher/groups')
      setGroups(result.groups)
      setGroupId((current) => current && result.groups.some((group) => group.id === current)
        ? current
        : '')
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoadingGroups(false)
    }
  }

  useEffect(() => {
    loadGroups()
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)')
    const useTodayOnMobile = () => {
      if (media.matches) setDate(todayInput())
    }
    useTodayOnMobile()
    media.addEventListener('change', useTodayOnMobile)
    return () => media.removeEventListener('change', useTodayOnMobile)
  }, [])

  const loadPayroll = async () => {
    setPayrollLoading(true)
    try {
      const month = date.slice(0, 7)
      const result = await api(`/company/teacher/payroll?month=${encodeURIComponent(month)}`)
      setPayroll(result.payroll)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setPayrollLoading(false)
    }
  }

  useEffect(() => {
    loadPayroll()
  }, [date.slice(0, 7)])

  const loadGroup = async () => {
    if (!groupId) {
      setData(emptyGroupData)
      setPlans([])
      setAttendance({})
      setHomework({})
      setGrades({})
      setHomeworkTitles({})
      setLoadingGroup(false)
      return
    }
    setLoadingGroup(true)
    setError('')
    try {
      const month = date.slice(0, 7)
      const [result, planResult] = await Promise.all([
        api(`/company/teacher/groups/${encodeURIComponent(groupId)}/month?month=${encodeURIComponent(month)}`),
        api(`/company/teacher/plans?groupId=${encodeURIComponent(groupId)}&month=${encodeURIComponent(month)}`)
      ])
      setData(result)
      setPlans(planResult.plans)
      setAttendance(nestedRecords(result.attendance, (record) => record.status))
      setHomework(nestedRecords(result.homework, (record) => ({ status: record.status, note: record.note || '' })))
      setHomeworkTitles(Object.fromEntries(result.homework.map((day) => [day.date, day.title || ''])))
      setGrades(nestedRecords(result.grades, (record) => ({ grade: record.grade, note: record.note || '' })))
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoadingGroup(false)
    }
  }

  useEffect(() => {
    loadGroup()
  }, [groupId, date.slice(0, 7)])

  const selectedGroup = groups.find((group) => group.id === groupId)
  const lessonDates = useMemo(
    () => scheduledDatesInMonth(date, selectedGroup?.days || []),
    [date, selectedGroup?.days]
  )
  const attendanceTotals = useMemo(() => {
    const records = data.students.map((student) => attendance[date]?.[student.id]).filter(Boolean)
    return {
      present: records.filter((status) => status === 'present').length,
      late: records.filter((status) => status === 'late').length,
      absent: records.filter((status) => status === 'absent').length,
      excused: records.filter((status) => status === 'excused').length
    }
  }, [attendance, data.students, date])

  const save = async (type, options = {}) => {
    const overrides = options.homeworkOverride || homework
    let payloads = []
    if (type === 'attendance') {
      const month = date.slice(0, 7)
      const touchedDates = Object.keys(attendance).filter((sessionDate) =>
        sessionDate.startsWith(month) && Object.keys(attendance[sessionDate] || {}).length > 0
      )
      const incompleteDate = touchedDates.find((sessionDate) =>
        data.students.some((student) => !attendance[sessionDate]?.[student.id])
      )
      if (incompleteDate) return toast.error(`${incompleteDate.slice(8, 10)}.${incompleteDate.slice(5, 7)} sanasi uchun har bir o‘quvchini belgilang.`)
      payloads = touchedDates.map((sessionDate) => ({
        date: sessionDate,
        records: data.students.map((student) => ({ studentId: student.id, status: attendance[sessionDate][student.id] }))
      }))
    } else if (type === 'homework') {
      const month = date.slice(0, 7)
      const targetDates = options.dates || [...new Set([...lessonDates, ...Object.keys(homeworkTitles), ...Object.keys(homework)])]
        .filter((sessionDate) => sessionDate.startsWith(month) && (
          Boolean(homeworkTitles[sessionDate]?.trim()) || Object.keys(homework[sessionDate] || {}).length > 0
        ))
      payloads = targetDates.map((sessionDate) => ({
        date: sessionDate,
        title: homeworkTitles[sessionDate] || '',
        records: data.students.map((student) => ({
          studentId: student.id,
          status: overrides[sessionDate]?.[student.id]?.status || 'tekshirilmagan',
          note: overrides[sessionDate]?.[student.id]?.note || ''
        }))
      }))
    } else {
      const month = date.slice(0, 7)
      const targetDates = Object.keys(grades).filter((sessionDate) => sessionDate.startsWith(month) &&
        data.students.some((student) => Number(grades[sessionDate]?.[student.id]?.grade) > 0)
      )
      payloads = targetDates.map((sessionDate) => ({
        date: sessionDate,
        records: data.students
          .filter((student) => Number(grades[sessionDate]?.[student.id]?.grade) > 0)
          .map((student) => ({
            studentId: student.id,
            grade: Number(grades[sessionDate][student.id].grade),
            note: grades[sessionDate][student.id]?.note || ''
          }))
      }))
    }

    if (!payloads.length) return toast.error('Saqlash uchun kiritilgan ma’lumot topilmadi.')
    setSaving(type)
    try {
      for (const payload of payloads) {
        await api(`/company/teacher/groups/${encodeURIComponent(groupId)}/${type}`, { method: 'POST', body: payload })
      }
      toast.success(`${payloads.length} kun uchun ma’lumot saqlandi.`)
      await loadGroup()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving('')
    }
  }

  const sendHomework = async () => {
    const homeworkTitle = homeworkTitles[date] || ''
    if (homeworkTitle.trim().length < 2) return toast.error('Uyga vazifa matnini kiriting.')
    const assigned = { ...homework[date] }
    data.students.forEach((student) => {
      const current = assigned[student.id] || {}
      assigned[student.id] = {
        ...current,
        status: ['topshirildi', 'topshirilmadi', 'kechikdi'].includes(current.status) ? current.status : 'yuborildi'
      }
    })
    const updatedHomework = { ...homework, [date]: assigned }
    setHomework(updatedHomework)
    await save('homework', { dates: [date], homeworkOverride: updatedHomework })
  }

  const addWorkPlan = async (event) => {
    event.preventDefault()
    setSaving('plans')
    try {
      const result = await api('/company/teacher/plans', {
        method: 'POST',
        body: { groupId, date, title: planTitle, description: planDescription }
      })
      toast.success(result.message)
      setPlanTitle('')
      setPlanDescription('')
      await loadGroup()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving('')
    }
  }

  const removeWorkPlan = async (planId) => {
    try {
      const result = await api(`/company/teacher/plans/${encodeURIComponent(planId)}`, { method: 'DELETE' })
      toast.success(result.message)
      setPlans((current) => current.filter((plan) => plan.id !== planId))
    } catch (err) {
      handleError(err, false)
    }
  }

  const exit = async () => {
    await dispatch(logout())
    navigate('/', { replace: true })
  }

  const uploadProfilePhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) {
      toast.error('JPG, PNG yoki WEBP rasm tanlang (3 MB gacha).')
      return
    }
    const formData = new FormData()
    formData.append('photo', file)
    setUploadingPhoto(true)
    try {
      const result = await api('/company/profile/photo', { method: 'POST', body: formData, isForm: true })
      dispatch(setAccount({ ...account, user: result.user }))
      toast.success(result.message)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setUploadingPhoto(false)
    }
  }

  const uploadStudentPhoto = async (studentId, event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) {
      toast.error('JPG, PNG yoki WEBP rasm tanlang (3 MB gacha).')
      return
    }
    const formData = new FormData()
    formData.append('photo', file)
    setUploadingStudent(studentId)
    try {
      const result = await api(`/company/teacher/students/${encodeURIComponent(studentId)}/photo`, { method: 'POST', body: formData, isForm: true })
      setData((current) => ({
        ...current,
        students: current.students.map((student) => student.id === studentId ? { ...student, profilePhoto: result.profilePhoto } : student)
      }))
      toast.success(result.message)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setUploadingStudent('')
    }
  }

  const changeAttendance = (sessionDate, studentId, status) => {
    setAttendance((current) => ({
      ...current,
      [sessionDate]: { ...current[sessionDate], [studentId]: status }
    }))
  }

  const changeHomework = (sessionDate, studentId, key, value) => {
    setHomework((current) => ({
      ...current,
      [sessionDate]: {
        ...current[sessionDate],
        [studentId]: { status: current[sessionDate]?.[studentId]?.status || 'tekshirilmagan', ...current[sessionDate]?.[studentId], [key]: value }
      }
    }))
  }

  const changeGrade = (sessionDate, studentId, grade) => {
    setGrades((current) => ({
      ...current,
      [sessionDate]: { ...current[sessionDate], [studentId]: { ...current[sessionDate]?.[studentId], grade } }
    }))
  }

  const toggleStudentEditing = (studentId) => {
    setEditingStudentId((current) => current === studentId ? '' : studentId)
  }

  return (
    <div className="page-bg min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[258px] overflow-hidden border-r border-white/10 bg-[#061022] lg:block">
        <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-electric/20 blur-3xl" />
        <div className="relative h-full">
          <TeacherSidebar
            account={account}
            groups={groups}
            groupId={groupId}
            tab={tab}
            onHome={() => { setGroupId(''); setTab('students') }}
            onFinance={() => { setGroupId(''); setTab('finance') }}
            onSelectGroup={(id) => { setGroupId(id); setTab('students') }}
          />
        </div>
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <button type="button" aria-label="Menyuni yopish" className="absolute inset-0 bg-[#020817]/70 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-[280px] bg-[#061022] shadow-2xl">
            <button type="button" onClick={() => setDrawer(false)} className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white/70"><LuX className="h-4 w-4" /></button>
            <TeacherSidebar
              account={account}
              groups={groups}
              groupId={groupId}
              tab={tab}
              onHome={() => { setGroupId(''); setTab('students'); setDrawer(false) }}
              onFinance={() => { setGroupId(''); setTab('finance'); setDrawer(false) }}
              onSelectGroup={(id) => { setGroupId(id); setTab('students'); setDrawer(false) }}
            />
          </div>
        </div>
      )}

      <div className="lg:pl-[258px]">
        <header className="sticky top-0 z-30 border-b border-white/70 bg-white/70 backdrop-blur-2xl">
          <div className="flex h-[68px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" onClick={() => setDrawer(true)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 lg:hidden" aria-label="Menyuni ochish">
                <LuMenu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-slate-900">{!groupId && tab === 'finance' ? 'Moliya' : selectedGroup?.name || 'O‘quvchilarim'}</p>
                <p className="truncate text-[10px] font-semibold text-slate-400">{account?.company?.name} · O‘qituvchi paneli</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden text-xs font-semibold text-slate-500 sm:block">{account?.user?.fullName}</span>
              <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" capture="user" className="hidden" onChange={uploadProfilePhoto} />
              <button type="button" onClick={() => photoInput.current?.click()} title="Profil rasmini o‘zgartirish" disabled={uploadingPhoto} className="relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric">
                <ProfileAvatar photo={account?.user?.profilePhoto} name={account?.user?.fullName} className="h-9 w-9" />
                <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full border border-white bg-white text-electric">{uploadingPhoto ? <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-electric/30 border-t-electric" /> : <LuCamera className="h-2.5 w-2.5" />}</span>
              </button>
              <button type="button" onClick={exit} title="Chiqish" className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-500">
                <LuLogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] p-4 pb-10 sm:p-6 lg:p-8">
          <div className="min-w-0">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-electric">O‘qituvchi paneli</p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{!groupId && tab === 'finance' ? 'Moliya' : 'O‘quvchilarim'}</h1>
            <p className="mt-1 text-sm text-slate-500">{!groupId && tab === 'finance' ? `${date.slice(0, 7)} oyi uchun barcha guruhlaringizning to‘lovlari va maoshingiz.` : 'Faqat o‘zingizga biriktirilgan guruhlar va o‘quvchilar ko‘rinadi.'}</p>
          </div>
          <button type="button" onClick={() => { loadGroups(); loadPayroll(); if (groupId) loadGroup() }} disabled={loadingGroups || payrollLoading || loadingGroup} className="btn-light">
            <LuRefreshCcw className={`h-4 w-4 ${loadingGroups ? 'animate-spin' : ''}`} />Yangilash
          </button>
        </div>

        {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        {loadingGroups ? (
          <div className="card p-6 text-sm text-slate-500">Guruhlar yuklanmoqda...</div>
        ) : groups.length === 0 && tab !== 'finance' ? (
          <div className="card p-8 text-center">
            <LuGraduationCap className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 font-bold text-slate-700">Sizga hali guruh biriktirilmagan</p>
            <p className="mt-1 text-sm text-slate-500">Markaz rahbariga murojaat qiling.</p>
          </div>
        ) : (
          <>
            {!groupId && tab === 'finance' && (
              <section className="card mt-5 p-4 sm:p-5">
                <h2 className="mb-4 text-sm font-extrabold text-slate-900">{date.slice(0, 7)} oyi moliyasi</h2>
                <TeacherFinance payroll={payroll} loading={payrollLoading} />
              </section>
            )}
            {!groupId && tab !== 'finance' && groups.length > 0 && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {groups.map((group) => (
                <button
                  type="button"
                  key={group.id}
                  onClick={() => { setGroupId(group.id); setTab('students') }}
                  className={`card p-4 text-left transition duration-200 hover:-translate-y-1 hover:shadow-lg ${groupId === group.id ? 'border-electric/50 ring-2 ring-electric/10' : ''}`}
                >
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-electric to-sky text-white"><LuGraduationCap className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold text-slate-900">{group.name}</span>
                      <span className="mt-0.5 block text-xs font-semibold text-slate-500">{group.course}</span>
                    </span>
                    <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold text-electric">{group.studentCount} o‘quvchi</span>
                  </div>
                  <span className="mt-3 block text-[11px] text-slate-400">{daysLabel(group.days)} · {group.time || 'Vaqt belgilanmagan'}</span>
                </button>
              ))}
            </div>}

            {selectedGroup && (
              <section className="card mt-5 overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div>
                    <button type="button" onClick={() => setGroupId('')} className="mb-2 inline-flex items-center gap-1 text-[10px] font-bold text-electric"><LuArrowLeft className="h-3 w-3" />Guruhlar</button>
                    <h2 className="text-lg font-extrabold text-slate-900">{selectedGroup.name}</h2>
                    <p className="mt-1 text-xs text-slate-500">{selectedGroup.course} · {selectedGroup.room || 'Xona belgilanmagan'} · {data.students.length} o‘quvchi</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="sr-only" htmlFor="teacher-date">Sana</label>
                    <input id="teacher-date" type="date" className="input hidden w-auto md:block" value={date} onChange={(event) => setDate(event.target.value)} />
                    <button type="button" onClick={loadGroup} className="btn-light px-3" aria-label="Guruh ma’lumotlarini yangilash"><LuRefreshCcw className="h-4 w-4" /></button>
                  </div>
                </div>

                <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-100 px-3 pt-2">
                  {TABS.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => { setTab(item.id); setEditingStudentId('') }}
                      className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-xs font-bold transition ${tab === item.id ? 'border-electric text-electric' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
                    >
                      <item.icon className="h-4 w-4" />{item.label}
                    </button>
                  ))}
                </div>

                {loadingGroup ? (
                  <div className="p-8 text-center text-sm text-slate-500">Guruh ma’lumotlari yuklanmoqda...</div>
                ) : data.students.length === 0 && !['plans', 'finance'].includes(tab) ? (
                  <div className="p-8 text-center text-sm text-slate-500">Guruhda faol o‘quvchilar yo‘q.</div>
                ) : (
                  <div className="p-4 sm:p-5">
                    {tab === 'students' && (
                      <div className="divide-y divide-slate-100">
                        {data.students.map((student) => (
                          <div key={student.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                            <ProfileAvatar photo={student.profilePhoto} name={student.fullName} className="h-10 w-10" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-800">{student.fullName}</p>
                              <p className="mt-0.5 text-xs text-slate-400">{student.phone || 'Telefon kiritilmagan'}{student.parentName ? ` · Ota-ona: ${student.parentName}` : ''}</p>
                              {student.monthlyPayment && <p className="mt-1 text-[10px] font-semibold text-slate-500">
                                Oylik summa: {student.monthlyPayment.fee > 0 ? money(student.monthlyPayment.fee) : 'belgilanmagan'}
                              </p>}
                            </div>
                            <div className="ml-auto flex shrink-0 items-center gap-2">
                              {student.monthlyPayment && (
                                <span className={`inline-flex rounded-full px-2 py-1 text-[9px] font-bold ${
                                  student.monthlyPayment.status === 'paid' ? 'bg-emerald-50 text-emerald-700'
                                    : student.monthlyPayment.status === 'pending' ? 'bg-amber-50 text-amber-700'
                                      : student.monthlyPayment.status === 'overdue' ? 'bg-red-50 text-red-700'
                                        : 'bg-slate-100 text-slate-600'
                                }`}>
                                  {student.monthlyPayment.status === 'paid' ? 'To‘langan'
                                    : student.monthlyPayment.status === 'pending' ? 'Kutilmoqda'
                                      : student.monthlyPayment.status === 'overdue' ? 'Qarzdor'
                                        : 'Summa belgilanmagan'}
                                </span>
                              )}
                              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] font-bold text-slate-500 transition hover:border-electric/30 hover:text-electric">
                                <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" disabled={uploadingStudent === student.id} onChange={(event) => uploadStudentPhoto(student.id, event)} />
                                {uploadingStudent === student.id ? 'Yuklanmoqda...' : <><LuCamera className="h-3.5 w-3.5" />Rasm</>}
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {tab === 'attendance' && (
                      <div>
                        <p className="mb-3 text-xs font-semibold text-slate-500">{date.slice(0, 7)} · {lessonDates.length} ta dars kuni. Har bir o‘quvchining holati sana bo‘yicha alohida saqlanadi.</p>
                        <div className="mb-4 flex flex-wrap gap-2">
                          {ATTENDANCE_STATUSES.map((status) => (
                            <span key={status.value} className={`badge ${status.soft}`}>{status.label}: {attendanceTotals[status.value]}</span>
                          ))}
                        </div>
                        <MatrixRows students={data.students} dates={lessonDates} editingStudentId={editingStudentId} onToggleEditing={toggleStudentEditing}
                          renderActions={(student, sessionDate) => {
                            const status = attendance[sessionDate]?.[student.id]
                            return (
                              <div className="flex flex-wrap gap-2">
                                {ATTENDANCE_BUTTONS.map(({ value, label, Icon, tone }) => (
                                  <button type="button" key={value} title={`${sessionDate}: ${label}`} aria-label={`${student.fullName}, ${sessionDate}: ${label}`} aria-pressed={status === value}
                                    onClick={() => changeAttendance(sessionDate, student.id, value)}
                                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold ${status === value ? tone : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}`}>
                                    <Icon className="h-3.5 w-3.5" />{label}
                                  </button>
                                ))}
                              </div>
                            )
                          }}
                          renderCell={(student, sessionDate) => {
                          const status = attendance[sessionDate]?.[student.id]
                          const StatusIcon = ATTENDANCE_BUTTONS.find((item) => item.value === status)?.Icon
                          const tone = {
                            present: 'border-emerald-200 bg-emerald-50',
                            absent: 'border-red-200 bg-red-50',
                            late: 'border-amber-200 bg-amber-50',
                            excused: 'border-slate-200 bg-slate-100'
                          }[status] || 'border-slate-200 bg-white'
                          return (
                            <div className={`flex h-[64px] w-[64px] flex-col rounded-lg border p-1 ${tone}`}>
                              <p className="text-center text-[9px] font-bold text-slate-500">{sessionDate.slice(8, 10)}.{sessionDate.slice(5, 7)}</p>
                              <div className="grid flex-1 place-items-center">
                                {StatusIcon && <StatusIcon className={`h-5 w-5 ${status === 'present' ? 'text-emerald-600' : status === 'absent' ? 'text-red-600' : status === 'late' ? 'text-amber-600' : 'text-slate-600'}`} />}
                              </div>
                            </div>
                          )
                        }} />
                        <button type="button" onClick={() => save('attendance')} disabled={saving === 'attendance'} className="btn-primary mt-4">
                          {saving === 'attendance' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuSave className="h-4 w-4" />}Davomatni saqlash
                        </button>
                      </div>
                    )}

                    {tab === 'homework' && (
                      <div>
                        <div className="mb-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                          <label className="block">
                            <span className="label">Uyga vazifa · {dateUz(date)}</span>
                            <input className="input" placeholder="Masalan: 5-mashq, 20-bet" value={homeworkTitles[date] || ''} onChange={(event) => setHomeworkTitles((current) => ({ ...current, [date]: event.target.value }))} />
                          </label>
                          <button type="button" onClick={sendHomework} disabled={saving === 'homework'} className="btn-primary">
                            {saving === 'homework' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuBookOpen className="h-4 w-4" />}Vazifani yuborish
                          </button>
                        </div>
                        <MatrixRows students={data.students} dates={lessonDates} editingStudentId={editingStudentId} onToggleEditing={toggleStudentEditing}
                          renderActions={(student, sessionDate) => {
                            const status = homework[sessionDate]?.[student.id]?.status || 'tekshirilmagan'
                            return (
                              <div className="flex gap-2">
                                <button type="button" title={`${sessionDate}: bajarildi`} aria-label={`${student.fullName}, ${sessionDate}: bajarildi`} aria-pressed={status === 'topshirildi'}
                                  onClick={() => changeHomework(sessionDate, student.id, 'status', 'topshirildi')}
                                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold ${status === 'topshirildi' ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-200 bg-white text-slate-500'}`}>
                                  <LuCheck className="h-3.5 w-3.5" />Bajarildi
                                </button>
                                <button type="button" title={`${sessionDate}: bajarilmadi`} aria-label={`${student.fullName}, ${sessionDate}: bajarilmadi`} aria-pressed={status === 'topshirilmadi'}
                                  onClick={() => changeHomework(sessionDate, student.id, 'status', 'topshirilmadi')}
                                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-bold ${status === 'topshirilmadi' ? 'border-red-500 bg-red-500 text-white' : 'border-slate-200 bg-white text-slate-500'}`}>
                                  <LuCircleHelp className="h-3.5 w-3.5" />Bajarilmadi
                                </button>
                              </div>
                            )
                          }}
                          renderCell={(student, sessionDate) => {
                          const record = homework[sessionDate]?.[student.id]
                          const status = record?.status || 'tekshirilmagan'
                          const StatusIcon = status === 'topshirildi' ? LuCheck
                            : status === 'topshirilmadi' ? LuCircleHelp
                              : status === 'kechikdi' ? LuClock3
                                : status === 'yuborildi' ? LuBookOpen : null
                          const tone = {
                            topshirildi: 'border-emerald-200 bg-emerald-50',
                            topshirilmadi: 'border-red-200 bg-red-50',
                            kechikdi: 'border-amber-200 bg-amber-50',
                            yuborildi: 'border-blue-200 bg-blue-50'
                          }[status] || 'border-slate-200 bg-white'
                          return (
                            <div className={`flex h-[64px] w-[64px] flex-col rounded-lg border p-1 ${tone}`} title={record?.note || ''}>
                              <p className="text-center text-[9px] font-bold text-slate-500">{sessionDate.slice(8, 10)}.{sessionDate.slice(5, 7)}</p>
                              <div className="grid flex-1 place-items-center">
                                {StatusIcon && <StatusIcon className={`h-5 w-5 ${status === 'topshirildi' ? 'text-emerald-600' : status === 'topshirilmadi' ? 'text-red-600' : status === 'kechikdi' ? 'text-amber-600' : 'text-blue-600'}`} />}
                              </div>
                            </div>
                          )
                        }} />
                        <button type="button" onClick={() => save('homework')} disabled={saving === 'homework'} className="btn-primary mt-4">
                          {saving === 'homework' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuSave className="h-4 w-4" />}Holatlarni saqlash
                        </button>
                      </div>
                    )}

                    {tab === 'grades' && (
                      <div>
                        <p className="mb-4 text-xs text-slate-500">{date.slice(0, 7)} oyi · sanalar har bir o‘quvchi qatorida ko‘rsatilgan. Bo‘sh katakni bosib, 1 dan 5 gacha baho tanlang.</p>
                        <MatrixRows students={data.students} dates={lessonDates} editingStudentId={editingStudentId} onToggleEditing={toggleStudentEditing}
                          renderActions={(student, sessionDate) => {
                            const grade = Number(grades[sessionDate]?.[student.id]?.grade || 0)
                            return (
                              <div className="flex flex-wrap gap-2">
                                {[1, 2, 3, 4, 5].map((value) => (
                                  <button type="button" key={value} aria-label={`${student.fullName}, ${sessionDate}: ${value} baho`} aria-pressed={grade === value}
                                    onClick={() => changeGrade(sessionDate, student.id, value)}
                                    className={`grid h-9 w-9 place-items-center rounded-lg border text-xs font-extrabold text-white transition hover:brightness-110 ${GRADE_BUTTON_COLORS[value - 1]} ${grade === value ? 'ring-2 ring-electric ring-offset-2' : ''}`}>
                                    {value}
                                  </button>
                                ))}
                              </div>
                            )
                          }}
                          renderCell={(student, sessionDate) => {
                          const grade = Number(grades[sessionDate]?.[student.id]?.grade || 0)
                          const tone = grade ? GRADE_COLORS[grade - 1] : 'border-slate-200 bg-white text-slate-400'
                          return (
                            <div className={`flex h-[64px] w-[64px] flex-col rounded-lg border p-1 ${tone}`}>
                              <p className="text-center text-[9px] font-bold opacity-70">{sessionDate.slice(8, 10)}.{sessionDate.slice(5, 7)}</p>
                              <div className="grid flex-1 place-items-center">
                                {grade > 0 && <span className="text-lg font-extrabold">{grade}</span>}
                              </div>
                            </div>
                          )
                        }} />
                        <button type="button" onClick={() => save('grades')} disabled={saving === 'grades'} className="btn-primary mt-4">
                          {saving === 'grades' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuSave className="h-4 w-4" />}Baholarni saqlash
                        </button>
                      </div>
                    )}

                    {tab === 'plans' && (
                      <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
                        <form onSubmit={addWorkPlan} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                          <h3 className="text-sm font-extrabold text-slate-900">Yangi ish reja</h3>
                          <p className="mt-1 text-[11px] text-slate-500">{dateUz(date)} · {selectedGroup.name}</p>
                          <label className="mt-4 block">
                            <span className="label">Reja nomi</span>
                            <input className="input" value={planTitle} onChange={(event) => setPlanTitle(event.target.value)} placeholder="Masalan: Yangi mavzuni o‘tish" required />
                          </label>
                          <label className="mt-3 block">
                            <span className="label">Izoh</span>
                            <textarea className="input min-h-24 resize-y" value={planDescription} onChange={(event) => setPlanDescription(event.target.value)} placeholder="Dars bo‘yicha qisqa reja..." />
                          </label>
                          <button type="submit" disabled={saving === 'plans'} className="btn-primary mt-3 w-full">
                            {saving === 'plans' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuSave className="h-4 w-4" />}Rejani saqlash
                          </button>
                        </form>
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-900">{date.slice(0, 7)} oyi ish rejalari</h3>
                          {plans.length === 0 ? (
                            <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">Bu oy uchun ish reja qo‘shilmagan.</p>
                          ) : (
                            <div className="mt-3 space-y-2">
                              {plans.map((plan) => (
                                <div key={plan.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-white p-3">
                                  <div>
                                    <p className="text-xs font-extrabold text-slate-800">{plan.title}</p>
                                    <p className="mt-1 text-[10px] font-semibold text-electric">{dateUz(plan.date)} · {plan.groupName}</p>
                                    {plan.description && <p className="mt-2 text-xs leading-5 text-slate-500">{plan.description}</p>}
                                  </div>
                                  <button type="button" onClick={() => removeWorkPlan(plan.id)} title="Rejani o‘chirish" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"><LuTrash2 className="h-3.5 w-3.5" /></button>
                                </div>
                              ))}
                            </div>
                          )}

                        </div>
                      </div>
                    )}
                    {tab === 'finance' && (
                      <div>
                        <div className="mb-4">
                          <h3 className="text-sm font-extrabold text-slate-900">{date.slice(0, 7)} oyi moliyasi</h3>
                          <p className="mt-1 text-xs text-slate-500">Barcha biriktirilgan guruhlaringizdagi faol o‘quvchilar va ular to‘lagan summalar.</p>
                        </div>
                        <TeacherFinance payroll={payroll} loading={payrollLoading} />
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
          </>
        )}
          </div>

        <div className="mt-6 flex items-center justify-between text-xs text-slate-400">
          <span>{dateUz(date)}</span>
          <button type="button" onClick={() => navigate('/')} className="inline-flex items-center gap-1 font-bold text-slate-500 hover:text-electric"><LuArrowLeft className="h-3.5 w-3.5" />Saytga qaytish</button>
        </div>
      </main>
      </div>
    </div>
  )
}
