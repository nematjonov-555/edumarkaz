import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { todayInput, dateUz, ATTENDANCE_STATUSES, initials } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Spinner, ButtonSelect } from '../components/ui.jsx'
import {
  LuCalendarCheck, LuCheck, LuClock3, LuX, LuShieldCheck, LuUsers, LuSave, LuRefreshCcw,
  LuChevronLeft, LuChevronRight, LuInfo, LuChartNoAxesCombined
} from 'react-icons/lu'

export default function CompanyAttendance() {
  const [groups, setGroups] = useState([])
  const [groupId, setGroupId] = useState('')
  const [date, setDate] = useState(todayInput())
  const [students, setStudents] = useState([])
  const [marks, setMarks] = useState({})
  const [updatedAt, setUpdatedAt] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadGroups = async () => {
    try {
      const data = await api('/company/groups')
      const active = data.groups.filter((g) => g.status !== 'yakunlangan')
      setGroups(active)
      if (!groupId && active.length) setGroupId(active[0].id)
    } catch (err) {
      setError(handleError(err, false))
      setLoading(false)
    }
  }

  useEffect(() => {
    loadGroups()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadAttendance = async () => {
    if (!groupId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await api(`/company/attendance?groupId=${encodeURIComponent(groupId)}&date=${encodeURIComponent(date)}`)
      setStudents(data.students)
      const existing = Object.fromEntries((data.records || []).map((r) => [r.studentId, r.status]))
      setMarks(Object.fromEntries(data.students.map((s) => [s.id, existing[s.id] || 'present'])))
      setUpdatedAt(data.updatedAt)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAttendance()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, date])

  const counts = useMemo(() => {
    const values = Object.values(marks)
    return {
      total: students.length,
      present: values.filter((v) => v === 'present').length,
      late: values.filter((v) => v === 'late').length,
      absent: values.filter((v) => v === 'absent').length,
      excused: values.filter((v) => v === 'excused').length
    }
  }, [marks, students])

  const rate = counts.total ? Math.round(((counts.present + counts.late) / counts.total) * 100) : 0

  const shiftDate = (days) => {
    const d = new Date(`${date}T12:00:00`)
    d.setDate(d.getDate() + days)
    setDate(d.toISOString().slice(0, 10))
  }

  const markAll = (status) => {
    setMarks(Object.fromEntries(students.map((s) => [s.id, status])))
  }

  const save = async () => {
    if (!students.length) return toast.error('Bu guruhda faol o‘quvchi yo‘q.')
    setSaving(true)
    try {
      const data = await api('/company/attendance', {
        method: 'POST',
        body: {
          groupId,
          date,
          records: students.map((s) => ({ studentId: s.id, status: marks[s.id] || 'present' }))
        }
      })
      toast.success(data.message)
      setUpdatedAt(data.attendance.updatedAt)
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving(false)
    }
  }

  const group = groups.find((g) => g.id === groupId)

  return (
    <div>
      <PageHeader
        eyebrow="Davomat"
        title="Kunlik davomat"
        description="Guruh va sanani tanlab, har bir o‘quvchi holatini belgilang. Saqlangan davomat keyingi ochilishda tiklanadi."
        action={
          <div className="flex gap-2">
            <button type="button" onClick={loadAttendance} className="btn-light"><LuRefreshCcw className="h-4 w-4" />Yangilash</button>
            <button type="button" onClick={save} disabled={saving || !students.length} className="btn-primary">
              {saving ? <Spinner className="h-4 w-4" /> : <LuSave className="h-4 w-4" />}
              Davomatni saqlash
            </button>
          </div>
        }
      />

      <div className="card p-4">
        <div className="grid gap-3 lg:grid-cols-[1.2fr_.8fr]">
          <div>
            <span className="label">Guruh</span>
            <ButtonSelect
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
              options={groups.length ? groups.map((group) => ({ value: group.id, label: `${group.name} · ${group.course}` })) : [{ value: '', label: 'Guruh mavjud emas' }]}
            />
          </div>
          <div>
            <span className="label">Sana</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => shiftDate(-1)} className="btn-light px-3"><LuChevronLeft className="h-4 w-4" /></button>
              <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              <button type="button" onClick={() => shiftDate(1)} className="btn-light px-3"><LuChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
        {group && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-[11px] font-semibold text-slate-400">
            <span className="flex items-center gap-1"><LuUsers className="h-3.5 w-3.5" />{group.studentCount} o‘quvchi</span>
            <span className="flex items-center gap-1"><LuClock3 className="h-3.5 w-3.5" />{group.time || 'Vaqt kiritilmagan'}</span>
            <span>{group.teacherName}</span>
            <span className="ml-auto">{dateUz(date)}</span>
          </div>
        )}
      </div>

      {loading ? (
        <PageLoader label="Davomat yuklanmoqda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAttendance} />
      ) : !groups.length ? (
        <div className="mt-4"><EmptyState icon={LuCalendarCheck} title="Guruh mavjud emas" description="Avval guruh yarating, keyin davomat belgilang." /></div>
      ) : studentEmpty(students) ? (
        <div className="mt-4"><EmptyState icon={LuUsers} title="Guruhda o‘quvchi yo‘q" description="O‘quvchilar bo‘limidan faol o‘quvchilarni shu guruhga biriktiring." /></div>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Keldi', value: counts.present, icon: LuCheck, tone: 'bg-emerald-50 text-emerald-600' },
              { label: 'Kechikdi', value: counts.late, icon: LuClock3, tone: 'bg-amber-50 text-amber-600' },
              { label: 'Kelmadi', value: counts.absent, icon: LuX, tone: 'bg-red-50 text-red-600' },
              { label: 'Sababli', value: counts.excused, icon: LuShieldCheck, tone: 'bg-slate-100 text-slate-600' }
            ].map((item) => (
              <div key={item.label} className="card flex items-center justify-between p-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900">{item.value}</p>
                </div>
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${item.tone}`}><item.icon className="h-5 w-5" /></span>
              </div>
            ))}
          </div>

          <div className="card mt-4 overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">O‘quvchilar ro‘yxati</h2>
                <p className="mt-0.5 text-[10px] text-slate-400">{counts.total} ta o‘quvchi · {updatedAt ? `Oxirgi saqlash: ${dateUz(updatedAt)}` : 'Hali saqlanmagan'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => markAll('present')} className="btn-light text-[11px]"><LuCheck className="h-3.5 w-3.5" />Hammasi keldi</button>
                <button type="button" onClick={() => markAll('absent')} className="btn-light text-[11px]"><LuX className="h-3.5 w-3.5" />Hammasi kelmadi</button>
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {students.map((student) => (
                <div key={student.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-electric to-sky text-[10px] font-extrabold text-white">{initials(student.fullName)}</span>
                    <div>
                      <p className="text-xs font-bold text-slate-800">{student.fullName}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">{student.phone}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 sm:flex">
                    {ATTENDANCE_STATUSES.map((status) => {
                      const active = (marks[student.id] || 'present') === status.value
                      return (
                        <button
                          key={status.value}
                          type="button"
                          onClick={() => setMarks((current) => ({ ...current, [student.id]: status.value }))}
                          className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition ${active ? status.color : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}`}
                        >
                          {status.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="relative grid h-12 w-12 place-items-center rounded-full" style={{ background: `conic-gradient(#1d6bff ${rate * 3.6}deg, #e2e8f0 0deg)` }}>
                  <div className="grid h-9 w-9 place-items-center rounded-full bg-white text-[10px] font-extrabold text-slate-900">{rate}%</div>
                </div>
                <div>
                  <p className="text-xs font-extrabold text-slate-800">Bugungi davomat darajasi</p>
                  <p className="text-[10px] text-slate-400">Keldi va kechikdi hisobga olinadi</p>
                </div>
              </div>
              <button type="button" onClick={save} disabled={saving} className="btn-primary">
                {saving ? <Spinner className="h-4 w-4" /> : <LuSave className="h-4 w-4" />}
                Saqlash
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function studentEmpty(students) {
  return Array.isArray(students) && students.length === 0
}
