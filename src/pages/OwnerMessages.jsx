import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { dateTimeUz } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Spinner } from '../components/ui.jsx'
import { useLanguage } from '../lib/language.jsx'
import { LuMessagesSquare, LuSearch, LuPhone, LuMail, LuBuilding2, LuCheck, LuSend, LuRefreshCcw } from 'react-icons/lu'

export default function OwnerMessages() {
  const { t } = useLanguage()
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [busyId, setBusyId] = useState(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/owner/messages')
      setMessages(data.messages)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return messages.filter((message) => {
      const matchFilter = filter === 'all' || message.status === filter
      const matchQuery = !term || [message.fullName, message.phone, message.telegramUsername, message.email, message.centerName, message.message]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
      return matchFilter && matchQuery
    })
  }, [messages, query, filter])

  const markAnswered = async (message) => {
    setBusyId(message.id)
    try {
      const data = await api(`/owner/messages/${message.id}`, { method: 'PATCH', body: { status: 'javob berildi' } })
      toast.success(t('Xabar holati yangilandi.'))
      setMessages((current) => current.map((item) => item.id === message.id ? data.entry : item))
    } catch (err) {
      handleError(err, false)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Muloqot"
        title="Bog‘lanish so‘rovlari"
        description="Landing sahifadagi forma orqali kelgan xabarlar. Murojaat qilgach, holatni “javob berildi”ga o‘zgartiring."
        action={<button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>}
      />

      <div className="card mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
          {[['all', 'Barchasi'], ['yangi', 'Yangi'], ['javob berildi', 'Javob berildi']].map(([value, label]) => (
            <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${filter === value ? 'bg-white text-electric shadow-sm' : 'text-slate-500'}`}>{t(label)}</button>
          ))}
        </div>
        <div className="relative w-full max-w-xs">
          <LuSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder={t('Ism, telefon yoki xabar...')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {loading ? (
        <PageLoader label="Xabarlar yuklanmoqda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={LuMessagesSquare} title="Xabar topilmadi" description="Yangi so‘rovlar kelganda shu yerda ko‘rinadi." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((message) => (
            <div key={message.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-electric"><LuMessagesSquare className="h-5 w-5" /></span>
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">{message.fullName}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">{dateTimeUz(message.createdAt)}</p>
                  </div>
                </div>
                <span className={`badge ${message.status === 'yangi' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{t(message.status === 'yangi' ? 'Yangi' : 'Javob berildi')}</span>
              </div>
              {message.centerName && <p className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-slate-600"><LuBuilding2 className="h-3.5 w-3.5 text-slate-400" />{message.centerName}</p>}
              <p className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs leading-6 text-slate-600">{message.message}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`tel:${message.phone}`} className="btn-light text-xs"><LuPhone className="h-3.5 w-3.5" />{message.phone}</a>
                {message.telegramUsername && <a href={`https://t.me/${message.telegramUsername.replace(/^@/, '')}`} target="_blank" rel="noreferrer" className="btn-light text-xs"><LuSend className="h-3.5 w-3.5" />{message.telegramUsername}</a>}
                {message.email && <a href={`mailto:${message.email}`} className="btn-light text-xs"><LuMail className="h-3.5 w-3.5" />{message.email}</a>}
                {message.status === 'yangi' && (
                  <button type="button" onClick={() => markAnswered(message)} disabled={busyId === message.id} className="btn-primary ml-auto text-xs">
                    {busyId === message.id ? <Spinner className="h-3.5 w-3.5" /> : <LuCheck className="h-3.5 w-3.5" />}
                    {t('Javob berildi')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
