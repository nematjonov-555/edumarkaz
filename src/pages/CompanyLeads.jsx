import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { LEAD_STATUSES, money, dateTimeUz, initials } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Modal, Field, Spinner, ConfirmDialog, StatusBadge, ButtonSelect } from '../components/ui.jsx'
import MoneyInput from '../components/MoneyInput.jsx'
import {
  LuTarget, LuPlus, LuSearch, LuPencil, LuTrash2, LuPhone, LuArrowRight, LuCircleCheck,
  LuRefreshCcw, LuUserPlus, LuFilter, LuHandshake, LuTrendingUp, LuSparkles
} from 'react-icons/lu'

const SOURCES = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'tavsiya', label: 'Tavsiya' },
  { value: 'ko\'cha', label: "Ko'cha / banner" },
  { value: 'sayt', label: 'Sayt' },
  { value: 'boshqa', label: 'Boshqa' }
]

const emptyForm = {
  fullName: '',
  phone: '',
  source: 'instagram',
  campaign: '',
  status: 'yangi',
  note: '',
  assignedTo: ''
}

export default function CompanyLeads() {
  const { t } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const role = account?.user?.role
  const canManage = ['boshliq', 'menejer'].includes(role)

  const [leads, setLeads] = useState([])
  const [team, setTeam] = useState([])
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [remove, setRemove] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [convert, setConvert] = useState(null)
  const [convertForm, setConvertForm] = useState({ groupId: '', monthlyFee: '' })
  const [converting, setConverting] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [leadData, groupData] = await Promise.all([
        api('/company/leads'),
        api('/company/groups')
      ])
      setLeads(leadData.leads)
      setTeam(leadData.team)
      setGroups(groupData.groups)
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
    return leads.filter((lead) => {
      const matchStatus = status === 'all' || lead.status === status
      const matchQuery = !term || [lead.fullName, lead.phone, lead.assignedName, lead.campaign, lead.note]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
      return matchStatus && matchQuery
    })
  }, [leads, query, status])

  const funnel = useMemo(() => LEAD_STATUSES.map((item) => ({
    ...item,
    count: leads.filter((lead) => lead.status === item.value).length
  })), [leads])

  const conversion = leads.length ? Math.round((leads.filter((l) => l.status === 'yozildi').length / leads.length) * 100) : 0

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, assignedTo: account?.user?.id || '' })
    setFormOpen(true)
  }

  const openEdit = (lead) => {
    setEditing(lead)
    setForm({
      fullName: lead.fullName || '',
      phone: lead.phone || '',
      source: lead.source || 'boshqa',
      campaign: lead.campaign || '',
      status: lead.status || 'yangi',
      note: lead.note || '',
      assignedTo: lead.assignedTo || ''
    })
    setFormOpen(true)
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    if (form.fullName.trim().length < 3) return toast.error(t("Lid ismini to‘liq kiriting."))
    if (!form.phone.trim()) return toast.error(t('Telefon raqamini kiriting.'))
    setSaving(true)
    try {
      const data = editing
        ? await api(`/company/leads/${editing.id}`, { method: 'PATCH', body: form })
        : await api('/company/leads', { method: 'POST', body: form })
      toast.success(data.message)
      setFormOpen(false)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving(false)
    }
  }

  const quickStatus = async (lead, nextStatus) => {
    try {
      const data = await api(`/company/leads/${lead.id}`, { method: 'PATCH', body: { status: nextStatus } })
      toast.success(data.message)
      setLeads((current) => current.map((item) => item.id === lead.id ? { ...item, ...data.lead } : item))
    } catch (err) {
      handleError(err, false)
    }
  }

  const openConvert = (lead) => {
    setConvert(lead)
    setConvertForm({ groupId: groups[0]?.id || '', monthlyFee: groups[0]?.monthlyFee ?? '' })
  }

  const submitConvert = async () => {
    setConverting(true)
    try {
      const data = await api(`/company/leads/${convert.id}/convert`, {
        method: 'POST',
        body: { groupId: convertForm.groupId || null, monthlyFee: Number(convertForm.monthlyFee || 0) }
      })
      toast.success(data.message)
      setConvert(null)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setConverting(false)
    }
  }

  const confirmRemove = async () => {
    setRemoving(true)
    try {
      const data = await api(`/company/leads/${remove.id}`, { method: 'DELETE' })
      toast.success(data.message)
      setRemove(null)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="CRM"
        title="Lidlar va murojaatlar"
        description="Instagram, Telegram, tavsiya va boshqa manbalardan kelgan lidlarni kuzating. “O‘quvchi bo‘ldi” bosqichida bir tugma bilan kartaga aylantiring."
        action={
          <div className="flex gap-2">
            <button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>
            <button type="button" onClick={openCreate} className="btn-primary"><LuPlus className="h-4 w-4" />{t('Yangi lid')}</button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {funnel.slice(0, 4).map((item) => (
          <div key={item.value} className="card p-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{t(item.label)}</p>
              <span className={`h-2 w-2 rounded-full ${item.value === 'yangi' ? 'bg-sky-500' : item.value === 'aloqa' ? 'bg-blue-500' : item.value === 'sinov' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-slate-900">{item.count}</p>
            <p className="mt-0.5 text-[10px] text-slate-400">{leads.length ? Math.round((item.count / leads.length) * 100) : 0}% {t('ulushi')}</p>
          </div>
        ))}
      </div>

      <div className="card mt-4 p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <LuSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder={t('Ism, telefon yoki mas’ul...')} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <ButtonSelect className="sm:max-w-[210px]" value={status} onChange={(event) => setStatus(event.target.value)} options={[{ value: 'all', label: 'Barcha bosqichlar' }, ...LEAD_STATUSES]} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400"><LuFilter className="h-3 w-3" />{t('Konversiya')}:</span>
          <span className="badge bg-blue-50 text-electric">{conversion}%</span>
          <span className="text-[10px] text-slate-400">· {leads.filter((l) => l.status === 'yozildi').length} {t('ta lid o‘quvchiga aylandi')}</span>
        </div>
      </div>

      {loading ? (
        <PageLoader label="Lidlar yuklanmoqda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={LuTarget} title="Lid topilmadi" description={leads.length ? "Filtrlarni o‘zgartirib ko‘ring." : "Birinchi murojaatni lid sifatida qo‘shing."} action={!leads.length ? <button type="button" onClick={openCreate} className="btn-primary"><LuPlus className="h-4 w-4" />{t('Yangi lid')}</button> : null} />
        </div>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((lead) => {
            const canEdit = canManage || lead.assignedTo === account?.user?.id
            return (
              <div key={lead.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-electric to-sky text-[10px] font-extrabold text-white">{initials(lead.fullName)}</span>
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">{lead.fullName}</p>
                      <a href={`tel:${lead.phone}`} className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-electric"><LuPhone className="h-3 w-3" />{lead.phone}</a>
                    </div>
                  </div>
                  <StatusBadge status={lead.status} map={Object.fromEntries(LEAD_STATUSES.map((s) => [s.value, s]))} />
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {LEAD_STATUSES.filter((s) => s.value !== lead.status && s.value !== 'yozildi').map((s) => (
                    <button key={s.value} type="button" onClick={() => quickStatus(lead, s.value)} className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[9px] font-bold text-slate-500 transition hover:border-electric/30 hover:text-electric">{t(s.label)}</button>
                  ))}
                </div>

                {lead.note && <p className="mt-3 line-clamp-2 rounded-lg bg-slate-50 p-2.5 text-[11px] leading-5 text-slate-500">{lead.note}</p>}
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
                  <span>{t('Manba')}: {t(SOURCES.find((s) => s.value === lead.source)?.label || lead.source)}</span>
                  {lead.campaign && <span>{t('Kampaniya')}: {lead.campaign}</span>}
                  {lead.trialDate && <span>{t('Sinov darsi')}: {lead.trialDate}</span>}
                  <span>{t('Mas’ul')}: {lead.assignedName}</span>
                  <span>{dateTimeUz(lead.createdAt)}</span>
                </div>

                <div className="mt-4 flex gap-1.5 border-t border-slate-100 pt-3">
                  {canEdit && <button type="button" onClick={() => openEdit(lead)} className="btn-light flex-1 text-[11px]"><LuPencil className="h-3.5 w-3.5" />{t('Tahrirlash')}</button>}
                  {canManage && lead.status !== 'yozildi' && (
                    <button type="button" onClick={() => openConvert(lead)} className="btn-primary flex-1 text-[11px]"><LuUserPlus className="h-3.5 w-3.5" />{t('O‘quvchiga')}</button>
                  )}
                  {canManage && (
                    <button type="button" onClick={() => setRemove(lead)} className="btn-danger px-2.5"><LuTrash2 className="h-3.5 w-3.5" /></button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Lidni tahrirlash' : 'Yangi lid qo‘shish'}
        description="Mas’ul xodim tanlansa, lid uning ish ro‘yxatida ko‘rinadi."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setFormOpen(false)}>{t('Bekor qilish')}</button>
            <button type="submit" form="lead-form" disabled={saving} className="btn-primary">
              {saving ? <Spinner className="h-4 w-4" /> : <LuPlus className="h-4 w-4" />}
              {editing ? t('Saqlash') : t('Qo‘shish')}
            </button>
          </>
        }
      >
        <form id="lead-form" onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label="Lid ismi *"><input className="input" value={form.fullName} onChange={set('fullName')} required /></Field>
          <Field label="Telefon *"><input className="input" placeholder="+998 90 000 00 00" value={form.phone} onChange={set('phone')} required /></Field>
          <Field label="Manba">
            <ButtonSelect value={form.source} onChange={set('source')} options={SOURCES} />
          </Field>
          <Field label="Reklama kampaniyasi">
            <input className="input" maxLength={100} placeholder={t('Masalan: Yozgi IELTS kursi')} value={form.campaign} onChange={set('campaign')} />
          </Field>
          <Field label="Bosqich">
            <ButtonSelect value={form.status} onChange={set('status')} options={LEAD_STATUSES} />
          </Field>
          <Field label="Mas’ul xodim">
            <ButtonSelect value={form.assignedTo} onChange={set('assignedTo')} options={[{ value: '', label: 'O‘zim' }, ...team.map((member) => ({ value: member.id, label: member.fullName }))]} />
          </Field>
          <Field label="Izoh" className="sm:col-span-2"><textarea className="input min-h-[90px] resize-y" placeholder={t('Qiziqish, byudjet, qo‘ng‘iroq natijasi...')} value={form.note} onChange={set('note')} /></Field>
        </form>
      </Modal>

      <Modal
        open={Boolean(convert)}
        onClose={() => setConvert(null)}
        title="Lidni o‘quvchiga aylantirish"
        description={`${convert?.fullName || ''}${t(' uchun o‘quvchi kartasi yaratiladi. Guruh va oylik to‘lovni tanlang.')}`}
        size="md"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setConvert(null)}>{t('Bekor qilish')}</button>
            <button type="button" onClick={submitConvert} disabled={converting} className="btn-primary">
              {converting ? <Spinner className="h-4 w-4" /> : <LuArrowRight className="h-4 w-4" />}
              {t('O‘quvchiga aylantirish')}
            </button>
          </>
        }
      >
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] font-semibold text-emerald-700"><LuCircleCheck className="mb-1 inline h-4 w-4" /> {t('Telefon va izoh o‘quvchi kartasiga ko‘chiriladi.')}</div>
        <div className="mt-4 grid gap-3">
          <Field label="Guruh">
            <ButtonSelect value={convertForm.groupId} onChange={(event) => {
              const group = groups.find((item) => item.id === event.target.value)
              setConvertForm({ groupId: event.target.value, monthlyFee: group?.monthlyFee ?? '' })
            }} options={[{ value: '', label: 'Guruhsiz' }, ...groups.map((group) => ({ value: group.id, label: `${group.name} · ${money(group.monthlyFee)}` }))]} />
          </Field>
          <Field label="Oylik to‘lov (so‘m)"><MoneyInput className="input" value={convertForm.monthlyFee} onValueChange={(value) => setConvertForm((current) => ({ ...current, monthlyFee: value }))} /></Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(remove)}
        onClose={() => setRemove(null)}
        onConfirm={confirmRemove}
        loading={removing}
        title="Lidni o‘chirish"
        description={`${remove?.fullName || ''} lid ro‘yxatidan yashiriladi.`}
        confirmText="O‘chirish"
      />
    </div>
  )
}
