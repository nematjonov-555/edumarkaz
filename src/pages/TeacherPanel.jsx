import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import Brand from '../components/Brand.jsx'
import { api, apiBlob } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { ATTENDANCE_STATUSES, dateUz, daysLabel, money, todayInput } from '../lib/format.js'
import { logout, setAccount } from '../store/authSlice.js'
import ProfileAvatar from '../components/ProfileAvatar.jsx'
import RankMedal from '../components/RankMedal.jsx'
import EduCoinIcon from '../components/EduCoinIcon.jsx'
import { AchievementIcon, achievementCoins } from '../lib/achievements.jsx'
import LiveLessonRoom from '../components/LiveLessonRoom.jsx'
import ChatPanel from '../components/ChatPanel.jsx'
import { Modal, Field, ButtonSelect, MonthSelector, DatePicker } from '../components/ui.jsx'
import CertificateGenerator from '../components/CertificateGenerator.jsx'
import { LanguageSelector, localizedPath, useLanguage } from '../lib/language.jsx'
import { isStandaloneApp } from '../lib/appEnvironment.js'
import { useSupportTelegramLink } from '../lib/useSupportTelegramLink.js'
import { teacherGroupClassStatus, teacherUpcomingClasses, TEACHER_WEEKDAY_CODES } from '../lib/teacherSchedule.js'
import {
  LuArrowLeft, LuBookOpen, LuCalendarCheck, LuCheck, LuClipboardCheck, LuGraduationCap,
  LuLogOut, LuRefreshCcw, LuSave, LuUsers, LuCamera, LuTrash2, LuMenu, LuX, LuHeadphones,
  LuClock3, LuCircleHelp, LuWallet, LuCreditCard, LuClipboardList, LuPlus,
  LuImage, LuSend, LuListChecks, LuChevronLeft, LuChevronRight, LuChevronDown, LuActivity, LuAward, LuSettings, LuVideo, LuEye, LuEyeOff, LuMessagesSquare
} from 'react-icons/lu'
import { toggleAmountsHidden, useAmountsHidden } from '../lib/amountVisibility.js'

const TABS = [
  { id: 'students', label: 'O‘quvchilar', icon: LuUsers, feature: 'students' },
  { id: 'attendance', label: 'Davomat', icon: LuCalendarCheck, feature: 'attendance' },
  { id: 'homework', label: 'Vazifalar', icon: LuBookOpen, feature: 'homework' },
  { id: 'grades', label: 'Baholash', icon: LuClipboardCheck, feature: 'grades' },
  { id: 'plans', label: 'Ish reja', icon: LuCalendarCheck, feature: 'lessonPlans' },
  { id: 'live', label: 'Jonli efir', icon: LuVideo, feature: 'liveLessons' },
  { id: 'finance', label: 'Moliya', icon: LuWallet, feature: 'payroll' },
  { id: 'certificates', label: 'Sertifikatlar', icon: LuAward, feature: 'certificates' }
]

const emptyQuestionForm = (topic = '') => ({
  topic,
  text: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  optionCount: 4
})

const emptyTestWizard = (groups) => ({
  title: '',
  type: 'raminka',
  groupIds: groups[0] ? [groups[0].id] : [],
  topics: {},
  optionCount: 4,
  durationMinutes: 20,
  delayMinutes: 2
})

const emptyPlanTopic = (date = todayInput()) => ({
  id: `plan-topic-${Date.now()}-${Math.random()}`,
  date,
  title: '',
  description: ''
})

const GRADE_COLORS = [
  'border-red-200 bg-red-50 text-red-700',
  'border-rose-200 bg-rose-50 text-rose-700',
  'border-orange-200 bg-orange-50 text-orange-700',
  'border-amber-200 bg-amber-50 text-amber-700',
  'border-yellow-200 bg-yellow-50 text-yellow-700',
  'border-lime-200 bg-lime-50 text-lime-700',
  'border-green-200 bg-green-50 text-green-700',
  'border-green-300 bg-green-100 text-green-700',
  'border-emerald-300 bg-emerald-100 text-emerald-700',
  'border-emerald-400 bg-emerald-200 text-emerald-800'
]
const GRADE_BUTTON_COLORS = [
  'border-red-200 bg-red-100 text-red-700 hover:bg-red-200',
  'border-rose-200 bg-rose-100 text-rose-700 hover:bg-rose-200',
  'border-orange-200 bg-orange-100 text-orange-700 hover:bg-orange-200',
  'border-amber-200 bg-amber-100 text-amber-700 hover:bg-amber-200',
  'border-yellow-200 bg-yellow-100 text-yellow-700 hover:bg-yellow-200',
  'border-lime-200 bg-lime-100 text-lime-700 hover:bg-lime-200',
  'border-green-200 bg-green-100 text-green-700 hover:bg-green-200',
  'border-green-300 bg-green-200 text-green-800 hover:bg-green-300',
  'border-emerald-300 bg-emerald-200 text-emerald-800 hover:bg-emerald-300',
  'border-emerald-400 bg-emerald-300 text-emerald-900 hover:bg-emerald-400'
]
const GRADE_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

const emptyGroupData = { students: [], attendance: [], homework: [], grades: [] }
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

function MatrixRows({ students, dates, currentDate, renderCell, renderActions, editingStudentId, onToggleEditing, onSelectDate }) {
  const { t } = useLanguage()
  const today = todayInput()
  const autoDate = useMemo(() => {
    if (!dates.length) return today
    if (dates[0].slice(0, 7) === today.slice(0, 7)) return today
    return dates[dates.length - 1]
  }, [dates, today])
  const [anchor, setAnchor] = useState(null)
  const [isMobile, setIsMobile] = useState(false)
  const [selectedDate, setSelectedDate] = useState(autoDate)
  const columns = `184px repeat(${dates.length}, 64px)`
  const activeStudent = students.find((student) => student.id === editingStudentId)
  const activeDate = isMobile ? currentDate : autoDate

  useEffect(() => {
    setSelectedDate(activeDate)
  }, [activeDate])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)')
    const update = () => setIsMobile(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  const openCellActions = (student, sessionDate, event) => {
    if (sessionDate > today) {
      toast.error('Kelajakdagi sanaga ma’lumot kiritib bo‘lmaydi.')
      return
    }
    if (editingStudentId === student.id && selectedDate === sessionDate) {
      setAnchor(null)
      onToggleEditing(student.id)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    setAnchor({ top: rect.top, right: rect.right })
    if (editingStudentId !== student.id) onToggleEditing(student.id)
    setSelectedDate(sessionDate)
    onSelectDate?.(sessionDate)
  }

  return (
    <>
    <div className="teacher-matrix overflow-x-auto rounded-2xl border border-slate-200">
      <div className="md:min-w-max">
        <div className="sticky top-0 z-20 hidden border-b border-slate-200 bg-slate-50 text-center md:grid" style={{ gridTemplateColumns: columns }}>
          <div className="sticky left-0 z-30 flex items-center px-3 text-left text-[10px] font-bold text-slate-500">{t('O‘quvchi')}</div>
          {dates.map((sessionDate) => {
            const weekday = TEACHER_WEEKDAY_CODES[new Date(`${sessionDate}T12:00:00`).getDay()]
            return (
              <div key={sessionDate} className={`grid min-h-11 content-center gap-0.5 border-l border-slate-100 text-[9px] ${sessionDate === today ? 'bg-emerald-50 text-emerald-700' : 'text-slate-500'}`}>
                <span className="font-semibold">{t(weekday)}</span>
                <span className="font-extrabold">{sessionDate.slice(8, 10)}</span>
              </div>
            )
          })}
        </div>
        <div className="divide-y divide-slate-100">
        {students.map((student) => {
          const mobileDate = activeDate
          return (
          <div key={student.id} className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5 py-1.5 pl-2 pr-[8px] md:grid-cols-[var(--calendar-columns)]" style={{ '--calendar-columns': columns }}>
            <div className="sticky left-0 z-10 flex min-w-0 items-center bg-white px-2">
              <p className="truncate text-xs font-bold text-slate-800" title={student.fullName}>{student.fullName}</p>
            </div>
            <button type="button" aria-label={`${student.fullName}, ${mobileDate}: ochish`} onClick={(event) => openCellActions(student, mobileDate, event)} className="rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-electric md:hidden">
              {mobileDate ? renderCell(student, mobileDate, false) : null}
            </button>
            {dates.map((sessionDate) => (
              <button key={`${student.id}-${sessionDate}`} type="button" aria-label={`${student.fullName}, ${sessionDate}: ${t('Yacheykani ochish')}`} onClick={(event) => openCellActions(student, sessionDate, event)} className="hidden rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-electric md:block">
                {renderCell(student, sessionDate, false)}
              </button>
            ))}
          </div>
        )})}
        </div>
      </div>
    </div>
    {activeStudent && anchor && createPortal(
      <div role="dialog" aria-label={`${t('Davomat belgilash')}: ${activeStudent.fullName}`} className="nur-popover teacher-action-popover fixed z-[110] max-h-[calc(100vh-24px)] w-[min(280px,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl"
        style={{ right: Math.max(12, window.innerWidth - anchor.right), top: Math.max(12, Math.min(anchor.top - 240, window.innerHeight - 260)) }}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="truncate text-xs font-extrabold text-slate-800">{activeStudent.fullName}</p>
          <button type="button" onClick={() => { setAnchor(null); onToggleEditing(activeStudent.id) }} className="rounded px-2 py-1 text-[10px] font-bold text-slate-400 hover:bg-slate-100">{t("Yopish")}</button>
        </div>
        <p className="mb-1.5 text-[10px] font-semibold text-slate-500">{t("Sana (oldingi kunlarni ham tanlash mumkin)")}</p>
        <DatePicker ariaLabel="Belgilash sanasi" max={today} value={selectedDate || ''} onChange={(value) => {
          setSelectedDate(value)
          onSelectDate?.(value)
        }} className="mb-2 py-1.5 text-xs" />
        <p className="mb-1.5 text-[10px] font-bold text-electric">{dateUz(selectedDate || activeDate)}</p>
        {selectedDate && <div className="mt-3 border-t border-slate-100 pt-3">{renderActions(activeStudent, selectedDate)}</div>}
      </div>,
      document.body
    )}
    </>
  )
}

function TelegramLinkBadge({ label, linked }) {
  const { t } = useLanguage()
  const status = linked ? t('Telegramga ulangan') : t('Telegramga ulanmagan')
  return (
    <span
      title={`${t(label)}: ${status}`}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-extrabold leading-none ${
        linked
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-red-200 bg-red-50 text-red-600'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${linked ? 'bg-emerald-500' : 'bg-red-500'}`} aria-hidden="true" />
      {t(label)}
      <span className="sr-only">: {status}</span>
    </span>
  )
}

function TeacherFinance({ payroll, loading }) {
  const { t } = useLanguage()
  if (loading) return <p className="rounded-xl border border-slate-100 p-6 text-center text-sm text-slate-500">{t("Moliya hisoboti yuklanmoqda...")}</p>
  if (!payroll) return <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">{t("Moliya ma’lumotlari topilmadi.")}</p>
  const items = [
    { label: 'Jami o‘quvchilar soni', value: payroll.studentCount, hint: `${payroll.groupCount} ${t('ta guruh')}`, icon: LuUsers },
    { label: 'Oylik to‘lov miqdori', value: money(payroll.monthlyTuitionDue), hint: 'Belgilangan oylik to‘lovlar jami', icon: LuWallet },
    { label: 'Shu oyda yig‘ildi', value: money(payroll.collectedAmount), hint: 'Haqiqiy qabul qilingan to‘lovlar', icon: LuCreditCard },
    {
      label: 'Shu oydagi maoshingiz',
      value: money(payroll.salaryAmount),
      hint: payroll.compensation.type === 'percentage'
        ? `${payroll.compensation.value}% × ${money(payroll.collectedAmount)} ${t('tushumdan')}`
        : `${t('Belgilangan summa:')} ${money(payroll.compensation.value)}`,
      icon: LuWallet
    }
  ]
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="workspace-stat-card rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="workspace-stat-icon grid h-10 w-10 place-items-center rounded-2xl bg-white text-electric"><item.icon className="h-4 w-4" aria-hidden="true" /></span>
            <p className="workspace-stat-label text-right text-[11px] font-bold">{t(item.label)}</p>
          </div>
          <div className="workspace-stat-reading mt-4 border-t pt-3">
            <p className="workspace-stat-value text-lg font-extrabold">{item.value}</p>
            <p className="workspace-stat-hint mt-1 text-[10px]">{t(item.hint)}</p>
          </div>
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
    return TEACHER_WEEKDAY_CODES[value.getDay()] && days.includes(TEACHER_WEEKDAY_CODES[value.getDay()])
      ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      : null
  }).filter(Boolean)
  return dates.length ? dates : [date]
}

function canGradeAttendance(status) {
  return status !== 'absent' && status !== 'excused'
}

