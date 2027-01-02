import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { daysLabel, money } from '../lib/format.js'
import { useLanguage } from '../lib/language.jsx'
import { EmptyState, ErrorState, PageHeader, PageLoader } from '../components/ui.jsx'
import { LuClock3, LuMapPin, LuPlus, LuUserRound, LuUsers } from 'react-icons/lu'

export default function CompanyIndividual() {
  const { t } = useLanguage()
  const [groups, setGroups] = useState([])
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [groupData, studentData] = await Promise.all([
        api('/company/groups'),
        api('/company/students')
      ])
      setGroups(groupData.groups || [])
      setStudents(studentData.students || [])
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const individualGroups = useMemo(() => groups
    .filter((group) => group.status !== 'yakunlangan' && Number(group.capacity) === 1)
    .map((group) => ({
      ...group,
      enrolled: students.filter((student) => (student.groupIds || [student.groupId]).includes(group.id))
    })), [groups, students])

  return (
    <div>
      <PageHeader
        title="Individual darslar"
        description="Sig‘imi bitta o‘quvchiga belgilangan guruhlar shu yerda alohida ko‘rinadi."
        action={
          <Link to="/panel/guruhlar?individual=1" className="btn-primary">
            <LuPlus className="h-4 w-4" />
            {t('Individual dars qo‘shish')}
          </Link>
        }
      />

      {loading ? (
        <PageLoader label={t('Individual darslar yuklanmoqda...')} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : individualGroups.length === 0 ? (
        <EmptyState
          icon={LuUserRound}
          title="Individual darslar hali yo‘q"
          description="Bitta o‘quvchi sig‘imli guruh yarating. Dars jadvali, davomat va to‘lovlar odatdagi bo‘limlarda yuritiladi."
          action={
            <Link to="/panel/guruhlar?individual=1" className="btn-primary">
              <LuPlus className="h-4 w-4" />
              {t('Birinchi individual darsni yaratish')}
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {individualGroups.map((group) => (
            <article key={group.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-extrabold text-violet-700">
                    <LuUserRound className="h-3 w-3" aria-hidden="true" />
                    {t('Yakka tartib')}
                  </span>
                  <h2 className="mt-2 truncate text-base font-extrabold text-slate-900">{group.name}</h2>
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">{group.course}</p>
                </div>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700"><LuUsers className="h-5 w-5" aria-hidden="true" /></span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <p className="text-slate-400">{t('O‘qituvchi')}</p>
                  <p className="mt-0.5 truncate font-bold text-slate-700">{group.teacherName || t('Tayinlanmagan')}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <p className="text-slate-400">{t('Oylik to‘lov')}</p>
                  <p className="mt-0.5 font-bold text-slate-700">{money(group.monthlyFee)}</p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                <span className="flex items-center gap-1.5"><LuClock3 className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />{group.time || '—'}</span>
                {group.room && <span className="flex items-center gap-1.5"><LuMapPin className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />{group.room}</span>}
              </div>
              <p className="mt-2 text-[10px] font-semibold text-slate-400">{daysLabel(group.days)}</p>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-[10px] font-bold text-slate-400">{t('O‘quvchi')}</p>
                {group.enrolled.length ? group.enrolled.map((student) => (
                  <p key={student.id} className="mt-1 truncate text-sm font-bold text-slate-800">{student.fullName}</p>
                )) : <p className="mt-1 text-xs text-slate-500">{t('Hali o‘quvchi biriktirilmagan')}</p>}
              </div>

              <Link to={`/panel/guruhlar?edit=${encodeURIComponent(group.id)}`} className="btn-light mt-4 w-full text-xs">
                {t('Darsni boshqarish')}
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