function TeacherSidebar({ account, groups, groupId, tab, onDashboard, onHome, onChat, onLive, onFinance, onPlans, onTests, onCertificates, onSelectGroup }) {
  const { language, t } = useLanguage()
  const supportLink = useSupportTelegramLink()
  const modules = account?.subscription?.modules || {}
  const enabled = (key) => modules[key] ?? (key === 'educoin' ? account?.subscription?.educoin : true)
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-6 pt-5">
        <Brand light to="/oqituvchi" />
        <div className="teacher-profile-card mt-5 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/30">{t("O‘qituvchi")}</p>
          <p className="mt-1 truncate text-sm font-extrabold text-white">{account?.user?.fullName}</p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="text-[10px] font-semibold text-white/40">{t("O‘qituvchi paneli")}</span>
          </div>
        </div>
      </div>
      <div className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4">
        <p className="mb-2 px-3 text-[9px] font-extrabold uppercase tracking-[0.18em] text-white/20">{t("Mening bo‘limim")}</p>
        <button type="button" onClick={onDashboard}
          className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all duration-200 ${!groupId && tab === 'dashboard' ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
          <LuActivity className={`h-[17px] w-[17px] shrink-0 ${!groupId && tab === 'dashboard' ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
          <span className="flex-1">{t('Boshqaruv')}</span>
        </button>
        <button type="button" onClick={onHome}
          className={`group mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all duration-200 ${!groupId && tab === 'students' ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
          <LuUsers className={`h-[17px] w-[17px] shrink-0 ${!groupId && tab === 'students' ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
          <span className="flex-1">{t("O‘quvchilarim")}</span>
        </button>
        {enabled('students') && <button type="button" onClick={onChat}
          className={`group mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all duration-200 ${!groupId && tab === 'chat' ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
          <LuMessagesSquare className={`h-[17px] w-[17px] shrink-0 ${!groupId && tab === 'chat' ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
          <span className="flex-1">{t("Chat")}</span>
        </button>}
        {enabled('lessonPlans') && <button type="button" onClick={onPlans}
          className={`group mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all duration-200 ${!groupId && tab === 'plans' ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
          <LuCalendarCheck className={`h-[17px] w-[17px] shrink-0 ${!groupId && tab === 'plans' ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
          <span className="flex-1">{t("Ish reja")}</span>
        </button>}
        {enabled('studentPortal') && <button type="button" onClick={onTests}
          className={`group mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all duration-200 ${!groupId && tab === 'tests' ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
          <LuClipboardList className={`h-[17px] w-[17px] shrink-0 ${!groupId && tab === 'tests' ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
          <span className="flex-1">{t("Testlar")}</span>
        </button>}
        {enabled('liveLessons') && <button type="button" onClick={onLive}
          className={`group mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all duration-200 ${!groupId && tab === 'live' ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
          <LuVideo className={`h-[17px] w-[17px] shrink-0 ${!groupId && tab === 'live' ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
          <span className="flex-1">{t("Jonli efir")}</span>
          <span className="rounded-full bg-red-500/20 px-1.5 py-0.5 text-[8px] font-black uppercase text-red-300">live</span>
        </button>}
        {enabled('payroll') && <button type="button" onClick={onFinance}
          className={`group mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all duration-200 ${!groupId && tab === 'finance' ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
          <LuWallet className={`h-[17px] w-[17px] shrink-0 ${!groupId && tab === 'finance' ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
          <span className="flex-1">{t("Moliya")}</span>
        </button>}
        {enabled('certificates') && <button type="button" onClick={onCertificates}
          className={`group mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all duration-200 ${tab === 'certificates' ? 'bg-gradient-to-r from-electric to-[#2f86ff] text-white shadow-lg shadow-electric/25' : 'text-white/45 hover:bg-white/[0.06] hover:text-white'}`}>
          <LuAward className={`h-[17px] w-[17px] shrink-0 ${tab === 'certificates' ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} />
          <span className="flex-1">{t("Sertifikatlar")}</span>
        </button>}
        <p className="mb-2 mt-6 px-3 text-[9px] font-extrabold uppercase tracking-[0.18em] text-white/20">
          {enabled('students') ? `${t('Biriktirilgan guruhlar')} · ${groups.length}` : t('O‘quvchilar moduli tarifda yoqilmagan')}
        </p>
        {!enabled('students') ? null : groups.length === 0 ? (
          <p className="rounded-xl px-3 py-2 text-[11px] leading-5 text-white/35">{t("Hozircha guruh biriktirilmagan.")}</p>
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
        <Link to={localizedPath('/oqituvchi/sozlamalar', language)} className="mb-2 flex items-center gap-2 rounded-xl px-2 py-2 text-[11px] font-semibold text-white/45 transition hover:bg-white/5 hover:text-white">
          <LuSettings className="h-4 w-4 text-sky" />{t('Sozlamalar')}
        </Link>
        <a href={supportLink} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl px-2 py-2 text-[11px] font-semibold text-white/35 transition hover:bg-white/5 hover:text-white">
          <LuHeadphones className="h-4 w-4 text-sky" />{' '}{t("Qo‘llab-quvvatlash")}</a>
        <p className="px-2 pt-2 text-[9px] text-white/20">{t("EduNur · O‘qituvchi kabineti")}</p>
      </div>
    </div>
  )
}

function TeacherMetricGrid({ items, className = 'sm:grid-cols-2 xl:grid-cols-4' }) {
  return (
    <div className={`grid gap-3 ${className}`}>
      {items.map(({ label, value, hint, icon: Icon }) => (
        <div key={label} className="card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500">{label}</p>
              <p className="mt-2 break-words text-xl font-extrabold tracking-tight text-slate-900">{value}</p>
            </div>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-electric">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          {hint && <p className="mt-2 text-[10px] font-medium text-slate-400">{hint}</p>}
        </div>
      ))}
    </div>
  )
}

function useTeacherClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(interval)
  }, [])
  return now
}

function TeacherGroupCard({ group, now, onSelectGroup, t }) {
  const classStatus = teacherGroupClassStatus(group, now)
  const topStudents = Array.isArray(group.topStudents) ? group.topStudents : []
  const studentCount = Number(group.studentCount || 0)
  const statusLabel = classStatus === 'ongoing'
    ? t('Dars davom etmoqda')
    : classStatus === 'startingSoon'
      ? t('Dars boshlanishiga oz qoldi')
      : ''
  const statusTone = classStatus === 'ongoing'
    ? 'border-emerald-200 bg-emerald-100/80 text-emerald-800'
    : 'border-amber-200 bg-amber-100/80 text-amber-800'
  const cardTone = classStatus === 'ongoing'
    ? '!border-emerald-300 !bg-emerald-50/70 shadow-emerald-100'
    : classStatus === 'startingSoon'
      ? '!border-amber-300 !bg-amber-50/70 shadow-amber-100'
      : ''

  return (
    <button
      type="button"
      onClick={() => onSelectGroup(group.id)}
      className={`card group flex h-full min-h-[400px] min-w-[300px] flex-col p-5 text-left transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric ${cardTone}`}
    >
      <span className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-electric to-sky text-white">
          <LuGraduationCap className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-extrabold leading-5 text-slate-900">{group.name}</span>
          <span className="mt-1 block text-xs font-semibold text-slate-500">{group.course}</span>
        </span>
        <span className="shrink-0 rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold text-electric">
          {studentCount} {t("o‘quvchi")}
        </span>
      </span>

      {statusLabel && (
        <span className={`mt-4 inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-extrabold ${statusTone}`}>
          <span className={`h-2 w-2 rounded-full ${classStatus === 'ongoing' ? 'bg-emerald-600' : 'bg-amber-500'}`} aria-hidden="true" />
          {statusLabel}
        </span>
      )}

      <span className="mt-5 rounded-2xl border border-slate-100 bg-white/80 p-3.5">
        <span className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <LuCalendarCheck className="h-4 w-4 shrink-0 text-electric" aria-hidden="true" />
          {daysLabel(group.days) || t('Dars jadvali kiritilmagan.')}
        </span>
        <span className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-500">
          <LuClock3 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          {group.time || t('Vaqt belgilanmagan')}
        </span>
        {group.room && <span className="mt-2 block pl-6 text-[11px] font-medium text-slate-500">{t('Xona')}: {group.room}</span>}
      </span>

      <span className="mt-5 block">
        <span className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-slate-800">{t('Guruh o‘quvchilari')}</span>
          <span className="text-[10px] font-semibold text-slate-400">{t('Jami')}: {studentCount}</span>
        </span>
        {topStudents.length ? (
          <span className="mt-3 grid gap-2">
            {topStudents.slice(0, 3).map((student) => (
              <span key={student.id} className="flex min-w-0 items-center gap-2.5 rounded-xl bg-white/80 px-2.5 py-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-50 text-[10px] font-extrabold text-electric">
                  {student.fullName?.trim()?.slice(0, 1) || '—'}
                </span>
                <span className="min-w-0 break-words text-xs font-semibold leading-4 text-slate-700">{student.fullName}</span>
              </span>
            ))}
            {studentCount > topStudents.length && (
              <span className="pl-1 text-[10px] font-semibold text-slate-400">+{studentCount - topStudents.length} {t('yana')}</span>
            )}
          </span>
        ) : (
          <span className="mt-3 block rounded-xl bg-white/80 px-3 py-3 text-xs text-slate-400">{t('Hozircha o‘quvchi yo‘q.')}</span>
        )}
      </span>

      <span className="mt-auto flex items-end justify-between gap-3 border-t border-slate-200/70 pt-4">
        <span className="min-w-0">
          <span className="block text-[10px] font-semibold text-slate-400">{t('Hozirgi mavzu')}</span>
          <span className="mt-1 block truncate text-[11px] font-bold text-slate-700">{group.currentPlan?.title || t('Hozirgi mavzu belgilanmagan')}</span>
        </span>
        <LuChevronRight className="h-4 w-4 shrink-0 text-electric transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </button>
  )
}

function TeacherGroupCards({ groups, onSelectGroup, t }) {
  const now = useTeacherClock()
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {groups.map((group) => (
        <TeacherGroupCard key={group.id} group={group} now={now} onSelectGroup={onSelectGroup} t={t} />
      ))}
    </div>
  )
}

function TeacherSalaryCard({ payroll, payrollLoading, groupsCount, locale, onOpenFinance, t }) {
  const month = payroll?.month ? new Date(`${payroll.month}-01T12:00:00`) : null
  const monthNames = {
    'uz-UZ': ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
    'ru-RU': ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
    'en-US': ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  }
  const monthLabel = month && !Number.isNaN(month.getTime())
    ? `${monthNames[locale][month.getMonth()]} ${month.getFullYear()}`
    : t('Joriy oy uchun')
  const collected = Number(payroll?.collectedAmount || 0)
  const due = Number(payroll?.monthlyTuitionDue || 0)
  const progress = due > 0 ? Math.min(100, Math.round(collected / due * 100)) : 0
  const compensation = payroll?.compensation
  const compensationLabel = compensation?.type === 'fixed'
    ? `${t('Belgilangan oylik')} · ${money(compensation.value || 0)}`
    : `${Number(compensation?.value || 0)}% ${t('yig‘ilgan to‘lovdan')}`

  return (
    <section className="relative flex h-[400px] min-h-[400px] flex-col overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#17264a] via-[#101b37] to-[#0b142a] p-4 text-white shadow-xl shadow-blue-950/15 sm:p-5">
      <span className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-electric/25 blur-3xl" aria-hidden="true" />
      <div className="relative flex flex-1 flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold">{t('Oylik daromad')}</p>
            <p className="mt-1 text-xs font-medium text-white/55">{monthLabel}</p>
          </div>
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.08] text-sky-200">
            <LuWallet className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3">
          <p className="text-[10px] font-semibold text-white/55">{t('Shu oydagi maoshingiz')}</p>
          <p className="mt-0.5 break-words text-3xl font-black tracking-tight text-white">
            {payrollLoading ? t('Yuklanmoqda...') : money(payroll?.salaryAmount || 0)}
          </p>
          {!payrollLoading && payroll && (
            <p className="mt-1 truncate text-[10px] font-semibold text-sky-100/75" title={compensationLabel}>
              {t('Hisoblash usuli')}: {compensationLabel}
            </p>
          )}
        </div>
        {!payrollLoading && payroll && (
          <>
            <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-3">
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
                <span className="text-white/60">{t('To‘lovlar yig‘ildi')}</span>
                <span className="text-white">{progress}%</span>
              </div>
              <div
                role="progressbar"
                aria-label={t('To‘lovlar yig‘ildi')}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                className="mt-2 h-2 overflow-hidden rounded-full bg-white/15"
              >
                <span className="block h-full rounded-full bg-emerald-400 transition-[width]" style={{ width: `${progress}%` }} />
              </div>
              <div className="mt-2 flex justify-between gap-2 text-[10px] font-medium text-white/55">
                <span className="truncate">{money(collected)} {t('yig‘ildi')}</span>
                <span className="shrink-0">{t('Reja')}: {money(due)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5">
                <p className="text-[10px] font-semibold text-white/50">{t('Guruhlar')}</p>
                <p className="mt-1 text-base font-extrabold text-white">{groupsCount}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5">
                <p className="text-[10px] font-semibold text-white/50">{t('Faol o‘quvchilar')}</p>
                <p className="mt-1 text-base font-extrabold text-white">{payroll.studentCount || 0}</p>
              </div>
            </div>
          </>
        )}
        <button
          type="button"
          onClick={onOpenFinance}
          className="flex w-full items-center justify-between gap-2 rounded-xl bg-emerald-400 px-3 py-2.5 text-left text-[11px] font-extrabold text-[#071529] transition hover:bg-emerald-300"
        >
          {t('Moliya')}
          <LuChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}

function TeacherDashboard({ groups, students, todayLessons, payroll, payrollLoading, features, onSelectGroup, onSelectTab, language, t }) {
  const stats = [
    { label: t('Guruhlar'), value: groups.length, hint: t('Biriktirilgan guruhlar'), icon: LuGraduationCap },
    { label: t('Faol o‘quvchilar'), value: students, hint: t('Guruhlaringizdagi faol o‘quvchilar'), icon: LuUsers },
    { label: t('Bugungi darslar'), value: todayLessons, hint: t('Jadval bo‘yicha bugungi mashg‘ulotlar'), icon: LuCalendarCheck }
  ]
  const quickLinks = [
    { id: 'students', label: 'O‘quvchilarim', icon: LuUsers, enabled: features.students },
    { id: 'attendance', label: 'Davomat', icon: LuCalendarCheck, enabled: features.attendance },
    { id: 'plans', label: 'Ish reja', icon: LuBookOpen, enabled: features.plans },
    { id: 'tests', label: 'Testlar', icon: LuClipboardList, enabled: features.tests },
    { id: 'chat', label: 'Chat', icon: LuMessagesSquare, enabled: features.chat }
  ].filter((item) => item.enabled)
  const locale = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'

  return (
    <div className="space-y-4">
      <TeacherMetricGrid items={stats} className="sm:grid-cols-3" />
      <div className={`grid items-stretch gap-4 ${features.payroll ? '2xl:grid-cols-[400px_minmax(0,1fr)]' : ''}`}>
        {features.payroll && (
          <TeacherSalaryCard
            payroll={payroll}
            payrollLoading={payrollLoading}
            groupsCount={groups.length}
            locale={locale}
            onOpenFinance={() => onSelectTab('finance')}
            t={t}
          />
        )}
        <div className="space-y-4">
          <section className="card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{t('Guruhlaringiz')}</h2>
                <p className="mt-1 text-xs text-slate-500">{t('Bugungi darslar va guruhdagi o‘quvchilar.')}</p>
              </div>
              <LuClock3 className="mt-0.5 h-4 w-4 shrink-0 text-electric" aria-hidden="true" />
            </div>
            {groups.length ? (
              <div className="mt-4">
                <TeacherGroupCards groups={groups} onSelectGroup={onSelectGroup} t={t} />
              </div>
            ) : (
              <div className="mt-4 flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-5 text-center">
                <LuCalendarCheck className="h-6 w-6 text-slate-300" aria-hidden="true" />
                <p className="mt-2 text-xs font-bold text-slate-600">{t('Sizga hali guruh biriktirilmagan')}</p>
                <p className="mt-1 text-[11px] text-slate-400">{t('Markaz rahbariga murojaat qiling.')}</p>
              </div>
            )}
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="text-sm font-extrabold text-slate-900">{t('Tezkor havolalar')}</h2>
            <p className="mt-1 text-xs text-slate-500">{t('O‘qituvchilik ishlaringiz uchun kerakli bo‘limlar.')}</p>
            {quickLinks.length ? (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {quickLinks.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-left transition hover:border-electric/30 hover:bg-white"
                  >
                    <item.icon className="h-4 w-4 shrink-0 text-electric" aria-hidden="true" />
                    <span className="truncate text-[11px] font-bold text-slate-700">{t(item.label)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">{t('Hozircha qo‘shimcha bo‘limlar yo‘q.')}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

export default function TeacherPanel() {
  const { language, t } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const photoInput = useRef(null)
  const homeworkPreviewRef = useRef('')
  const amountsHidden = useAmountsHidden()
  const [groups, setGroups] = useState([])
  const [groupId, setGroupId] = useState('')
  const [groupTelegramLink, setGroupTelegramLink] = useState('')
  const [date, setDate] = useState(todayInput())
  const [tab, setTab] = useState('dashboard')
  const [data, setData] = useState(emptyGroupData)
  const [plans, setPlans] = useState([])
  const [planCategories, setPlanCategories] = useState([])
  const [selectedPlanCategoryId, setSelectedPlanCategoryId] = useState('')
  const [payroll, setPayroll] = useState(null)
  const [dashboardPayroll, setDashboardPayroll] = useState(null)
  const [attendance, setAttendance] = useState({})
  const [homework, setHomework] = useState({})
  const [grades, setGrades] = useState({})
  const [homeworkTitles, setHomeworkTitles] = useState({})
  const [extraDates, setExtraDates] = useState([])
  const [planTopicDrafts, setPlanTopicDrafts] = useState(() => [emptyPlanTopic()])
  const [newPlanCategoryName, setNewPlanCategoryName] = useState('')
  const [editingStudentId, setEditingStudentId] = useState('')
  const [loadingGroups, setLoadingGroups] = useState(true)
  const [loadingGroup, setLoadingGroup] = useState(false)
  const [payrollLoading, setPayrollLoading] = useState(true)
  const [dashboardPayrollLoading, setDashboardPayrollLoading] = useState(true)
  const [saving, setSaving] = useState('')
  const [savingGroupLink, setSavingGroupLink] = useState(false)
  const [error, setError] = useState('')
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [uploadingStudent, setUploadingStudent] = useState('')
  const [drawer, setDrawer] = useState(false)
  const [planMenuFor, setPlanMenuFor] = useState('')
  const [planCategoryMenuOpen, setPlanCategoryMenuOpen] = useState(false)
  const [homeworkImage, setHomeworkImage] = useState('')
  const [homeworkImagePreview, setHomeworkImagePreview] = useState('')
  const [homeworkRemoveImage, setHomeworkRemoveImage] = useState(false)
  const [testData, setTestData] = useState(null)
  const [testsLoading, setTestsLoading] = useState(false)
  const [monitorAssignmentId, setMonitorAssignmentId] = useState('')
  const [monitorData, setMonitorData] = useState(null)
  const [monitorLoading, setMonitorLoading] = useState(false)
  const [selectedTestAttempt, setSelectedTestAttempt] = useState(null)
  const [questionModalOpen, setQuestionModalOpen] = useState(false)
  const [draftQuestions, setDraftQuestions] = useState([emptyQuestionForm()])
  const [draftIndex, setDraftIndex] = useState(0)
  const [bulkQuestions, setBulkQuestions] = useState('')
  const [wizardOpen, setWizardOpen] = useState(false)
  const [wizard, setWizard] = useState(emptyTestWizard([]))
  const [newCategoryName, setNewCategoryName] = useState('')
  const [confirmDeleteQuestion, setConfirmDeleteQuestion] = useState('')
  const [activeTopic, setActiveTopic] = useState('all')
  const [confirmDeleteTopic, setConfirmDeleteTopic] = useState('')
  const [confirmDeleteCategory, setConfirmDeleteCategory] = useState('')
  const [confirmDeletePlanCategory, setConfirmDeletePlanCategory] = useState(null)
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([])
  const [confirmDeleteSelected, setConfirmDeleteSelected] = useState(false)
  const [studentProfile, setStudentProfile] = useState(null)
  const [studentProfileLoading, setStudentProfileLoading] = useState(false)
  const enabledFeatures = account?.subscription?.modules || {}
  const featureEnabled = (key) => enabledFeatures[key] ?? (key === 'educoin' ? account?.subscription?.educoin : true)
  const visibleTabs = TABS.filter((item) => featureEnabled(item.feature))
  const testsEnabled = featureEnabled('studentPortal')
  const teacherFeatures = {
    students: featureEnabled('students'),
    attendance: featureEnabled('attendance'),
    plans: featureEnabled('lessonPlans'),
    tests: testsEnabled,
    chat: featureEnabled('students'),
    payroll: featureEnabled('payroll')
  }
  const teacherSchedule = teacherUpcomingClasses(groups)
  const teacherStudentCount = groups.reduce((total, group) => total + Number(group.studentCount || 0), 0)
  const teacherTodayLessons = teacherSchedule.filter((item) => item.offset === 0).length
  const mobileTabs = [
    { id: 'dashboard', label: 'Boshqaruv', icon: LuActivity, enabled: true },
    { id: 'students', label: 'O‘quvchilar', icon: LuUsers, enabled: featureEnabled('students') },
    { id: 'chat', label: 'Chat', icon: LuMessagesSquare, enabled: featureEnabled('students') },
    { id: 'plans', label: 'Ish reja', icon: LuCalendarCheck, enabled: featureEnabled('lessonPlans') },
    { id: 'tests', label: 'Testlar', icon: LuClipboardList, enabled: testsEnabled },
    { id: 'live', label: 'Jonli', icon: LuVideo, enabled: featureEnabled('liveLessons') },
    { id: 'finance', label: 'Moliya', icon: LuWallet, enabled: featureEnabled('payroll') }
  ].filter((item) => item.enabled)
  const selectMobileTab = (id) => {
    setGroupId('')
    setTab(id)
    setDrawer(false)
  }

  const questionForm = draftQuestions[draftIndex] || emptyQuestionForm()
  const updateQuestionForm = (patch) => setDraftQuestions((current) => {
    const list = current.length ? current : [emptyQuestionForm()]
    const next = typeof patch === 'function' ? patch(list[draftIndex] || emptyQuestionForm()) : patch
    return list.map((question, index) => index === draftIndex ? { ...question, ...next } : question)
  })
  const testTopics = testData?.topics || []
  const lockedTopic = activeTopic !== 'all' ? activeTopic : ''
  const activeTopicLabel = testTopics.find((topic) => topic.id === activeTopic)?.label || activeTopic
  const firstTopicId = testTopics[0]?.id || ''
  const visibleQuestions = (testData?.manualQuestions || []).filter((question) => activeTopic === 'all' || question.topic === activeTopic)

  const profile = studentProfile?.details
  const profileAttendance = profile?.attendance || []
  const profileAttendanceRate = profileAttendance.length
    ? Math.round((profileAttendance.filter((entry) => ['present', 'late'].includes(entry.status)).length / profileAttendance.length) * 100)
    : 0
  const profileGrades = profile?.grades || []
  const profileAverage = profileGrades.length
    ? (profileGrades.reduce((sum, entry) => sum + Number(entry.grade || 0), 0) / profileGrades.length).toFixed(1)
    : '—'
  const profileAchievements = profile?.achievements || []
  const profileUnlocked = profileAchievements.filter((entry) => entry.unlocked).length
  const profileCoinBalance = profile?.educoin?.balance || 0
  const profileAttendanceSummary = ATTENDANCE_BUTTONS.reduce((acc, item) => {
    acc[item.value] = profileAttendance.filter((entry) => entry.status === item.value).length
    return acc
  }, {})

  useEffect(() => { setSelectedQuestionIds([]) }, [activeTopic])

  const loadTests = async () => {
    setTestsLoading(true)
    try {
      const result = await api('/company/teacher/tests')
      setTestData(result)
      const topics = result.topics || []
      setWizard((current) => {
        const nextTopics = {}
        topics.forEach((topic, index) => {
          nextTopics[topic.id] = current.topics[topic.id] ?? (index === 0 && !Object.keys(current.topics).length ? 10 : 0)
        })
        return { ...current, topics: nextTopics }
      })
      if (activeTopic !== 'all' && !topics.some((topic) => topic.id === activeTopic)) setActiveTopic('all')
    } catch (err) {
      handleError(err, false)
    } finally {
      setTestsLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'tests' && !groupId) void loadTests()
  }, [tab, groupId])

  const loadMonitoring = async (assignmentId, silent = false) => {
    if (!assignmentId) return
    if (!silent) setMonitorLoading(true)
    try {
      setMonitorData(await api(`/company/teacher/tests/${encodeURIComponent(assignmentId)}/monitoring`))
    } catch (err) {
      handleError(err, false)
    } finally {
      if (!silent) setMonitorLoading(false)
    }
  }

  useEffect(() => {
    if (tab !== 'tests' || !monitorAssignmentId) return undefined
    void loadMonitoring(monitorAssignmentId)
    const interval = window.setInterval(() => void loadMonitoring(monitorAssignmentId, true), 5000)
    return () => window.clearInterval(interval)
  }, [tab, monitorAssignmentId])

  const loadGroups = async () => {
    if (!featureEnabled('students')) {
      setGroups([])
      setGroupId('')
      setLoadingGroups(false)
      return
    }
    setLoadingGroups(true)
    setError('')
    try {
    const result = await api('/company/teacher/groups')
    setGroups(result.groups)
    setWizard((current) => (current.groupIds.length ? current : emptyTestWizard(result.groups)))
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
  }, [featureEnabled('students')])

  useEffect(() => {
    if (tab === 'dashboard' || visibleTabs.some((item) => item.id === tab) || (tab === 'tests' && testsEnabled) || (tab === 'chat' && featureEnabled('students'))) return
    setTab(visibleTabs[0]?.id || 'students')
  }, [tab, account?.subscription?.modules, testsEnabled])

  const openStudentProfile = async (student) => {
    setStudentProfileLoading(true)
    setStudentProfile({ student, details: null })
    try {
      const details = await api(`/company/teacher/students/${encodeURIComponent(student.id)}`)
      setStudentProfile({ student, details })
    } catch (err) {
      setStudentProfile(null)
      toast.error(handleError(err, false))
    } finally {
      setStudentProfileLoading(false)
    }
  }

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
      if (month === todayInput().slice(0, 7)) setDashboardPayroll(result.payroll)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setPayrollLoading(false)
      if (date.slice(0, 7) === todayInput().slice(0, 7)) setDashboardPayrollLoading(false)
    }
  }

  const loadDashboardPayroll = async () => {
    setDashboardPayrollLoading(true)
    try {
      const month = todayInput().slice(0, 7)
      const result = await api(`/company/teacher/payroll?month=${encodeURIComponent(month)}`)
      setDashboardPayroll(result.payroll)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setDashboardPayrollLoading(false)
    }
  }

  useEffect(() => {
    loadPayroll()
  }, [date.slice(0, 7)])

  useEffect(() => {
    if (tab !== 'dashboard' || date.slice(0, 7) === todayInput().slice(0, 7)) return
    loadDashboardPayroll()
  }, [tab, date.slice(0, 7)])

  const loadPlans = async () => {
    try {
      const month = date.slice(0, 7)
      const result = await api(`/company/teacher/plans?month=${encodeURIComponent(month)}`)
      setPlans(result.plans)
      const categories = result.categories || []
      setPlanCategories(categories)
      setSelectedPlanCategoryId((current) =>
        categories.some((category) => category.id === current) ? current : categories[0]?.id || ''
      )
    } catch (err) {
      setError(handleError(err, false))
    }
  }

  useEffect(() => {
    loadPlans()
  }, [date.slice(0, 7)])

  const loadGroup = async () => {
    if (!groupId) {
      setData(emptyGroupData)
      setAttendance({})
      setHomework({})
      setGrades({})
      setHomeworkTitles({})
      setHomeworkImage('')
      setHomeworkImagePreview('')
      setHomeworkRemoveImage(false)
      setLoadingGroup(false)
      return
    }
    setLoadingGroup(true)
    setError('')
    try {
      const month = date.slice(0, 7)
      const result = await api(`/company/teacher/groups/${encodeURIComponent(groupId)}/month?month=${encodeURIComponent(month)}`)
      setData(result)
      setAttendance(nestedRecords(result.attendance, (record) => record.status))
      setHomework(nestedRecords(result.homework, (record) => ({ status: record.status, note: record.note || '' })))
      setHomeworkTitles(Object.fromEntries(result.homework.map((day) => [day.date, day.title || ''])))
      setGrades(nestedRecords(result.grades, (record) => ({ grade: record.grade, note: record.note || '' })))
      const dayImage = result.homework.find((day) => day.date === date)?.imageFile
      if (homeworkPreviewRef.current) URL.revokeObjectURL(homeworkPreviewRef.current)
      homeworkPreviewRef.current = ''
      setHomeworkImagePreview('')
      setHomeworkImage('')
      setHomeworkRemoveImage(false)
      if (dayImage) {
        try {
          const blob = await apiBlob(`/company/teacher/homework-image/${encodeURIComponent(dayImage)}`)
          const url = URL.createObjectURL(blob)
          homeworkPreviewRef.current = url
          setHomeworkImagePreview(url)
        } catch {
          setHomeworkImagePreview('')
        }
      }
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
  useEffect(() => {
    setGroupTelegramLink(selectedGroup?.telegramGroupLink || '')
  }, [selectedGroup?.id, selectedGroup?.telegramGroupLink])
  const saveGroupTelegramLink = async (event) => {
    event.preventDefault()
    setSavingGroupLink(true)
    try {
      const result = await api(`/company/teacher/groups/${encodeURIComponent(groupId)}/telegram-link`, {
        method: 'PATCH',
        body: { telegramGroupLink: groupTelegramLink }
      })
      setGroups((current) => current.map((group) => group.id === groupId
        ? { ...group, telegramGroupLink: result.telegramGroupLink }
        : group))
      toast.success(result.message)
    } catch (err) {
      handleError(err, false)
    } finally {
      setSavingGroupLink(false)
    }
  }
  const lessonDates = useMemo(
    () => scheduledDatesInMonth(date, selectedGroup?.days || []),
    [date, selectedGroup?.days]
  )
  const gradeDates = useMemo(() => {
    const month = date.slice(0, 7)
    const today = todayInput()
    const values = new Set(lessonDates)
    if (today.startsWith(month)) values.add(today)
    Object.keys(grades).forEach((value) => values.add(value))
    Object.keys(attendance).forEach((value) => values.add(value))
    Object.keys(homework).forEach((value) => values.add(value))
    Object.keys(homeworkTitles).forEach((value) => values.add(value))
    extraDates.forEach((value) => values.add(value))
    return [...values].filter((value) => value <= today).sort()
  }, [lessonDates, date, grades, attendance, homework, homeworkTitles, extraDates])
  const gradeSummary = useMemo(() => {
    const rows = data.students.map((student) => {
      let sum = 0
      let count = 0
      for (const day of Object.keys(grades)) {
        const grade = Number(grades[day]?.[student.id]?.grade || 0)
        if (grade > 0) { sum += grade; count += 1 }
      }
      return { id: student.id, fullName: student.fullName, average: count ? Math.round((sum / count) * 10) / 10 : 0, count }
    })
    const sorted = [...rows].sort((a, b) => b.average - a.average || b.count - a.count || a.fullName.localeCompare(b.fullName))
    let rank = 0
    let previousAverage = null
    return sorted.map((row, index) => {
      if (row.average !== previousAverage) { rank = index + 1; previousAverage = row.average }
      return { ...row, rank: row.count ? rank : 0 }
    })
  }, [data.students, grades])
  const gradeSummaryMap = useMemo(() => new Map(gradeSummary.map((row) => [row.id, row])), [gradeSummary])
  const planOptionsFor = (currentPlan) => {
    const list = [...plans]
    if (currentPlan && !list.some((plan) => plan.id === currentPlan.id)) list.unshift(currentPlan)
    return list
  }
  const selectedPlanCategory = planCategories.find((category) => category.id === selectedPlanCategoryId) || null
  const groupLessonDates = (group) => scheduledDatesInMonth(date, group?.days || [])
  const autoPlanForGroup = (group) => {
    const dates = groupLessonDates(group)
    if (!plans.length || !dates.length) return null
    const today = todayInput()
    let idx = dates.filter((d) => d <= today).length - 1
    if (idx < 0) idx = 0
    if (idx >= plans.length) idx = plans.length - 1
    return plans[idx] || null
  }
  const planSchedule = useMemo(() => {
    const anchor = groups.find((g) => (g.days || []).length) || groups[0]
    const dates = anchor ? groupLessonDates(anchor) : []
    return plans.map((plan, i) => ({ ...plan, lessonDate: dates[i] || '' }))
  }, [plans, groups, date])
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
    const today = todayInput()
    const futureDate = (options.dates || []).find((value) => value > today)
    if (futureDate) return toast.error('Kelajakdagi sanaga ma’lumot saqlab bo‘lmaydi.')
    const overrides = options.homeworkOverride || homework
    let payloads = []
    if (type === 'attendance') {
      const month = date.slice(0, 7)
      const touchedDates = (options.dates || Object.keys(attendance).filter((sessionDate) =>
        sessionDate.startsWith(month) && Object.keys(attendance[sessionDate] || {}).length > 0
      )).filter((sessionDate) => sessionDate <= today)
      const incompleteDate = options.dates ? null : touchedDates.find((sessionDate) =>
        data.students.some((student) => !attendance[sessionDate]?.[student.id])
      )
      if (incompleteDate) return toast.error(`${incompleteDate.slice(8, 10)}.${incompleteDate.slice(5, 7)} sanasi uchun har bir o‘quvchini belgilang.`)
      payloads = touchedDates
        .filter((sessionDate) => Object.keys(attendance[sessionDate] || {}).length > 0)
        .map((sessionDate) => ({
          date: sessionDate,
          records: data.students
            .filter((student) => attendance[sessionDate]?.[student.id])
            .map((student) => ({ studentId: student.id, status: attendance[sessionDate][student.id] }))
        }))
    } else if (type === 'homework') {
      const month = date.slice(0, 7)
      const targetDates = (options.dates || [...new Set([...lessonDates, ...Object.keys(homeworkTitles), ...Object.keys(homework)])]
        .filter((sessionDate) => sessionDate.startsWith(month) && (
          Boolean(homeworkTitles[sessionDate]?.trim()) || Object.keys(homework[sessionDate] || {}).length > 0
        ))).filter((sessionDate) => sessionDate <= today)
      payloads = targetDates.map((sessionDate) => ({
        date: sessionDate,
        title: homeworkTitles[sessionDate] || '',
        image: sessionDate === date ? homeworkImage : '',
        removeImage: sessionDate === date ? homeworkRemoveImage : false,
        records: data.students.map((student) => ({
          studentId: student.id,
          status: overrides[sessionDate]?.[student.id]?.status || 'tekshirilmagan',
          note: overrides[sessionDate]?.[student.id]?.note || ''
        }))
      }))
    } else {
      const month = date.slice(0, 7)
      const targetDates = (options.dates || Object.keys(grades).filter((sessionDate) => sessionDate.startsWith(month) &&
        data.students.some((student) => Number(grades[sessionDate]?.[student.id]?.grade) > 0)
      )).filter((sessionDate) => sessionDate <= today)
      payloads = targetDates.filter((sessionDate) =>
        data.students.some((student) => Number(grades[sessionDate]?.[student.id]?.grade) > 0)
      ).map((sessionDate) => ({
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

  const applyHomeworkImage = (dataUrl) => {
    if (homeworkPreviewRef.current) {
      URL.revokeObjectURL(homeworkPreviewRef.current)
      homeworkPreviewRef.current = ''
    }
    setHomeworkImage(dataUrl)
    setHomeworkImagePreview(dataUrl)
    setHomeworkRemoveImage(!dataUrl)
  }

  const pasteHomeworkImage = (event) => {
    const items = Array.from(event.clipboardData?.items || [])
    const image = items.find((item) => item.type.startsWith('image/'))?.getAsFile()
    if (!image) return
    event.preventDefault()
    const reader = new FileReader()
    reader.onload = () => applyHomeworkImage(String(reader.result || ''))
    reader.readAsDataURL(image)
  }

  const sendHomework = async () => {
    if (date > todayInput()) return toast.error('Kelajakdagi sanaga vazifa yuborib bo‘lmaydi.')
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

  const openQuestionModal = (topic = lockedTopic) => {
    setDraftQuestions([emptyQuestionForm(topic || firstTopicId)])
    setDraftIndex(0)
    setBulkQuestions('')
    setQuestionModalOpen(true)
  }

  const closeQuestionModal = () => {
    setQuestionModalOpen(false)
    setDraftQuestions([emptyQuestionForm(lockedTopic || firstTopicId)])
    setDraftIndex(0)
    setBulkQuestions('')
  }

  const goNextQuestion = () => {
    setDraftQuestions((current) => {
      const list = current.length ? [...current] : [emptyQuestionForm()]
      if (draftIndex >= list.length - 1) {
        list.push({ ...emptyQuestionForm(), topic: questionForm.topic, optionCount: questionForm.optionCount })
      }
      return list
    })
    setDraftIndex((index) => index + 1)
  }

  const goPrevQuestion = () => setDraftIndex((index) => Math.max(0, index - 1))

  const addBulkToDraft = () => {
    try {
      const parsed = JSON.parse(bulkQuestions)
      const list = Array.isArray(parsed) ? parsed : [parsed]
      const nextIndex = draftQuestions.length
      const added = list.map((item) => {
        const options = [0, 1, 2, 3].map((index) => String(item?.options?.[index]?.text ?? item?.options?.[index] ?? ''))
        return {
          topic: lockedTopic || questionForm.topic,
          text: String(item?.text ?? item?.question ?? ''),
          options,
          correctIndex: Number(item?.correctIndex ?? item?.correct ?? 0),
          optionCount: Math.min(4, Math.max(2, Array.isArray(item?.options) ? item.options.filter(Boolean).length : questionForm.optionCount))
        }
      }).filter((question) => question.text.trim())
      if (!added.length) return toast.error('JSON ichida savol topilmadi.')
      setDraftQuestions((current) => [...current, ...added])
      setDraftIndex(nextIndex)
      setBulkQuestions('')
      toast.success(`${added.length} ta savol qo‘shildi. Saqlash tugmasi bilan yakunlang.`)
    } catch (err) {
      handleError(err, false)
    }
  }

  const saveQuestions = async (event) => {
    event.preventDefault()
    const prepared = draftQuestions.map((form) => ({
      topic: form.topic,
      text: String(form.text || '').trim(),
      options: form.options.slice(0, form.optionCount).map((option) => String(option || '').trim()),
      correctIndex: Number(form.correctIndex)
    })).filter((question) => question.text || question.options.some(Boolean))
    if (!prepared.length) return toast.error('Kamida bitta savol kiriting.')
    const invalid = prepared.find((question) =>
      question.text.length < 5 ||
      question.options.length < 2 ||
      question.options.length > 4 ||
      question.options.some((option) => !option) ||
      !Number.isInteger(question.correctIndex) ||
      question.correctIndex < 0 ||
      question.correctIndex >= question.options.length
    )
    if (invalid) return toast.error('Har bir savolda matn, barcha variantlar va to‘g‘ri javob to‘ldirilishi kerak.')
    const grouped = prepared.reduce((acc, question) => {
      const { topic, ...body } = question
      acc[topic] = acc[topic] || []
      acc[topic].push(body)
      return acc
    }, {})
    setSaving('question')
    try {
      let saved = 0
      for (const [topic, questions] of Object.entries(grouped)) {
        saved += (await api('/company/teacher/tests/questions', { method: 'POST', body: { topic, questions } })).count || 0
      }
      toast.success(`${saved} ta savol saqlandi.`)
      closeQuestionModal()
      await loadTests()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving('')
    }
  }

  const createCategory = async (event) => {
    event.preventDefault()
    if (newCategoryName.trim().length < 2) return toast.error('Bo‘lim nomi kamida 2 belgi bo‘lishi kerak.')
    setSaving('category')
    try {
      const result = await api('/company/test-categories', { method: 'POST', body: { name: newCategoryName } })
      setNewCategoryName('')
      toast.success(result.message)
      await loadTests()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving('')
    }
  }

  const removeCategory = async (topic) => {
    setSaving('category')
    try {
      const result = await api(`/company/test-categories/${encodeURIComponent(topic)}`, { method: 'DELETE' })
      toast.success(`Bo‘lim o‘chirildi · ${result.removedQuestions} ta savol ham o‘chirildi.`)
      await loadTests()
    } catch (err) {
      handleError(err, false)
    } finally {
      setConfirmDeleteCategory('')
      setSaving('')
    }
  }

  const removeQuestion = async (id) => {
    try {
      await api(`/company/teacher/tests/questions/${encodeURIComponent(id)}`, { method: 'DELETE' })
      toast.success('Savol o‘chirildi.')
      await loadTests()
    } catch (err) {
      handleError(err, false)
    } finally {
      setConfirmDeleteQuestion('')
    }
  }

  const removeTopicQuestions = async (topic) => {
    try {
      const result = await api(`/company/teacher/tests/questions/all/${encodeURIComponent(topic)}`, { method: 'DELETE' })
      const label = testTopics.find((entry) => entry.id === topic)?.label || topic
      toast.success(`${label} bo‘yicha ${result.count} ta savol o‘chirildi.`)
      await loadTests()
    } catch (err) {
      handleError(err, false)
    } finally {
      setConfirmDeleteTopic('')
    }
  }

  const removeSelectedQuestions = async () => {
    setSaving('questions')
    try {
      const result = await api('/company/teacher/tests/questions', {
        method: 'DELETE',
        body: { ids: selectedQuestionIds, topic: activeTopic === 'all' ? '' : activeTopic }
      })
      toast.success(`${result.count} ta savol o‘chirildi.`)
      setSelectedQuestionIds([])
      await loadTests()
    } catch (err) {
      handleError(err, false)
    } finally {
      setConfirmDeleteSelected(false)
      setSaving('')
    }
  }

  const assignTest = async (event) => {
    event.preventDefault()
    const topics = testTopics
      .map((topic) => ({ topic: topic.id, count: Number(wizard.topics[topic.id] || 0) }))
      .filter((entry) => entry.count > 0)
    if (!wizard.groupIds.length) return toast.error('Kamida bitta guruh tanlang.')
    if (!topics.length) return toast.error('Kamida bitta bo‘limdan savol sonini kiriting.')
    setSaving('assign-test')
    try {
      const result = await api('/company/teacher/tests/assign', {
        method: 'POST',
        body: {
          title: wizard.title,
          groupIds: wizard.groupIds,
          type: wizard.type,
          topics,
          optionCount: Number(wizard.optionCount),
          durationMinutes: Number(wizard.durationMinutes),
          delayMinutes: Number(wizard.delayMinutes)
        }
      })
      toast.success(result.message)
      setWizardOpen(false)
      await loadTests()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving('')
    }
  }

  const addWorkPlan = async (event) => {
    event.preventDefault()
    if (!selectedPlanCategoryId) return toast.error('Avval ish reja bo‘limini yarating va tanlang.')
    if (!planTopicDrafts.length || planTopicDrafts.some((topic) => topic.title.trim().length < 3)) {
      return toast.error('Har bir mavzuga kamida 3 belgidan iborat nom kiriting.')
    }
    setSaving('plans')
    try {
      const result = await api('/company/teacher/plans', {
        method: 'POST',
        body: {
          categoryId: selectedPlanCategoryId,
          topics: planTopicDrafts.map(({ date: topicDate, title, description }) => ({
            date: topicDate,
            title: title.trim(),
            description: description.trim()
          }))
        }
      })
      toast.success(result.message)
      setPlanTopicDrafts([emptyPlanTopic(date)])
      await loadPlans()
      await loadGroups()
      if (groupId) await loadGroup()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving('')
    }
  }

  const updatePlanTopicDraft = (topicId, patch) => {
    setPlanTopicDrafts((current) => current.map((topic) =>
      topic.id === topicId ? { ...topic, ...patch } : topic
    ))
  }

  const appendPlanTopicDraft = () => {
    const lastTopic = planTopicDrafts[planTopicDrafts.length - 1]
    if (!lastTopic || lastTopic.title.trim().length < 3) {
      return toast.error('Keyingi mavzuni qo‘shishdan oldin mavzu nomini kiriting.')
    }
    setPlanTopicDrafts((current) => [...current, emptyPlanTopic(lastTopic.date)])
  }

  const removePlanTopicDraft = (topicId) => {
    setPlanTopicDrafts((current) => {
      const remaining = current.filter((topic) => topic.id !== topicId)
      return remaining.length ? remaining : [emptyPlanTopic(date)]
    })
  }

  const createPlanCategory = async (event) => {
    event.preventDefault()
    if (newPlanCategoryName.trim().length < 2) return toast.error('Bo‘lim nomi kamida 2 belgi bo‘lishi kerak.')
    setSaving('plan-category')
    try {
      const result = await api('/company/teacher/plan-categories', {
        method: 'POST',
        body: { name: newPlanCategoryName }
      })
      setNewPlanCategoryName('')
      setSelectedPlanCategoryId(result.category.id)
      setPlanCategoryMenuOpen(false)
      toast.success(result.message)
      await loadPlans()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving('')
    }
  }

  const removePlanCategory = async (categoryId) => {
    setSaving('plan-category')
    try {
      const result = await api(`/company/teacher/plan-categories/${encodeURIComponent(categoryId)}`, { method: 'DELETE' })
      toast.success(`${result.message} ${result.removedPlans} ta mavzu o‘chirildi.`)
      await loadPlans()
      await loadGroups()
      if (groupId) await loadGroup()
    } catch (err) {
      handleError(err, false)
    } finally {
      setConfirmDeletePlanCategory(null)
      setSaving('')
    }
  }

  const removeWorkPlan = async (planId) => {
    try {
      const result = await api(`/company/teacher/plans/${encodeURIComponent(planId)}`, { method: 'DELETE' })
      toast.success(result.message)
      await loadPlans()
      await loadGroups()
      if (groupId) await loadGroup()
    } catch (err) {
      handleError(err, false)
    }
  }

  const assignGroupPlan = async (targetGroupId, planId) => {
    if (!targetGroupId) return
    try {
      const result = await api(`/company/teacher/groups/${encodeURIComponent(targetGroupId)}/progress`, {
        method: 'POST',
        body: { planId }
      })
      toast.success(result.message)
      await loadGroups()
      if (groupId === targetGroupId) await loadGroup()
    } catch (err) {
      handleError(err, false)
    }
  }

  const selectExtraDate = (value) => {
    if (!value) return
    if (value > todayInput()) return toast.error(t('Kelajakdagi sanani tanlab bo‘lmaydi.'))
    setExtraDates((current) => current.includes(value) ? current : [...current, value])
  }

  const saveGradeForDate = async (sessionDate, snapshot) => {
    if (!groupId) return
    if (sessionDate > todayInput()) return toast.error('Kelajakdagi sanaga baho qo‘yib bo‘lmaydi.')
    const absentStudent = data.students.find((student) =>
      Number(snapshot[sessionDate]?.[student.id]?.grade) > 0 &&
      !canGradeAttendance(attendance[sessionDate]?.[student.id])
    )
    if (absentStudent) {
      toast.error(t('O‘quvchi kelmagan kunga baho qo‘yib bo‘lmaydi.'))
      await loadGroup()
      return
    }
    const records = data.students
      .filter((student) => Number(snapshot[sessionDate]?.[student.id]?.grade) > 0)
      .map((student) => ({
        studentId: student.id,
        grade: Number(snapshot[sessionDate][student.id].grade),
        note: snapshot[sessionDate][student.id]?.note || ''
      }))
    if (!records.length) return
    setSaving('grades')
    try {
      await api(`/company/teacher/groups/${encodeURIComponent(groupId)}/grades`, {
        method: 'POST',
        body: { date: sessionDate, records }
      })
      toast.success(`${dateUz(sessionDate)} sanasiga baho qo‘yildi.`)
    } catch (err) {
      handleError(err, false)
      await loadGroup()
    } finally {
      setSaving('')
    }
  }

  const assignGrade = (sessionDate, studentId, value) => {
    if (sessionDate > todayInput()) return toast.error('Kelajakdagi sanaga baho qo‘yib bo‘lmaydi.')
    if (!canGradeAttendance(attendance[sessionDate]?.[studentId])) {
      return toast.error(t('O‘quvchi kelmagan kunga baho qo‘yib bo‘lmaydi.'))
    }
    if (saving === 'grades') return
    const next = {
      ...grades,
      [sessionDate]: {
        ...grades[sessionDate],
        [studentId]: { ...grades[sessionDate]?.[studentId], grade: value }
      }
    }
    setGrades(next)
    saveGradeForDate(sessionDate, next)
  }

  const exit = async () => {
    await dispatch(logout())
    navigate(isStandaloneApp() ? localizedPath('/kirish', language) : '/', { replace: true })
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

  const saveAttendanceForDate = async (sessionDate, snapshot) => {
    if (!groupId) return
    if (sessionDate > todayInput()) return toast.error('Kelajakdagi sanaga davomat belgilab bo‘lmaydi.')
    if (data.students.some((student) => !snapshot[sessionDate]?.[student.id])) return
    setSaving('attendance')
    try {
      await api(`/company/teacher/groups/${encodeURIComponent(groupId)}/attendance`, {
        method: 'POST',
        body: { date: sessionDate, records: data.students.map((student) => ({ studentId: student.id, status: snapshot[sessionDate][student.id] })) }
      })
      toast.success(`${dateUz(sessionDate)} davomat saqlandi.`)
    } catch (err) {
      handleError(err, false)
      await loadGroup()
    } finally {
      setSaving('')
    }
  }

  const saveHomeworkForDate = async (sessionDate, snapshot, titles) => {
    if (!groupId) return
    if (sessionDate > todayInput()) return toast.error('Kelajakdagi sanaga vazifa belgilab bo‘lmaydi.')
    setSaving('homework')
    try {
      await api(`/company/teacher/groups/${encodeURIComponent(groupId)}/homework`, {
        method: 'POST',
        body: {
          date: sessionDate,
          title: titles?.[sessionDate] || homeworkTitles[sessionDate] || '',
          image: sessionDate === date ? homeworkImage : '',
          records: data.students.map((student) => ({
            studentId: student.id,
            status: snapshot[sessionDate]?.[student.id]?.status || 'tekshirilmagan',
            note: snapshot[sessionDate]?.[student.id]?.note || ''
          }))
        }
      })
      toast.success(`${dateUz(sessionDate)} vazifa holati saqlandi.`)
    } catch (err) {
      handleError(err, false)
      await loadGroup()
    } finally {
      setSaving('')
    }
  }

  const changeAttendance = (sessionDate, studentId, status) => {
    if (sessionDate > todayInput()) return toast.error('Kelajakdagi sanaga davomat belgilab bo‘lmaydi.')
    const next = { ...attendance, [sessionDate]: { ...attendance[sessionDate], [studentId]: status } }
    setAttendance(next)
    saveAttendanceForDate(sessionDate, next)
  }

  const changeHomework = (sessionDate, studentId, key, value) => {
    if (sessionDate > todayInput()) return toast.error('Kelajakdagi sanaga vazifa belgilab bo‘lmaydi.')
    const next = {
      ...homework,
      [sessionDate]: {
        ...homework[sessionDate],
        [studentId]: { status: homework[sessionDate]?.[studentId]?.status || 'tekshirilmagan', ...homework[sessionDate]?.[studentId], [key]: value }
      }
    }
    setHomework(next)
    saveHomeworkForDate(sessionDate, next)
  }

  const changeGrade = (sessionDate, studentId, grade) => {
    if (sessionDate > todayInput()) return toast.error('Kelajakdagi sanaga baho qo‘yib bo‘lmaydi.')
    const next = { ...grades, [sessionDate]: { ...grades[sessionDate], [studentId]: { ...grades[sessionDate]?.[studentId], grade } } }
    setGrades(next)
    saveGradeForDate(sessionDate, next)
  }

  const toggleStudentEditing = (studentId) => {
    setEditingStudentId((current) => current === studentId ? '' : studentId)
  }

  return (
    <div className="page-bg min-h-screen teacher-workspace">
      <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-[258px] overflow-hidden border-r border-white/10 bg-[#061022] lg:block">
        <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-electric/20 blur-3xl" />
        <div className="relative h-full">
          <TeacherSidebar
            account={account}
            groups={groups}
            groupId={groupId}
            tab={tab}
            onDashboard={() => { setGroupId(''); setTab('dashboard') }}
            onHome={() => { setGroupId(''); setTab('students') }}
            onChat={() => { setGroupId(''); setTab('chat') }}
            onLive={() => { setGroupId(''); setTab('live') }}
            onPlans={() => { setGroupId(''); setTab('plans') }}
            onTests={() => { setGroupId(''); setTab('tests') }}
            onFinance={() => { setGroupId(''); setTab('finance') }}
            onCertificates={() => { setGroupId(''); setTab('certificates') }}
            onSelectGroup={(id) => { setGroupId(id); setTab('students') }}
          />
        </div>
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <button type="button" aria-label={t('Menyuni yopish')} className="absolute inset-0 bg-[#020817]/70 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="app-sidebar absolute inset-y-0 left-0 w-[280px] bg-[#061022] shadow-2xl">
            <button type="button" onClick={() => setDrawer(false)} className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white/70"><LuX className="h-4 w-4" /></button>
            <TeacherSidebar
              account={account}
              groups={groups}
              groupId={groupId}
              tab={tab}
              onDashboard={() => { setGroupId(''); setTab('dashboard'); setDrawer(false) }}
              onHome={() => { setGroupId(''); setTab('students'); setDrawer(false) }}
              onChat={() => { setGroupId(''); setTab('chat'); setDrawer(false) }}
              onLive={() => { setGroupId(''); setTab('live'); setDrawer(false) }}
              onPlans={() => { setGroupId(''); setTab('plans'); setDrawer(false) }}
              onTests={() => { setGroupId(''); setTab('tests'); setDrawer(false) }}
              onFinance={() => { setGroupId(''); setTab('finance'); setDrawer(false) }}
              onCertificates={() => { setGroupId(''); setTab('certificates'); setDrawer(false) }}
              onSelectGroup={(id) => { setGroupId(id); setTab('students'); setDrawer(false) }}
            />
          </div>
        </div>
      )}

      <div className="lg:pl-[270px]">
        <header className="app-topbar sticky top-0 z-30 border-b border-white/70 bg-white/70 backdrop-blur-2xl">
          <div className="flex h-[76px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" onClick={() => setDrawer(true)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 lg:hidden" aria-label={t('Menyuni ochish')}>
                <LuMenu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-slate-900">{t(tab === 'dashboard' ? 'Boshqaruv' : tab === 'certificates' ? 'Sertifikatlar' : !groupId && tab === 'live' ? 'Jonli efir' : !groupId && tab === 'finance' ? 'Moliya' : !groupId && tab === 'plans' ? 'Ish reja' : !groupId && tab === 'tests' ? 'Testlar' : !groupId && tab === 'chat' ? 'Chat' : selectedGroup?.name || 'O‘quvchilarim')}</p>
                <p className="truncate text-[10px] font-semibold text-slate-400">{account?.company?.name}{' '}{t("·")}{' '}{t('O‘qituvchilar paneli')}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to={localizedPath('/oqituvchi/vazifalar', language)}
                title={t('Menga biriktirilgan vazifalar')}
                aria-label={t('Menga biriktirilgan vazifalar')}
                className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-electric/30 hover:text-electric"
              >
                <LuClipboardList className="h-5 w-5" />
              </Link>
              <button
                type="button"
                onClick={toggleAmountsHidden}
                title={t(amountsHidden ? 'Summalarni ko‘rsatish' : 'Summalarni yashirish')}
                aria-label={t(amountsHidden ? 'Summalarni ko‘rsatish' : 'Summalarni yashirish')}
                aria-pressed={amountsHidden}
                className={`grid h-10 w-10 place-items-center rounded-xl border transition ${amountsHidden ? 'border-electric/30 bg-blue-50 text-electric' : 'border-slate-200 bg-white text-slate-500 hover:border-electric/30 hover:text-electric'}`}
              >
                {amountsHidden ? <LuEyeOff className="h-5 w-5" /> : <LuEye className="h-5 w-5" />}
              </button>
              <LanguageSelector />
              <span className="teacher-profile-name hidden text-xs font-semibold text-slate-500 sm:block">{account?.user?.fullName}</span>
              <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" capture="user" className="hidden" onChange={uploadProfilePhoto} />
              <button type="button" onClick={() => photoInput.current?.click()} title={t('Profil rasmini o‘zgartirish')} disabled={uploadingPhoto} className="relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric">
                <ProfileAvatar photo={account?.user?.profilePhoto} name={account?.user?.fullName} className="h-9 w-9" />
                <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full border border-white bg-white text-electric">{uploadingPhoto ? <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-electric/30 border-t-electric" /> : <LuCamera className="h-2.5 w-2.5" />}</span>
              </button>
              <button type="button" onClick={exit} title={t('Chiqish')} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-500">
                <LuLogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] p-4 pb-24 sm:p-6 sm:pb-24 md:pb-10 lg:p-8">
          <div className="min-w-0">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-electric">{t("O‘qituvchi paneli")}</p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{t(!groupId && tab === 'dashboard' ? 'Boshqaruv' : !groupId && tab === 'live' ? 'Jonli efir' : !groupId && tab === 'finance' ? 'Moliya' : !groupId && tab === 'plans' ? 'Ish reja' : !groupId && tab === 'tests' ? 'Testlar' : !groupId && tab === 'chat' ? 'Chat' : 'O‘quvchilarim')}</h1>
            <p className="mt-1 text-sm text-slate-500">{!groupId && tab === 'dashboard' ? t('Guruhlaringiz, o‘quvchilaringiz va yaqin darslaringiz bo‘yicha qisqa ma’lumot.') : !groupId && tab === 'live' ? t('Google Meet uslubidagi onlayn dars xonasi: kamera, mikrofon va ekran namoyishi.') : !groupId && tab === 'finance' ? `${date.slice(0, 7)} ${t('oyi uchun barcha guruhlaringizning to‘lovlari va maoshingiz.')}` : !groupId && tab === 'plans' ? `${date.slice(0, 7)} ${t('oyi uchun barcha guruhlarga umumiy ish reja va mavzu holati.')}` : !groupId && tab === 'tests' ? t('Savol banki, AI testlar va o‘quvchilarga yuborilgan testlar.') : !groupId && tab === 'chat' ? t('Faqat o‘z guruhingizdagi o‘quvchilar bilan yozishmalar.') : t('Faqat o‘zingizga biriktirilgan guruhlar va o‘quvchilar ko‘rinadi.')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!groupId && ['finance', 'plans'].includes(tab) && <MonthSelector value={date} language={language} onChange={setDate} t={t} />}
            <button
              type="button"
              onClick={() => {
                loadGroups()
                loadPayroll()
                if (tab === 'dashboard' && date.slice(0, 7) !== todayInput().slice(0, 7)) loadDashboardPayroll()
                loadPlans()
                if (groupId) loadGroup()
              }}
              disabled={loadingGroups || payrollLoading || dashboardPayrollLoading || loadingGroup}
              className="btn-light"
            >
              <LuRefreshCcw className={`h-4 w-4 ${loadingGroups ? 'animate-spin' : ''}`} />{t("Yangilash")}</button>
          </div>
        </div>

        {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        {selectedGroup && groupId && featureEnabled('telegramGroups') && (
          <form onSubmit={saveGroupTelegramLink} className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-end">
            <label className="min-w-0 flex-1">
              <span className="label">{t("Guruh Telegram havolasi")}</span>
              <input type="url" className="input" value={groupTelegramLink} onChange={(event) => setGroupTelegramLink(event.target.value)} placeholder="https://t.me/..." />
            </label>
            <button type="submit" disabled={savingGroupLink} className="btn-primary shrink-0">{t(savingGroupLink ? 'Saqlanmoqda...' : 'Havolani saqlash')}</button>
          </form>
        )}

        {loadingGroups ? (
          <div className="card p-6 text-sm text-slate-500">{t("Guruhlar yuklanmoqda...")}</div>
        ) : !groupId && tab === 'dashboard' ? (
          <TeacherDashboard
            groups={groups}
            students={teacherStudentCount}
            todayLessons={teacherTodayLessons}
            payroll={dashboardPayroll}
            payrollLoading={dashboardPayrollLoading}
            features={teacherFeatures}
            language={language}
            t={t}
            onSelectGroup={(id) => { setGroupId(id); setTab('students') }}
            onSelectTab={(id) => {
              setGroupId(id === 'attendance' ? groups[0]?.id || '' : '')
              setTab(id)
            }}
          />
        ) : groups.length === 0 && !['live', 'finance', 'plans', 'tests', 'chat'].includes(tab) ? (
          <div className="card p-8 text-center">
            <LuGraduationCap className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 font-bold text-slate-700">{t("Sizga hali guruh biriktirilmagan")}</p>
            <p className="mt-1 text-sm text-slate-500">{t("Markaz rahbariga murojaat qiling.")}</p>
          </div>
        ) : (
          <>
            {!groupId && tab === 'live' && (
              <LiveLessonRoom
                companyName={account?.company?.name || ''}
                teacherName={account?.user?.fullName || ''}
                groups={groups}
              />
            )}
            {!groupId && tab === 'finance' && (
              <section className="card mt-5 p-4 sm:p-5">
                <h2 className="mb-4 text-sm font-extrabold text-slate-900">{date.slice(0, 7)}{' '}{t("oyi moliyasi")}</h2>
                <TeacherFinance payroll={payroll} loading={payrollLoading} />
              </section>
            )}
            {!groupId && tab === 'plans' && (
              <section className="card mt-5 p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">{t("Ish reja")}</h2>
                    <p className="mt-1 text-xs text-slate-500">{date.slice(0, 7)}{' '}{t("oyi uchun umumiy reja. 1-dars = 1-mavzu tartibida barcha guruhlarga amal qiladi va qaysi sanada o‘tilishi ko‘rinadi.")}</p>
                  </div>
                  <button type="button" onClick={async () => { for (const g of groups) { const a = autoPlanForGroup(g); if (a && a.id !== g.currentPlanId) await assignGroupPlan(g.id, a.id) } }} className="btn-light px-3 py-2 text-xs">{t("Avtomatik belgilash")}</button>
                </div>
                <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
                  <div className="space-y-4">
                    <form onSubmit={createPlanCategory} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                      <h3 className="text-sm font-extrabold text-slate-900">{t("Yangi bo‘lim yaratish")}</h3>
                      <p className="mt-1 text-xs text-slate-500">{t("Masalan: Beginner HTML CSS")}</p>
                      <div className="mt-3 flex gap-2">
                        <input className="input min-w-0" value={newPlanCategoryName} onChange={(event) => setNewPlanCategoryName(event.target.value)} placeholder={t("Bo‘lim nomi")} required />
                        <button type="submit" disabled={saving === 'plan-category'} className="btn-primary shrink-0 px-3">
                          {saving === 'plan-category' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuPlus className="h-4 w-4" />}{t("Qo‘shish")}
                        </button>
                      </div>
                    </form>
                    <form onSubmit={addWorkPlan} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                      <h3 className="text-sm font-extrabold text-slate-900">{t("Bo‘limga mavzu qo‘shish")}</h3>
                      <div className="relative mt-3">
                        <span className="label">{t("Ish reja bo‘limi")}</span>
                        <button
                          type="button"
                          aria-haspopup="listbox"
                          aria-expanded={planCategoryMenuOpen}
                          onClick={() => setPlanCategoryMenuOpen((open) => !open)}
                          className="input flex items-center justify-between text-left"
                        >
                          <span className={selectedPlanCategory ? 'truncate font-semibold text-slate-800' : 'text-slate-400'}>
                            {selectedPlanCategory?.name || t('Bo‘lim tanlang')}
                          </span>
                          <LuChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${planCategoryMenuOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {planCategoryMenuOpen && (
                          <div role="listbox" aria-label={t('Ish reja bo‘limi')} className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                            {planCategories.length ? planCategories.map((category) => (
                              <button
                                type="button"
                                role="option"
                                aria-selected={selectedPlanCategoryId === category.id}
                                key={category.id}
                                onClick={() => {
                                  setSelectedPlanCategoryId(category.id)
                                  setPlanCategoryMenuOpen(false)
                                }}
                                className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${selectedPlanCategoryId === category.id ? 'bg-blue-50 font-bold text-electric' : 'font-semibold text-slate-700 hover:bg-slate-50'}`}
                              >
                                {category.name}
                              </button>
                            )) : (
                              <p className="px-3 py-2 text-xs text-slate-500">{t('Avval bo‘lim yarating')}</p>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="mt-4 space-y-3">
                        {planTopicDrafts.map((topic, index) => (
                          <div key={topic.id} className="rounded-xl border border-slate-200 bg-white p-3">
                            <div className="mb-3 flex items-center justify-between gap-2">
                              <h4 className="text-xs font-extrabold text-slate-700">{index + 1}{t('. dars')}</h4>
                              {planTopicDrafts.length > 1 && (
                                <button type="button" onClick={() => removePlanTopicDraft(topic.id)} title={t('Mavzuni olib tashlash')} className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600">
                                  <LuTrash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                            <label className="block">
                              <span className="label">{t("Sana")}</span>
                              <DatePicker value={topic.date} onChange={(value) => updatePlanTopicDraft(topic.id, { date: value })} required />
                            </label>
                            <label className="mt-3 block">
                              <span className="label">{t("Mavzu / reja nomi")}</span>
                              <input className="input" value={topic.title} onChange={(event) => updatePlanTopicDraft(topic.id, { title: event.target.value })} placeholder={t('Masalan: Yangi mavzuni o‘tish')} required />
                            </label>
                            <label className="mt-3 block">
                              <span className="label">{t("Izoh")}</span>
                              <textarea className="input min-h-20 resize-y" value={topic.description} onChange={(event) => updatePlanTopicDraft(topic.id, { description: event.target.value })} placeholder={t('Dars bo‘yicha qisqa reja...')} />
                            </label>
                          </div>
                        ))}
                      </div>
                      <button type="button" onClick={appendPlanTopicDraft} disabled={saving === 'plans'} className="btn-light mt-3 w-full">
                        <LuPlus className="h-4 w-4" />{t("Keyingi mavzu")}
                      </button>
                      <button type="submit" disabled={saving === 'plans' || !planCategories.length} className="btn-primary mt-2 w-full">
                        {saving === 'plans' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuSave className="h-4 w-4" />}{t("Bo‘limga saqlash")} · {planTopicDrafts.length}
                      </button>
                    </form>
                  </div>
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">{t("Guruhlar bo‘yicha mavzu")}</h3>
                      <div className="mt-3 space-y-2">
                        {groups.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500">{t("Guruhlar yo‘q.")}</p> : groups.map((group) => {
                          const autoPlan = autoPlanForGroup(group)
                          const menuKey = `all-${group.id}`
                          return (
                            <div key={group.id} className="relative rounded-xl border border-slate-100 bg-white p-3">
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-extrabold text-slate-800">{group.name}</p>
                                  <p className="mt-1 text-[10px] font-semibold text-slate-500">
                                    {group.currentPlan ? `${t('Hozir:')} ${group.currentPlan.categoryName ? `${group.currentPlan.categoryName} · ` : ''}${group.currentPlan.lessonNo ? `${group.currentPlan.lessonNo} ${t('dars raqami')} · ` : ''}${group.currentPlan.title}` : t('Hozirgi mavzu belgilanmagan')}
                                    {autoPlan ? ` · ${t('Avto:')} ${autoPlan.categoryName ? `${autoPlan.categoryName} · ` : ''}${autoPlan.lessonNo ? `${autoPlan.lessonNo} ${t('dars raqami')} · ` : ''}${autoPlan.title}` : ''}
                                  </p>
                                </div>
                                <button type="button" onClick={() => setPlanMenuFor(planMenuFor === menuKey ? '' : menuKey)} className="btn-light h-9 px-3 text-xs">{t("Mavzuni belgilash")}</button>
                              </div>
                              {planMenuFor === menuKey && (
                                <div className="absolute right-3 top-[calc(100%-4px)] z-20 w-72 max-w-[calc(100%-1.5rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                                  <button type="button" onClick={() => { assignGroupPlan(group.id, ''); setPlanMenuFor('') }} className="block w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-600 hover:bg-slate-50">{t("Mavzu tanlanmagan")}</button>
                                  {autoPlan && <button type="button" onClick={() => { assignGroupPlan(group.id, autoPlan.id); setPlanMenuFor('') }} className="block w-full rounded-lg px-3 py-2 text-left text-xs font-bold text-electric hover:bg-blue-50">{t("Avtomatik:")}{' '}{autoPlan.categoryName ? `${autoPlan.categoryName} · ` : ''}{autoPlan.lessonNo ? `${autoPlan.lessonNo} ${t('dars raqami')} · ` : ''}{autoPlan.title}</button>}
                                  <div className="my-1 max-h-48 overflow-y-auto border-t border-slate-100 pt-1">
                                    {plans.map((plan) => (
                                      <button type="button" key={plan.id} onClick={() => { assignGroupPlan(group.id, plan.id); setPlanMenuFor('') }} className={`block w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-slate-50 ${group.currentPlanId === plan.id ? 'bg-blue-50 font-bold text-electric' : 'font-semibold text-slate-700'}`}>{plan.categoryName ? `${plan.categoryName} · ` : ''}{plan.lessonNo ? `${plan.lessonNo} ${t('dars raqami')}: ` : ''}{plan.title}</button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-900">{t("Bo‘limdagi mavzular")}</h3>
                          <p className="mt-1 text-xs text-slate-500">{selectedPlanCategory?.name || t("Ish reja bo‘limi tanlanmagan")}</p>
                        </div>
                        {selectedPlanCategory && <button type="button" onClick={() => setConfirmDeletePlanCategory(selectedPlanCategory)} title={t("Bo‘limni o‘chirish")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"><LuTrash2 className="h-3.5 w-3.5" /></button>}
                      </div>
                      {!selectedPlanCategory?.topics.length ? (
                        <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-500">{t("Bu bo‘limga hali mavzu qo‘shilmagan.")}</p>
                      ) : (
                        <div className="mt-3 space-y-2">
                          {selectedPlanCategory.topics.map((plan) => (
                            <div key={plan.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-white p-3">
                              <div>
                                <p className="text-xs font-extrabold text-slate-800">{plan.lessonNo}{t(". dars")}: {plan.title}</p>
                                <p className="mt-1 text-[10px] font-semibold text-electric">{dateUz(plan.date)}</p>
                                {plan.description && <p className="mt-2 text-xs leading-5 text-slate-500">{plan.description}</p>}
                              </div>
                              <button type="button" onClick={() => removeWorkPlan(plan.id)} title={t("Mavzuni o‘chirish")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"><LuTrash2 className="h-3.5 w-3.5" /></button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">{date.slice(0, 7)}{' '}{t("oyi ish rejalari (sana bo‘yicha)")}</h3>
                      {plans.length === 0 ? (
                        <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">{t("Bu oy uchun ish reja qo‘shilmagan.")}</p>
                      ) : (
                        <div className="mt-3 space-y-2">
                          {planSchedule.map((plan) => (
                            <div key={plan.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-white p-3">
                              <div>
                                <p className="text-xs font-extrabold text-slate-800">{plan.lessonNo ? `${plan.lessonNo} ${t('dars raqami')}: ` : ''}{plan.title}</p>
                                <p className="mt-1 text-[10px] font-semibold text-electric">{plan.lessonDate ? `${dateUz(plan.lessonDate)} · ` : ''}{t("Barcha guruhlar")}</p>
                                {plan.categoryName && <p className="mt-1 text-[10px] font-semibold text-slate-500">{t("Bo‘lim")}: {plan.categoryName}</p>}
                                {plan.description && <p className="mt-2 text-xs leading-5 text-slate-500">{plan.description}</p>}
                              </div>
                              <button type="button" onClick={() => removeWorkPlan(plan.id)} title={t('Rejani o‘chirish')} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"><LuTrash2 className="h-3.5 w-3.5" /></button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {!groupId && tab === 'tests' && (
              testsLoading
                ? <div className="card mt-5 p-8 text-center text-sm text-slate-500">{t("Testlar yuklanmoqda...")}</div>
                : (
              <div className="mt-5 space-y-4">
                <section className="card p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900">{t("Test bo‘limlari")}</h2>
                      <p className="mt-1 text-xs text-slate-500">{t("Avval o‘zingiz nom bergan bo‘limni yarating, keyin unga qo‘lda savol qo‘shing.")}</p>
                    </div>
                    <form onSubmit={createCategory} className="flex flex-wrap gap-2">
                      <input className="input w-44" value={newCategoryName} onChange={(event) => setNewCategoryName(event.target.value)} placeholder={t('Masalan: Beginner')} />
                      <button type="submit" disabled={saving === 'category'} className="btn-primary"><LuPlus className="h-4 w-4" />{t("Bo‘lim yaratish")}</button>
                    </form>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {testTopics.map((topic) => (
                      <div key={topic.id} className={`card flex items-center justify-between gap-2 p-3 transition ${activeTopic === topic.id ? 'ring-2 ring-electric' : ''}`}>
                        <button type="button" onClick={() => setActiveTopic((current) => current === topic.id ? 'all' : topic.id)} className="min-w-0 flex-1 text-left">
                          <p className="truncate text-xs font-extrabold text-slate-500">{topic.label}</p>
                          <p className="mt-2 text-2xl font-black text-slate-900">{testData?.manualCounts?.[topic.id] || 0}<span className="ml-1 text-xs font-bold text-slate-400">{t("savol")}</span></p>
                        </button>
                        <button type="button" onClick={() => setConfirmDeleteCategory(topic.id)} title={t('Bo‘limni o‘chirish')} className="rounded-lg p-2 text-slate-300 hover:bg-red-50 hover:text-red-600"><LuTrash2 className="h-4 w-4" /></button>
                      </div>
                    ))}
                    {!testTopics.length && <p className="sm:col-span-2 xl:col-span-4 rounded-xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-500">{t("Hali bo‘lim yo‘q. Yuqoridan birinchi bo‘lim nomini kiriting.")}</p>}
                  </div>
                </section>

                <section className="card p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900">{t("Test savollari banki")}{' '}{activeTopic !== 'all' && <span className="ml-2 rounded-full bg-blue-50 px-2 py-1 text-[10px] font-extrabold text-electric">{activeTopicLabel}</span>}</h2>
                      <p className="mt-1 text-xs text-slate-500">{activeTopic !== 'all' ? `${t('Faqat')} ${activeTopicLabel} ${t('bo‘limi ko‘rsatiladi va saqlanadi.')}` : t('Barcha bo‘limlardagi qo‘lda kiritilgan savollar ko‘rsatiladi.')}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activeTopic !== 'all' && <button type="button" onClick={() => setActiveTopic('all')} className="btn-light">{t("Barcha bo‘limlar")}</button>}
                      <button type="button" onClick={() => openQuestionModal()} disabled={!testTopics.length} className="btn-primary"><LuPlus className="h-4 w-4" />{t("Savol qo‘shish")}</button>
                      <button type="button" onClick={() => { setWizard(emptyTestWizard(groups)); setWizardOpen(true) }} disabled={!testTopics.length} className="btn-light"><LuSend className="h-4 w-4" />{t("Test yuborish")}</button>
                      {selectedQuestionIds.length > 0 && <button type="button" onClick={() => setConfirmDeleteSelected(true)} className="btn-light text-red-600"><LuTrash2 className="h-4 w-4" />{t("Tanlanganlarni o‘chirish (")}{selectedQuestionIds.length}{t(")")}</button>}
                      {activeTopic !== 'all' && visibleQuestions.length > 0 && <button type="button" onClick={() => setConfirmDeleteTopic(activeTopic)} className="btn-light text-red-600"><LuTrash2 className="h-4 w-4" />{t("Hammasini o‘chirish")}</button>}
                    </div>
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left text-xs">
                      <thead className="text-[10px] uppercase tracking-wider text-slate-400"><tr><th className="w-8 py-2"><input type="checkbox" aria-label={t('Barchasini tanlash')} className="h-4 w-4 accent-electric" disabled={!visibleQuestions.length} checked={visibleQuestions.length > 0 && visibleQuestions.every((question) => selectedQuestionIds.includes(question.id))} onChange={(event) => setSelectedQuestionIds(event.target.checked ? visibleQuestions.map((question) => question.id) : [])} /></th><th className="py-2">{t("Mavzu")}</th><th className="py-2">{t("Savol")}</th><th className="py-2">{t("Variantlar")}</th><th className="py-2" /></tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        {visibleQuestions.map((question) => (
                          <tr key={question.id}>
                            <td className="py-2"><input type="checkbox" aria-label={t('Savolni tanlash')} className="h-4 w-4 accent-electric" checked={selectedQuestionIds.includes(question.id)} onChange={(event) => setSelectedQuestionIds((current) => event.target.checked ? [...current, question.id] : current.filter((id) => id !== question.id))} /></td>
                            <td className="py-2 font-bold text-electric">{testTopics.find((entry) => entry.id === question.topic)?.label || question.topic}</td>
                            <td className="max-w-md py-2 pr-3 text-slate-700">{question.text}</td>
                            <td className="py-2 text-slate-500">{question.options.length}{' '}{t("· to‘g‘ri:")}{' '}{question.options[question.correctIndex]}</td>
                            <td className="py-2 text-right"><button type="button" onClick={() => setConfirmDeleteQuestion(question.id)} aria-label={t('Savolni o‘chirish')} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><LuTrash2 className="h-4 w-4" /></button></td>
                          </tr>
                        ))}
                        {!visibleQuestions.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">{t(activeTopic === 'all' ? 'Hali shaxsiy savol qo‘shilmadi.' : 'Bu bo‘limda hali shaxsiy savol yo‘q.')}</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="card p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900">{t("Yuborilgan testlar")}</h2>
                      <p className="mt-1 text-[11px] text-slate-500">{t("Test muddati tugagach, topshirilgan natija va javoblar 24 soat kuzatuvda ochiq bo‘ladi.")}</p>
                    </div>
                    {monitorAssignmentId && <button type="button" onClick={() => { setMonitorAssignmentId(''); setMonitorData(null) }} className="btn-light">{t("Kuzatishni yopish")}</button>}
                  </div>
                  <div className="mt-3 space-y-2">
                    {(testData?.assignments || []).map((assignment) => (
                      <div key={assignment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-800">{assignment.title}</p>
                          <p className="mt-1 text-[11px] text-slate-500">{assignment.groupNames?.join(', ')}{' '}{t("·")}{' '}{assignment.questionCount}{' '}{t("savol ·")}{' '}{assignment.optionCount}{' '}{t("variant ·")}{' '}{assignment.durationMinutes}{' '}{t("daqiqa")}</p>
                          <p className="mt-1 text-[10px] font-bold text-slate-400">{assignment.submittedCount}{' '}{t("topshirildi ·")}{' '}{assignment.activeCount || 0}{' '}{t("ishlamoqda ·")}{' '}{assignment.disqualifiedCount || 0}{' '}{t("chetlashtirildi ·")}{' '}{assignment.studentCount || 0}{' '}{t("o‘quvchi")}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${assignment.type === 'imtihon' ? 'bg-amber-100 text-amber-700' : 'bg-blue-50 text-electric'}`}>{t(assignment.type === 'imtihon' ? 'Imtihon' : 'Raminka')}</span>
                          <button type="button" onClick={() => { setMonitorAssignmentId(assignment.id); setMonitorData(null) }} className="btn-light"><LuActivity className="h-4 w-4" />{t("Kuzatish")}</button>
                        </div>
                      </div>
                    ))}
                    {!testData?.assignments?.length && <p className="text-sm text-slate-400">{t("Hali test yuborilmadi.")}</p>}
                  </div>
                  {monitorAssignmentId && (
                    <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/40 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-900">{monitorData?.assignment?.title || 'Test'}</h3>
                          <p className="mt-1 text-[10px] font-bold text-slate-500">{t("Test muddati tugaganidan keyin javoblar 24 soat ochiq bo‘ladi. Kuzatuv har 5 sekundda yangilanadi.")}</p>
                        </div>
                        <button type="button" onClick={() => loadMonitoring(monitorAssignmentId)} disabled={monitorLoading} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t("Yangilash")}</button>
                      </div>
                      {monitorLoading && !monitorData ? <p className="mt-3 text-xs text-slate-500">{t("Kuzatuv ma’lumotlari yuklanmoqda...")}</p> : (
                        <div className="mt-3 space-y-2">
                          {(monitorData?.students || []).map((student) => {
                            const attempt = student.attempts?.[0]
                            const reviewAttempts = (student.attempts || []).filter((entry) => entry.reviewAvailable)
                            const labels = { not_started: 'Testga kirmagan', active: 'Testni boshlagan', submitted: 'Topshirgan', disqualified: 'Chetlashtirildi' }
                            const tones = {
                              not_started: 'bg-slate-100 text-slate-500',
                              active: 'bg-blue-100 text-blue-700',
                              submitted: 'bg-emerald-100 text-emerald-700',
                              disqualified: 'bg-red-100 text-red-700'
                            }
                            return <div key={student.id} className={`rounded-xl border p-3 ${student.status === 'disqualified' ? 'border-red-200 bg-red-50/50' : 'border-slate-100 bg-white'}`}>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  {attempt?.reviewAvailable ? (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedTestAttempt({ student, attempt, assignment: monitorData.assignment })}
                                      className="truncate text-left text-xs font-extrabold text-electric underline decoration-electric/30 underline-offset-2 hover:decoration-electric"
                                      aria-label={`${t('Test natijasini ko‘rish')}: ${student.fullName}`}
                                    >
                                      {student.fullName}
                                    </button>
                                  ) : (
                                    <p className="truncate text-xs font-extrabold text-slate-800">{student.fullName}</p>
                                  )}
                                  <p className="mt-1 text-[10px] font-bold text-slate-500">
                                    {student.enteredAt ? `${t('Kirdi:')} ${new Date(student.enteredAt).toLocaleString(language === 'uz' ? 'uz-UZ' : language === 'ru' ? 'ru-RU' : 'en-US')}` : t('Testga kirmadi')}
                                    {student.violations ? ` · ${t('Ogohlantirish:')} ${student.violations}/4` : ''}
                                  </p>
                                  {attempt?.reviewAvailable && attempt.reviewUntil && (
                                    <p className="mt-1 text-[9px] font-semibold text-slate-400">
                                      {t('Natijani ko‘rish muddati')}: {new Date(attempt.reviewUntil).toLocaleString(language === 'uz' ? 'uz-UZ' : language === 'ru' ? 'ru-RU' : 'en-US')}
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${tones[student.status] || tones.not_started}`}>{t(labels[student.status] || student.status)}</span>
                                  <span className="text-[11px] font-extrabold text-slate-600">{student.correctCount}{t("/")}{student.total}{' '}{t("·")}{' '}{student.grade}{t("/10")}</span>
                                </div>
                              </div>
                              {attempt?.details?.length > 0 && <div className="mt-2 flex flex-wrap gap-1">
                                {attempt.details.map((detail) => (
                                  <span key={detail.id} title={`${detail.text} · ${t('tanlangan:')} ${detail.chosenIndex == null ? '—' : detail.options[detail.chosenIndex]} · ${t('to‘g‘ri:')} ${detail.options[detail.correctIndex]}`}
                                    className={`rounded-lg px-2 py-1 text-[9px] font-bold ${detail.correct ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                    {detail.text.length > 22 ? `${detail.text.slice(0, 22)}…` : detail.text}{' '}{t("·")}{' '}{t(detail.correct ? 'to‘g‘ri' : 'xato')}
                                  </span>
                                ))}
                              </div>}
                              {reviewAttempts.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {reviewAttempts.map((reviewAttempt) => (
                                    <button
                                      key={reviewAttempt.id}
                                      type="button"
                                      onClick={() => setSelectedTestAttempt({ student, attempt: reviewAttempt, assignment: monitorData.assignment })}
                                      className="rounded-lg border border-blue-100 bg-blue-50 px-2.5 py-1.5 text-[10px] font-extrabold text-electric transition hover:border-blue-300 hover:bg-blue-100"
                                    >
                                      {t('Test natijasini ko‘rish')}{reviewAttempts.length > 1 ? ` · ${t('Urinish')} ${reviewAttempt.attemptNumber}` : ''} · {reviewAttempt.correctCount}/{reviewAttempt.total}
                                    </button>
                                  ))}
                                </div>
                              )}
                              {attempt?.status === 'submitted' && !attempt.reviewAvailable && (
                                <p className="mt-2 text-[10px] font-semibold text-slate-400">{t('Javoblarni ko‘rish uchun 24 soatlik muddat tugagan.')}</p>
                              )}
                            </div>
                          })}
                          {!monitorData?.students?.length && <p className="text-xs text-slate-400">{t("Bu test uchun o‘quvchi topilmadi.")}</p>}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              </div>
                )
            )}

            {!groupId && tab === 'chat' && (
              <div className="mt-5">
                <ChatPanel
                  basePath="/company"
                  own={{
                    id: account?.user?.id || '',
                    role: 'teacher',
                    fullName: account?.user?.fullName || 'O‘qituvchi',
                    profilePhoto: account?.user?.profilePhoto || ''
                  }}
                />
              </div>
            )}

            {tab === 'certificates' && (
              <div className="mt-5">
                <CertificateGenerator />
              </div>
            )}

            {!groupId && tab === 'students' && groups.length > 0 && (
              <div className="mb-4">
                <TeacherMetricGrid
                  className="sm:grid-cols-3"
                  items={[
                    { label: t('Guruhlar'), value: groups.length, hint: t('Biriktirilgan guruhlar'), icon: LuGraduationCap },
                    { label: t('Faol o‘quvchilar'), value: teacherStudentCount, hint: t('Guruhlaringizdagi faol o‘quvchilar'), icon: LuUsers },
                    { label: t('Bugungi darslar'), value: teacherTodayLessons, hint: t('Jadval bo‘yicha bugungi mashg‘ulotlar'), icon: LuCalendarCheck }
                  ]}
                />
              </div>
            )}

            {!groupId && tab === 'students' && groups.length > 0 && (
              <TeacherGroupCards
                groups={groups}
                onSelectGroup={(id) => { setGroupId(id); setTab('students') }}
                t={t}
              />
            )}

            {selectedGroup && tab !== 'certificates' && tab !== 'chat' && (
              <section className="card mt-5 overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div>
                    <button type="button" onClick={() => setGroupId('')} className="teacher-back-groups mb-2 inline-flex items-center gap-1 text-[10px] font-bold"><LuArrowLeft className="h-3 w-3" />{t("Guruhlar")}</button>
                    <h2 className="text-lg font-extrabold text-slate-900">{selectedGroup.name}</h2>
                    <p className="mt-1 text-xs text-slate-500">{selectedGroup.course}{' '}{t("·")}{' '}{selectedGroup.room || t('Xona belgilanmagan')}{' '}{t("·")}{' '}{data.students.length}{' '}{t("o‘quvchi")}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <MonthSelector value={date} language={language} onChange={setDate} t={t} />
                    <button type="button" onClick={loadGroup} className="btn-light px-3" aria-label={t('Guruh ma’lumotlarini yangilash')}><LuRefreshCcw className="h-4 w-4" /></button>
                  </div>
                </div>

                <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-100 px-3 pt-2">
                  {visibleTabs.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => { setTab(item.id); setEditingStudentId('') }}
                      className={`teacher-panel-tab flex shrink-0 items-center gap-2 px-3 py-2.5 text-xs font-bold transition ${tab === item.id ? 'is-active' : ''}`}
                    >
                      <item.icon className="h-4 w-4" />{t(item.label)}
                    </button>
                  ))}
                </div>

                {loadingGroup ? (
                  <div className="p-8 text-center text-sm text-slate-500">{t("Guruh ma’lumotlari yuklanmoqda...")}</div>
                ) : data.students.length === 0 && !['plans', 'finance'].includes(tab) ? (
                  <div className="p-8 text-center text-sm text-slate-500">{t("Guruhda faol o‘quvchilar yo‘q.")}</div>
                ) : (
                  <div className="p-4 sm:p-5">
                    {tab === 'students' && (
                      <div className="divide-y divide-slate-100">
                        {data.students.map((student) => (
                          <div key={student.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                            <ProfileAvatar photo={student.profilePhoto} name={student.fullName} className="h-10 w-10 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                                <span className="flex shrink-0 items-center gap-1.5">
                                  <TelegramLinkBadge label="Ota-ona" linked={Boolean(student.parentTelegramLinked)} />
                                  <TelegramLinkBadge label="O‘quvchi" linked={Boolean(student.telegramLinked)} />
                                </span>
                                <button type="button" onClick={() => openStudentProfile(student)} className="teacher-student-name min-w-0 max-w-full truncate text-left text-sm font-bold hover:text-electric hover:underline">
                                  {student.fullName}
                                </button>
                              </div>
                              <p className="mt-1 text-xs text-slate-400">{student.phone || t('Telefon kiritilmagan')}{student.parentName ? ` · ${t('Ota-ona:')} ${student.parentName}` : ''}</p>
                              {student.monthlyPayment && <p className="mt-1 text-[10px] font-semibold text-slate-500">{t("Oylik summa:")}{' '}                              {student.monthlyPayment.fee > 0 ? money(student.monthlyPayment.fee) : t('belgilanmagan')}
                              </p>}
                            </div>
                            <div className="ml-auto flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto sm:justify-start">
                              {student.monthlyPayment && (
                                <span className={`inline-flex rounded-full px-2 py-1 text-[9px] font-bold ${
                                  student.monthlyPayment.status === 'paid' ? 'bg-emerald-50 text-emerald-700'
                                    : student.monthlyPayment.status === 'pending' ? 'bg-amber-50 text-amber-700'
                                      : student.monthlyPayment.status === 'overdue' ? 'bg-red-50 text-red-700'
                                        : 'bg-slate-100 text-slate-600'
                                }`}>
                                  {t(student.monthlyPayment.status === 'paid' ? 'To‘langan'
                                    : student.monthlyPayment.status === 'pending' ? 'Kutilmoqda'
                                      : student.monthlyPayment.status === 'overdue' ? 'Qarzdor'
                                        : 'Summa belgilanmagan')}
                                </span>
                              )}
                              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] font-bold text-slate-500 transition hover:border-electric/30 hover:text-electric">
                                <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" disabled={uploadingStudent === student.id} onChange={(event) => uploadStudentPhoto(student.id, event)} />
                                {uploadingStudent === student.id ? t('Yuklanmoqda...') : <><LuCamera className="h-3.5 w-3.5" />{t("Rasm")}</>}
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {tab === 'attendance' && (
                      <div>
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <span className="mr-1 text-[11px] font-semibold text-slate-500">{date.slice(0, 7)} · {lessonDates.length} {t('dars kuni')}</span>
                          {ATTENDANCE_STATUSES.map((status) => (
                            <span key={status.value} className={`badge !rounded-full ${status.soft}`}>{t(status.label)} {attendanceTotals[status.value]}</span>
                          ))}
                        </div>
                        <MatrixRows students={data.students} dates={gradeDates} currentDate={date} editingStudentId={editingStudentId} onToggleEditing={toggleStudentEditing} onSelectDate={selectExtraDate}
                          renderActions={(student, sessionDate) => {
                            const status = attendance[sessionDate]?.[student.id]
                            return (
                              <div className="flex flex-wrap gap-2">
                                {ATTENDANCE_BUTTONS.map(({ value, label, Icon, tone }) => (
                                  <button type="button" key={value} title={`${sessionDate}: ${t(label)}`} aria-label={`${student.fullName}, ${sessionDate}: ${t(label)}`} aria-pressed={status === value}
                                    onClick={() => changeAttendance(sessionDate, student.id, value)}
                                    className={`teacher-status-button grid h-12 w-12 place-items-center rounded-xl border ${status === value ? `${tone} is-active` : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}`}>
                                    <Icon className="h-5 w-5" /><span className="sr-only">{t(label)}</span>
                                  </button>
                                ))}
                              </div>
                            )
                          }}
                          renderCell={(student, sessionDate) => {
                            const status = attendance[sessionDate]?.[student.id]
                            const StatusIcon = ATTENDANCE_BUTTONS.find((item) => item.value === status)?.Icon
                            const tone = { present: 'border-emerald-100 bg-emerald-50 text-emerald-700', absent: 'border-red-100 bg-red-50 text-red-600', late: 'border-amber-100 bg-amber-50 text-amber-700', excused: 'border-slate-200 bg-slate-100 text-slate-600' }[status] || 'border-slate-200 bg-white text-slate-300'
                            return (
                              <span className={`teacher-attendance-cell mx-auto grid h-12 w-12 place-items-center rounded-xl border ${tone}`}>
                                {StatusIcon ? <StatusIcon className="h-5 w-5" aria-hidden="true" /> : <span className="h-2 w-2 rounded-full bg-current" />}
                                <span className="sr-only">{t(ATTENDANCE_BUTTONS.find((item) => item.value === status)?.label || 'Belgilanmagan')}</span>
                              </span>
                            )
                          }} />
                        <p role="status" aria-live="polite" className="mt-3 text-[11px] font-semibold text-slate-500">{t(saving === 'attendance' ? 'Davomat saqlanmoqda...' : 'O‘zgarishlar avtomatik saqlanadi.')}</p>
                      </div>
                    )}

                    {tab === 'homework' && (
                      <div>
                        <div className="mb-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                          <label className="block">
                            <span className="label">{t("Uyga vazifa ·")}{' '}{dateUz(date)}</span>
                            <input className="input" placeholder={t('Masalan: 5-mashq, 20-bet')} value={homeworkTitles[date] || ''} onChange={(event) => setHomeworkTitles((current) => ({ ...current, [date]: event.target.value }))} />
                          </label>
                          <button type="button" onClick={sendHomework} disabled={saving === 'homework'} className="btn-primary">
                            {saving === 'homework' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuBookOpen className="h-4 w-4" />}{t("Vazifani yuborish")}</button>
                        </div>
                        <div tabIndex={0} onPaste={pasteHomeworkImage} className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 outline-none focus:border-electric">
                          {homeworkImagePreview
                            ? <img src={homeworkImagePreview} alt={t('Vazifa rasmi')} className="h-24 w-24 rounded-xl border border-slate-200 object-cover" />
                            : <span className="grid h-12 w-12 place-items-center rounded-xl bg-white text-slate-400"><LuImage className="h-5 w-5" /></span>}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold text-slate-700">{t("Rasmni Ctrl+V bilan joylashtiring")}</p>
                            <p className="mt-1 text-[11px] text-slate-500">{t("Nusxalangan rasmni shu maydonga bosib, Ctrl+V bosing. Rasm Telegram va miniappga ham yuboriladi.")}</p>
                          </div>
                          {homeworkImagePreview && <button type="button" onClick={() => applyHomeworkImage('')} className="btn-light text-xs"><LuTrash2 className="h-4 w-4" />{t("O‘chirish")}</button>}
                        </div>
                        <p className="mb-3 text-xs font-semibold text-slate-500">{t("Kerakli sana katagini bosib vazifa holatini belgilang yoki avvalgi holatni tahrirlang. Boshqa sanani tanlash uchun yuqoridagi sana maydonidan foydalaning.")}</p>
                        <MatrixRows students={data.students} dates={gradeDates} currentDate={date} editingStudentId={editingStudentId} onToggleEditing={toggleStudentEditing} onSelectDate={selectExtraDate}
                          renderActions={(student, sessionDate) => {
                            const status = homework[sessionDate]?.[student.id]?.status || 'tekshirilmagan'
                            return (
                              <div className="flex flex-wrap gap-2">
                                <button type="button" title={`${sessionDate}: bajarildi`} aria-label={`${student.fullName}, ${sessionDate}: bajarildi`} aria-pressed={status === 'topshirildi'}
                                  onClick={() => changeHomework(sessionDate, student.id, 'status', 'topshirildi')}
                                  className={`teacher-status-button grid h-12 w-12 place-items-center rounded-xl ${status === 'topshirildi' ? 'border-emerald-500 bg-emerald-500 text-white is-active' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}`}>
                                  <LuCheck className="h-5 w-5" /><span className="sr-only">{t("Bajarildi")}</span></button>
                                <button type="button" title={`${sessionDate}: bajarilmadi`} aria-label={`${student.fullName}, ${sessionDate}: bajarilmadi`} aria-pressed={status === 'topshirilmadi'}
                                  onClick={() => changeHomework(sessionDate, student.id, 'status', 'topshirilmadi')}
                                  className={`teacher-status-button grid h-12 w-12 place-items-center rounded-xl ${status === 'topshirilmadi' ? 'border-red-500 bg-red-500 text-white is-active' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}`}>
                                  <LuCircleHelp className="h-5 w-5" /><span className="sr-only">{t("Bajarilmadi")}</span></button>
                                <button type="button" title={`${sessionDate}: kechikdi`} aria-label={`${student.fullName}, ${sessionDate}: kechikdi`} aria-pressed={status === 'kechikdi'}
                                  onClick={() => changeHomework(sessionDate, student.id, 'status', 'kechikdi')}
                                  className={`teacher-status-button grid h-12 w-12 place-items-center rounded-xl ${status === 'kechikdi' ? 'border-amber-500 bg-amber-500 text-white is-active' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}`}>
                                  <LuClock3 className="h-5 w-5" /><span className="sr-only">{t("Kechikdi")}</span></button>
                              </div>
                            )
                          }}
                          renderCell={(student, sessionDate) => {
                            const record = homework[sessionDate]?.[student.id]
                            const status = record?.status || 'tekshirilmagan'
                            const StatusIcon = status === 'topshirildi' ? LuCheck : status === 'topshirilmadi' ? LuCircleHelp : status === 'kechikdi' ? LuClock3 : status === 'yuborildi' ? LuBookOpen : null
                            const tone = { topshirildi: 'border-emerald-200 bg-emerald-50', topshirilmadi: 'border-red-200 bg-red-50', kechikdi: 'border-amber-200 bg-amber-50', yuborildi: 'border-blue-200 bg-blue-50' }[status] || 'border-slate-200 bg-white'
                            return (
                              <div className={`teacher-homework-cell flex h-[64px] w-[64px] flex-col rounded-xl border p-1 ${tone}`} title={record?.note || ''}>
                                <p className="text-center text-[9px] font-bold text-slate-500">{sessionDate.slice(8, 10)}{t(".")}{sessionDate.slice(5, 7)}</p>
                                <div className="grid flex-1 place-items-center">
                                  {StatusIcon && <StatusIcon className={`h-5 w-5 ${status === 'topshirildi' ? 'text-emerald-600' : status === 'topshirilmadi' ? 'text-red-600' : status === 'kechikdi' ? 'text-amber-600' : 'text-blue-600'}`} />}
                                </div>
                              </div>
                            )
                          }} />
                        <p className="mt-4 text-xs font-semibold text-slate-500">{t(saving === 'homework' ? 'Vazifa holati saqlanmoqda...' : 'Holat belgilanishi bilan avtomatik saqlanadi.')}</p>
                      </div>
                    )}

                    {tab === 'grades' && (
                      <div>
                        <p className="mb-4 text-xs text-slate-500">{date.slice(0, 7)}{' '}{t("oyi · kerakli sana katagini bosib 1 dan 10 gacha baho qo‘ying yoki avvalgi bahoni tahrirlang. Boshqa sanani yuqoridagi sana maydonidan tanlang.")}</p>
                        <MatrixRows students={data.students} dates={gradeDates} currentDate={date} editingStudentId={editingStudentId} onToggleEditing={toggleStudentEditing} onSelectDate={selectExtraDate}
                          renderActions={(student, sessionDate) => {
                            const grade = Number(grades[sessionDate]?.[student.id]?.grade || 0)
                            if (!canGradeAttendance(attendance[sessionDate]?.[student.id])) {
                              return <p className="text-xs font-semibold text-red-600">{t('O‘quvchi kelmagan, baho qo‘yilmaydi.')}</p>
                            }
                            return (
                              <div className="grid w-fit grid-cols-5 gap-2">
                                {GRADE_VALUES.map((value) => (
                                  <button type="button" key={value} aria-label={`${student.fullName}, ${sessionDate}: ${value} baho`} aria-pressed={grade === value}
                                    onClick={() => assignGrade(sessionDate, student.id, value)}
                                    className={`teacher-grade-button grid h-10 w-10 place-items-center rounded-xl text-[12px] font-extrabold transition ${GRADE_BUTTON_COLORS[value - 1]} ${grade === value ? 'is-active' : ''}`}>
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
                              <div className={`teacher-grade-cell flex h-[64px] w-[64px] flex-col rounded-xl border p-1 ${tone}`}>
                                <p className="text-center text-[9px] font-bold opacity-70">{sessionDate.slice(8, 10)}{t(".")}{sessionDate.slice(5, 7)}</p>
                                <div className="grid flex-1 place-items-center">
                                  {grade > 0 && <span className="text-lg font-extrabold">{grade}</span>}
                                </div>
                              </div>
                            )
                          }} />
                        <p className="mt-4 text-xs font-semibold text-slate-500">{t(saving === 'grades' ? 'Baho saqlanmoqda...' : 'Baholar belgilanishi bilan avtomatik saqlanadi.')}</p>
                        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                          <h3 className="text-sm font-extrabold text-slate-900">{t("Oylik reyting")}</h3>
                          <p className="mt-1 text-xs text-slate-500">{t("O‘rtacha baho asosida 1-, 2-, 3-o‘rinlar va umumiy tartib.")}</p>
                          <div className="mt-3 overflow-x-auto">
                            <table className="w-full min-w-[420px] text-left text-xs">
                              <thead>
                                <tr className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                                  <th className="px-2 py-2">{t("O‘rin")}</th>
                                  <th className="px-2 py-2">{t("O‘quvchi")}</th>
                                  <th className="px-2 py-2">{t("O‘rtacha")}</th>
                                  <th className="px-2 py-2">{t("Baholar")}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {gradeSummary.map((row) => (
                                  <tr key={row.id} className={row.rank === 1 ? 'bg-amber-50/60' : row.rank === 2 ? 'bg-slate-50' : row.rank === 3 ? 'bg-orange-50/50' : ''}>
                                    <td className="px-2 py-2 font-extrabold text-slate-700">{row.rank ? <span className="inline-flex items-center gap-1.5"><RankMedal rank={row.rank} className="h-5 w-5 text-[9px]" />{row.rank}{t("-o‘rin")}</span> : '—'}</td>
                                    <td className="px-2 py-2 font-semibold text-slate-800">{row.fullName}</td>
                                    <td className="px-2 py-2 font-extrabold text-electric">{row.count ? row.average.toFixed(1) : '—'}</td>
                                    <td className="px-2 py-2 text-slate-500">{row.count}{' '}{t("ta")}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}

                    {tab === 'plans' && (
                      <div className="space-y-5">
                        <div className="relative rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                          <h3 className="text-sm font-extrabold text-slate-900">{t("Guruhning hozirgi mavzusi")}</h3>
                          <p className="mt-1 text-[11px] text-slate-500">{t("Ish reja umumiy (1-dars = 1-mavzu). Dars sanasiga ko‘ra avtomatik belgilanadi, xohlasangiz tugma orqali o‘zgartiring.")}</p>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <button type="button" onClick={() => setPlanMenuFor(planMenuFor === `group-${selectedGroup.id}` ? '' : `group-${selectedGroup.id}`)} className="btn-light h-10 px-4 text-sm">{t("Mavzuni belgilash")}</button>
                            {(() => { const a = autoPlanForGroup(selectedGroup); return a ? <button type="button" onClick={() => assignGroupPlan(selectedGroup.id, a.id)} className="text-xs font-bold text-electric hover:underline">{t("Avtomatik:")}{' '}{a.lessonNo ? `${a.lessonNo} ${t('dars raqami')}` : a.title}</button> : null })()}
                            {selectedGroup?.progress?.total ? <span className="text-xs font-semibold text-slate-500">{selectedGroup.progress.reached}{t("/")}{selectedGroup.progress.total}{' '}{t("mavzu")}</span> : null}
                          </div>
                          <p className="mt-2 text-xs font-semibold text-slate-700">{selectedGroup?.currentPlan ? `${t('Hozir:')} ${selectedGroup.currentPlan.lessonNo ? `${selectedGroup.currentPlan.lessonNo} ${t('dars raqami')} · ` : ''}${selectedGroup.currentPlan.title}` : t('Hozirgi mavzu belgilanmagan')}</p>
                          {planMenuFor === `group-${selectedGroup.id}` && (
                            <div className="absolute left-4 top-[calc(100%-8px)] z-20 w-80 max-w-[calc(100%-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                              <button type="button" onClick={() => { assignGroupPlan(selectedGroup.id, ''); setPlanMenuFor('') }} className="block w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-600 hover:bg-slate-50">{t("Mavzu tanlanmagan")}</button>
                              {(() => { const a = autoPlanForGroup(selectedGroup); return a ? <button type="button" onClick={() => { assignGroupPlan(selectedGroup.id, a.id); setPlanMenuFor('') }} className="block w-full rounded-lg px-3 py-2 text-left text-xs font-bold text-electric hover:bg-blue-50">{t("Avtomatik:")}{' '}{a.lessonNo ? `${a.lessonNo} ${t('dars raqami')} · ` : ''}{a.title}</button> : null })()}
                              <div className="my-1 max-h-56 overflow-y-auto border-t border-slate-100 pt-1">
                                {plans.map((plan) => (
                                  <button type="button" key={plan.id} onClick={() => { assignGroupPlan(selectedGroup.id, plan.id); setPlanMenuFor('') }} className={`block w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-slate-50 ${selectedGroup?.currentPlanId === plan.id ? 'bg-blue-50 font-bold text-electric' : 'font-semibold text-slate-700'}`}>{plan.lessonNo ? `${plan.lessonNo} ${t('dars raqami')}: ` : ''}{plan.title}</button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-900">{date.slice(0, 7)}{' '}{t("oyi ish rejalari (sana bo‘yicha)")}</h3>
                          {plans.length === 0 ? (
                            <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">{t("Bu oy uchun ish reja qo‘shilmagan. «Ish reja» bo‘limidan qo‘shing.")}</p>
                          ) : (
                            <div className="mt-3 space-y-2">
                              {planSchedule.map((plan) => (
                                <div key={plan.id} className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${selectedGroup?.currentPlanId === plan.id ? 'border-electric/40 bg-blue-50/40' : 'border-slate-100 bg-white'}`}>
                                  <div>
                                    <p className="text-xs font-extrabold text-slate-800">{plan.lessonNo ? `${plan.lessonNo} ${t('dars raqami')}: ` : ''}{plan.title}</p>
                                    <p className="mt-1 text-[10px] font-semibold text-electric">{plan.lessonDate ? `${dateUz(plan.lessonDate)} · ` : ''}{t("Barcha guruhlar")}</p>
                                    {plan.description && <p className="mt-2 text-xs leading-5 text-slate-500">{plan.description}</p>}
                                  </div>
                                  {selectedGroup?.currentPlanId === plan.id && <span className="shrink-0 rounded-full bg-electric/10 px-2 py-1 text-[10px] font-bold text-electric">{t("Hozirgi")}</span>}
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
                          <h3 className="text-sm font-extrabold text-slate-900">{date.slice(0, 7)}{' '}{t("oyi moliyasi")}</h3>
                          <p className="mt-1 text-xs text-slate-500">{t("Barcha biriktirilgan guruhlaringizdagi faol o‘quvchilar va ular to‘lagan summalar.")}</p>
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

        <div className="mt-6 flex items-center justify-end text-xs text-slate-400">
          <span>{dateUz(date)}</span>
        </div>

        <Modal open={Boolean(studentProfile)} onClose={() => setStudentProfile(null)} title={studentProfile?.details?.student?.fullName || studentProfile?.student?.fullName || t('O‘quvchi profili')} description="Davomat, vazifalar, baholar va yutuqlar tarixi." size="lg"
          footer={<button type="button" onClick={() => setStudentProfile(null)} className="btn-light">{t("Yopish")}</button>}>
          {studentProfileLoading || !studentProfile?.details ? (
            <p className="py-8 text-center text-sm text-slate-500">{t("O‘quvchi ma’lumotlari yuklanmoqda...")}</p>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                <ProfileAvatar photo={profile.student.profilePhoto} name={profile.student.fullName} className="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900">{profile.student.fullName}</p>
                  <p className="text-xs text-slate-500">{profile.student.phone || t('Telefon kiritilmagan')}{' '}{t("·")}{' '}{profile.student.groups.join(', ') || t('Guruh biriktirilmagan')}</p>
                  {profile.student.parentName && <p className="mt-1 text-xs text-slate-500">{t("Ota-ona:")}{' '}{profile.student.parentName}{' '}{t("·")}{' '}{profile.student.parentPhone}</p>}
                </div>
                <div className="hidden shrink-0 rounded-xl bg-white px-3 py-2 text-center shadow-sm sm:block">
                  <p className="flex items-center gap-1 text-sm font-black text-amber-700">{profileCoinBalance}<EduCoinIcon className="h-4 w-4 text-[9px]" /></p>
                  <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-400">{t('EduCoin')}</p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                {[
                  { label: 'Davomat', value: `${profileAttendanceRate}%`, hint: `${profileAttendance.length} ${t('ta dars')}`, tone: 'bg-emerald-50 text-emerald-700', icon: LuCalendarCheck },
                  { label: 'O‘rtacha baho', value: profileAverage, hint: `${profileGrades.length} ${t('ta baho')}`, tone: 'bg-blue-50 text-electric', icon: LuClipboardCheck },
                  { label: 'Yutuqlar', value: `${profileUnlocked}/${profileAchievements.length}`, hint: t('ochilgan nishon'), tone: 'bg-amber-50 text-amber-700', icon: LuAward },
                  { label: 'EduCoin', value: profileCoinBalance, hint: t('joriy balans'), tone: 'bg-orange-50 text-orange-700', icon: LuWallet }
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-slate-100 p-3">
                    <span className={`grid h-8 w-8 place-items-center rounded-lg ${item.tone}`}><item.icon className="h-4 w-4" /></span>
                    <p className="mt-2 text-lg font-black text-slate-900">{item.value}</p>
                    <p className="text-[10px] font-bold text-slate-500">{t(item.label)}</p>
                    <p className="text-[9px] text-slate-400">{item.hint}</p>
                  </div>
                ))}
              </div>

              {profile.educoin && (
                <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800"><EduCoinIcon className="h-4 w-4 text-[9px]" />{t('EduCoin harakati')}</p>
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-black text-amber-800">{profile.educoin.balance} {t('balans')}</span>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {profile.educoin.transactions.slice(0, 5).map((entry, index) => (
                      <div key={entry.id || index} className="flex items-center justify-between gap-3 rounded-lg bg-white/70 px-3 py-2 text-[10px]">
                        <span className="min-w-0 flex-1 truncate font-semibold text-slate-600">{t(entry.reason || entry.description || 'EduCoin')}</span>
                        <span className={`flex shrink-0 items-center gap-1 font-black ${Number(entry.amount) >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>{Number(entry.amount) > 0 ? '+' : ''}{entry.amount}<EduCoinIcon className="h-3 w-3 text-[7px]" /></span>
                      </div>
                    ))}
                    {!profile.educoin.transactions.length && <p className="text-[10px] text-amber-700">{t('Hali tranzaksiya yo‘q.')}</p>}
                  </div>
                </div>
              )}

              <section>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-800">{t('Kunlar bo‘yicha davomat')}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {ATTENDANCE_BUTTONS.map((item) => (
                      <span key={item.value} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1 text-[9px] font-bold text-slate-500">
                        <item.Icon className="h-3 w-3" />{t(item.label)}: {profileAttendanceSummary[item.value] || 0}
                      </span>
                    ))}
                  </div>
                </div>
                {profileAttendance.length ? (
                  <div className="grid max-h-52 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                    {profileAttendance.slice(0, 30).map((entry, index) => {
                      const meta = ATTENDANCE_BUTTONS.find((item) => item.value === entry.status) || ATTENDANCE_BUTTONS[0]
                      const Icon = meta.Icon
                      const tone = entry.status === 'present' ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : entry.status === 'absent' ? 'border-red-200 bg-red-50 text-red-700'
                          : entry.status === 'late' ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                      return (
                        <div key={`${entry.date}-${index}`} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${tone}`}>
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="flex-1 text-[10px] font-bold">{dateUz(entry.date)}</span>
                          <span className="text-[9px] font-extrabold uppercase tracking-wide">{t(meta.label)}</span>
                        </div>
                      )
                    })}
                  </div>
                ) : <p className="text-[10px] text-slate-400">{t('Davomat ma’lumoti yo‘q.')}</p>}
              </section>

              <div className="grid gap-4 sm:grid-cols-2">
                <section className="rounded-2xl border border-slate-100 p-3">
                  <h3 className="mb-2 text-xs font-extrabold text-slate-800">{t('Baholar')}</h3>
                  <div className="space-y-1.5">
                    {profileGrades.slice(0, 8).map((entry) => {
                      const tone = GRADE_COLORS[Math.max(0, Math.min(9, Number(entry.grade) - 1))] || GRADE_COLORS[0]
                      return (
                        <div key={`${entry.date}-${entry.grade}`} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5">
                          <span className="text-[10px] font-semibold text-slate-500">{dateUz(entry.date)}</span>
                          <span className={`rounded-md border px-2 py-0.5 text-[10px] font-black ${tone}`}>{entry.grade}/10</span>
                        </div>
                      )
                    })}
                    {!profileGrades.length && <p className="text-[10px] text-slate-400">{t('Baholar yo‘q.')}</p>}
                  </div>
                </section>
                <section className="rounded-2xl border border-slate-100 p-3">
                  <h3 className="mb-2 text-xs font-extrabold text-slate-800">{t('Uy vazifalari')}</h3>
                  <div className="space-y-1.5">
                    {profile.homework.slice(0, 8).map((entry, index) => (
                      <div key={`${entry.date}-${index}`} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5">
                        <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-slate-500">{dateUz(entry.date)}{entry.title ? ` · ${entry.title}` : ''}</span>
                        <span className={`shrink-0 rounded-md px-2 py-0.5 text-[9px] font-extrabold ${entry.status === 'topshirildi' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{t(entry.status)}</span>
                      </div>
                    ))}
                    {!profile.homework.length && <p className="text-[10px] text-slate-400">{t('Vazifalar yo‘q.')}</p>}
                  </div>
                </section>
              </div>

              <section>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-800">{t('Yutuqlar va mukofotlar')}</h3>
                  <span className="text-[10px] font-bold text-slate-400">{profileUnlocked}/{profileAchievements.length} {t('ochilgan')}</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {profileAchievements.map((item) => {
                    const coins = Number.isFinite(Number(item.coins)) ? Number(item.coins) : achievementCoins(item)
                    return (
                      <div key={item.id} className={`rounded-xl border p-3 ${item.unlocked ? 'border-amber-200 bg-amber-50' : 'border-slate-100 bg-slate-50'}`}>
                        <div className="flex items-start gap-2.5">
                          <AchievementIcon icon={item.icon} id={item.id} className="h-4 w-4" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-[11px] font-extrabold text-slate-800">{t(item.title)}</p>
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white px-1.5 py-0.5 text-[9px] font-black text-amber-700">+{coins}<EduCoinIcon className="h-2.5 w-2.5 text-[6px]" /></span>
                            </div>
                            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white"><div className={`h-full rounded-full ${item.unlocked ? 'bg-amber-500' : 'bg-blue-400'}`} style={{ width: `${item.progress}%` }} /></div>
                            <p className="mt-1 text-[9px] font-bold text-slate-400">{item.current}/{item.target} · {item.awarded ? t('berilgan') : item.unlocked ? t('oy oxirida beriladi') : t(`yana ${item.remaining} qoldi`)}</p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                  {!profileAchievements.length && <p className="text-[10px] text-slate-400">{t('Yutuqlar moduli tarifda yoqilmagan yoki ma’lumot yo‘q.')}</p>}
                </div>
              </section>
            </div>
          )}
        </Modal>

        <Modal open={questionModalOpen} onClose={closeQuestionModal} title="Shaxs testi uchun savollar" description="Oldingi/Keyingi bilan savollar bo‘ylab yuring; Keyingi oxirgi savolda yangi bo‘sh savol qo‘shadi. Tayyor bo‘lganda Saqlashni bosing." size="lg"
          footer={<><button type="button" onClick={closeQuestionModal} className="btn-light">{t("Bekor qilish")}</button><div className="ml-auto flex flex-wrap gap-2"><button type="button" onClick={goPrevQuestion} disabled={draftIndex === 0} className="btn-light disabled:opacity-40"><LuChevronLeft className="mr-1 inline h-4 w-4" />{t("Oldingi")}</button><button type="button" onClick={goNextQuestion} className="btn-light"><LuChevronRight className="mr-1 inline h-4 w-4" />{t("Keyingi")}</button><button type="submit" form="add-question-form" disabled={saving === 'question'} className="btn-primary">{saving === 'question' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuSave className="h-4 w-4" />}{t("Saqlash")}</button></div></>}>
          <form id="add-question-form" onSubmit={saveQuestions} className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-blue-50 px-3 py-2">
              <span className="text-xs font-extrabold text-electric">{t("Savol")}{' '}{draftIndex + 1}{' '}{t("/")}{' '}{draftQuestions.length}</span>
              <div className="flex flex-wrap gap-1">{draftQuestions.map((item, index) => <button type="button" key={index} onClick={() => setDraftIndex(index)} className={`h-6 w-6 rounded-lg text-[10px] font-extrabold ${index === draftIndex ? 'bg-electric text-white' : 'bg-white text-slate-500'}`}>{index + 1}</button>)}</div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Bo‘lim">
                <ButtonSelect
                  disabled={Boolean(lockedTopic)}
                  value={lockedTopic || questionForm.topic}
                  options={testTopics.map((topic) => ({ value: topic.id, label: topic.label }))}
                  onChange={(event) => updateQuestionForm({ topic: event.target.value })}
                />
              </Field>
              <Field label="Variantlar soni">
                <ButtonSelect
                  value={questionForm.optionCount}
                  options={[2, 3, 4].map((count) => ({ value: count, label: `${count} ${t('ta')}` }))}
                  onChange={(event) => updateQuestionForm((current) => ({ optionCount: Number(event.target.value), correctIndex: Math.min(current.correctIndex, Number(event.target.value) - 1) }))}
                />
              </Field>
            </div>
            <Field label="Savol matni">
              <textarea className="input min-h-20 resize-y" value={questionForm.text} onChange={(event) => updateQuestionForm({ text: event.target.value })} placeholder={t('Savol matnini kiriting')} />
            </Field>
            <div className="space-y-2">
              <span className="label">{t("Javob variantlari · to‘g‘risini belgilang")}</span>
              {questionForm.options.slice(0, questionForm.optionCount).map((option, index) => (
                <label key={index} className="flex items-center gap-3 rounded-xl border border-slate-200 p-2">
                  <input type="radio" name="correctIndex" checked={questionForm.correctIndex === index} onChange={() => updateQuestionForm({ correctIndex: index })} className="h-4 w-4 accent-blue-600" />
                  <input className="input flex-1" value={option} onChange={(event) => updateQuestionForm((current) => ({ options: current.options.map((value, position) => position === index ? event.target.value : value) }))} placeholder={`${index + 1}-variant`} />
                </label>
              ))}
            </div>
            <Field label="Yoki bir nechta savolni JSON bilan qo‘shing" hint='Format: [{"text":"...","options":["A","B","C"],"correctIndex":0}]'>
              <textarea className="input min-h-24 resize-y" value={bulkQuestions} onChange={(event) => setBulkQuestions(event.target.value)} placeholder={t('[{"text":"Savol?","options":["A","B","C","D"],"correctIndex":2}]')} />
            </Field>
            {bulkQuestions.trim() && <button type="button" onClick={addBulkToDraft} className="btn-light w-full"><LuListChecks className="h-4 w-4" />{t("JSON orqali qo‘shish")}</button>}
          </form>
        </Modal>

        <Modal open={wizardOpen} onClose={() => setWizardOpen(false)} title="Test yuborish" description="Bo‘limlar, savol soni va vaqtni tanlang." size="lg"
          footer={<><button type="button" onClick={() => setWizardOpen(false)} className="btn-light">{t("Bekor qilish")}</button><button type="submit" form="assign-test-form" disabled={saving === 'assign-test'} className="btn-primary">{saving === 'assign-test' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuSend className="h-4 w-4" />}{t("Yuborish")}</button></>}>
          <form id="assign-test-form" onSubmit={assignTest} className="space-y-4">
            <Field label="Test nomi">
              <input className="input" value={wizard.title} onChange={(event) => setWizard((current) => ({ ...current, title: event.target.value }))} placeholder={t('Masalan: Beginner bo‘yicha raminka')} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Test turi">
                <ButtonSelect
                  value={wizard.type}
                  options={[
                    { value: 'raminka', label: 'Raminka · baho qo‘yiladi' },
                    { value: 'imtihon', label: 'Imtihon · 26/30 va 2 urinish' }
                  ]}
                  onChange={(event) => setWizard((current) => ({ ...current, type: event.target.value }))}
                />
              </Field>
            </div>
            <Field label="Guruhlar">
              <div className="grid gap-2 sm:grid-cols-2">
                {groups.map((group) => (
                  <label key={group.id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2 text-xs font-bold text-slate-600">
                    <input type="checkbox" checked={wizard.groupIds.includes(group.id)} onChange={(event) => setWizard((current) => ({ ...current, groupIds: event.target.checked ? [...current.groupIds, group.id] : current.groupIds.filter((id) => id !== group.id) }))} className="h-4 w-4 accent-blue-600" />
                    {group.name}
                  </label>
                ))}
              </div>
            </Field>
            <div>
              <span className="label">{t("Bo‘limlar va savol soni · jami")}{' '}{Object.values(wizard.topics).reduce((sum, count) => sum + Number(count || 0), 0)}{' '}{t("ta")}</span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {testTopics.map((topic) => (
                  <label key={topic.id} className="block rounded-xl border border-slate-200 p-2 text-center">
                    <span className="block text-[10px] font-extrabold text-slate-500">{topic.label}</span>
                    <input type="number" min={0} max={100} className="input mt-1 text-center" value={wizard.topics[topic.id]} onChange={(event) => setWizard((current) => ({ ...current, topics: { ...current.topics, [topic.id]: Number(event.target.value) } }))} />
                  </label>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Variantlar soni">
                <ButtonSelect
                  value={wizard.optionCount}
                  options={[2, 3, 4].map((count) => ({ value: count, label: `${count} ${t('ta')}` }))}
                  onChange={(event) => setWizard((current) => ({ ...current, optionCount: Number(event.target.value) }))}
                />
              </Field>
              <Field label="Vaqt (daqiqa)">
                <input type="number" min={1} max={300} className="input" value={wizard.durationMinutes} onChange={(event) => setWizard((current) => ({ ...current, durationMinutes: Number(event.target.value) }))} />
              </Field>
              <Field label="Necha daqiqadan keyin boshlansin">
                <input type="number" min={0} max={10080} className="input" value={wizard.delayMinutes} onChange={(event) => setWizard((current) => ({ ...current, delayMinutes: Number(event.target.value) }))} />
              </Field>
            </div>
            <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">{t("Yuborilgach Telegram botga guruh nomi, savollar soni va davomiyligi chiqadi. O‘quvchi inline tugmani bosgach boshlanishigacha orqa sanoq ko‘radi.")}</p>
          </form>
        </Modal>

        <Modal open={Boolean(confirmDeleteQuestion)} onClose={() => setConfirmDeleteQuestion('')} title="Savolni o‘chirish" size="sm"
          footer={<><button type="button" onClick={() => setConfirmDeleteQuestion('')} className="btn-light">{t("Bekor qilish")}</button><button type="button" onClick={() => removeQuestion(confirmDeleteQuestion)} className="btn-primary">{t("O‘chirish")}</button></>}>
          <p className="text-sm text-slate-500">{t("Bu savol savol bankidan o‘chiriladi. Oldin yuborilgan testlarga ta’sir qilmaydi.")}</p>
        </Modal>

        <Modal open={Boolean(confirmDeleteTopic)} onClose={() => setConfirmDeleteTopic('')} title="Bo‘limdagi barcha savollarni o‘chirish" size="sm"
          footer={<><button type="button" onClick={() => setConfirmDeleteTopic('')} className="btn-light">{t("Bekor qilish")}</button><button type="button" onClick={() => removeTopicQuestions(confirmDeleteTopic)} className="btn-primary">{t("Hammasini o‘chirish")}</button></>}>
          <p className="text-sm text-slate-500">{t("Faqat")}{' '}{activeTopicLabel}{' '}{t("bo‘limidagi shaxsiy savollar o‘chiriladi. Oldin yuborilgan testlarga ta’sir qilmaydi.")}</p>
        </Modal>

        <Modal open={Boolean(confirmDeleteCategory)} onClose={() => setConfirmDeleteCategory('')} title="Bo‘limni o‘chirish" size="sm"
          footer={<><button type="button" onClick={() => setConfirmDeleteCategory('')} className="btn-light">{t("Bekor qilish")}</button><button type="button" onClick={() => removeCategory(confirmDeleteCategory)} disabled={saving === 'category'} className="btn-primary">{t("Bo‘limni o‘chirish")}</button></>}>
          <p className="text-sm text-slate-500">{t("Bu bo‘lim va unga tegishli barcha shaxsiy savollar o‘chiriladi. Oldin yuborilgan testlarga ta’sir qilmaydi.")}</p>
        </Modal>

        <Modal open={Boolean(confirmDeletePlanCategory)} onClose={() => setConfirmDeletePlanCategory(null)} title="Ish reja bo‘limini o‘chirish" size="sm"
          footer={<><button type="button" onClick={() => setConfirmDeletePlanCategory(null)} className="btn-light">{t("Bekor qilish")}</button><button type="button" onClick={() => removePlanCategory(confirmDeletePlanCategory.id)} disabled={saving === 'plan-category'} className="btn-primary">{saving === 'plan-category' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuTrash2 className="h-4 w-4" />}{t("Bo‘limni o‘chirish")}</button></>}>
          <p className="text-sm text-slate-500">{t("Bo‘lim va undagi barcha mavzular o‘chiriladi.")} {confirmDeletePlanCategory?.name} · {confirmDeletePlanCategory?.topics.length || 0} {t("ta mavzu")}</p>
        </Modal>

        <Modal open={confirmDeleteSelected} onClose={() => setConfirmDeleteSelected(false)} title="Tanlangan savollarni o‘chirish" size="sm"
          footer={<><button type="button" onClick={() => setConfirmDeleteSelected(false)} className="btn-light">{t("Bekor qilish")}</button><button type="button" onClick={removeSelectedQuestions} disabled={saving === 'questions'} className="btn-primary">{saving === 'questions' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : null}{t("o‘chirish")}</button></>}>
          <p className="text-sm text-slate-500">{selectedQuestionIds.length}{' '}{t("ta tanlangan savol o‘chiriladi. Oldin yuborilgan testlarga ta’sir qilmaydi.")}</p>
        </Modal>

        <Modal
          open={Boolean(selectedTestAttempt)}
          onClose={() => setSelectedTestAttempt(null)}
          title={selectedTestAttempt?.student.fullName || t('Test natijasi')}
          description={selectedTestAttempt?.assignment?.title || ''}
          size="lg"
          footer={<button type="button" onClick={() => setSelectedTestAttempt(null)} className="btn-light">{t('Yopish')}</button>}
        >
          {selectedTestAttempt && (
            <div className="space-y-5">
              <div className="text-center">
                <span className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl ${selectedTestAttempt.attempt.passed === false ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {selectedTestAttempt.attempt.passed === false ? <LuX className="h-7 w-7" /> : <LuCheck className="h-7 w-7" />}
                </span>
                <p className="mt-3 text-sm font-bold text-slate-500">
                  {selectedTestAttempt.assignment?.type === 'imtihon'
                    ? `${t('Urinish')} ${selectedTestAttempt.attempt.attemptNumber}/2 · ${t(selectedTestAttempt.attempt.passed ? 'Imtihondan o‘tdingiz' : 'Imtihondan yiqildingiz')}`
                    : t('Raminka yakunlandi')}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2 text-left">
                  <div className="rounded-2xl bg-blue-50 p-3"><p className="text-[10px] font-bold text-blue-600">{t('TO‘G‘RI')}</p><p className="mt-1 text-xl font-black text-blue-700">{selectedTestAttempt.attempt.correctCount}/{selectedTestAttempt.attempt.total}</p></div>
                  <div className="rounded-2xl bg-amber-50 p-3"><p className="text-[10px] font-bold text-amber-600">{t('BALLO')}</p><p className="mt-1 text-xl font-black text-amber-700">{selectedTestAttempt.attempt.grade}/10</p></div>
                  <div className="rounded-2xl bg-slate-50 p-3"><p className="text-[10px] font-bold text-slate-500">{t('TURI')}</p><p className="mt-1 text-sm font-black text-slate-700">{t(selectedTestAttempt.assignment?.type === 'imtihon' ? 'Imtihon' : 'Raminka')}</p></div>
                </div>
              </div>
              <div className="space-y-2">
                {selectedTestAttempt.attempt.details.map((detail, index) => (
                  <div key={detail.id} className={`rounded-2xl border p-3 ${detail.correct ? 'border-emerald-100 bg-emerald-50/50' : 'border-red-100 bg-red-50/50'}`}>
                    <div className="flex items-start gap-2">
                      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-black ${detail.correct ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{index + 1}</span>
                      <p className="text-xs font-extrabold leading-5 text-slate-800">{detail.text}</p>
                    </div>
                    <p className="mt-2 text-[11px] font-bold text-emerald-700">{t('To‘g‘ri')}: {detail.options[detail.correctIndex]}</p>
                    <p className={`mt-1 text-[11px] font-bold ${detail.correct ? 'text-emerald-700' : 'text-red-600'}`}>
                      {t('O‘quvchi javobi')}: {detail.chosenIndex === null ? t('javob berilmadi') : detail.options[detail.chosenIndex]}
                    </p>
                  </div>
                ))}
                {!selectedTestAttempt.attempt.details.length && (
                  <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">{t('Javoblar topilmadi.')}</p>
                )}
              </div>
            </div>
          )}
        </Modal>
      </main>
      </div>
      <nav className="fixed inset-x-3 bottom-3 z-50 hidden items-center justify-between rounded-2xl border border-slate-200/80 bg-white/95 px-1.5 py-1.5 pb-[max(env(safe-area-inset-bottom),6px)] shadow-2xl shadow-slate-900/15 backdrop-blur-2xl max-[767px]:flex">
        {mobileTabs.map((item) => (
          <button key={item.id} type="button" onClick={() => selectMobileTab(item.id)} className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-bold transition active:scale-95 ${tab === item.id ? 'bg-blue-50 text-electric' : 'text-slate-500 hover:bg-slate-50'}`}>
            <item.icon className="h-[18px] w-[18px]" />
            <span className="truncate">{t(item.label)}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
