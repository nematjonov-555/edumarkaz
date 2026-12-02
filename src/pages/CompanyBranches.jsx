import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { EmptyState, ErrorState, Field, PageHeader, PageLoader, ConfirmDialog, CredentialModal } from '../components/ui.jsx'
import { LuBuilding2, LuMapPin, LuPhone, LuPlus, LuTrash2 } from 'react-icons/lu'

function makePassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint32Array(10))
  const password = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
  return `Edu-${password}7`
}

const emptyForm = () => ({ name: '', address: '', phone: '', adminFullName: '', adminPhone: '', adminLogin: '', adminPassword: makePassword() })

export default function CompanyBranches() {
  const { t } = useLanguage()
  const [branches, setBranches] = useState([])
  const [maxBranches, setMaxBranches] = useState(0)
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [credentials, setCredentials] = useState(null)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await api('/company/branches')
      setBranches(result.branches)
      setMaxBranches(Number(result.maxBranches || 0))
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const createBranch = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await api('/company/branches', { method: 'POST', body: form })
      toast.success(result.message)
      setCredentials(result.credentials)
      setForm(emptyForm())
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving(false)
    }
  }

  const removeBranch = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const result = await api(`/company/branches/${encodeURIComponent(deleteTarget.id)}`, { method: 'DELETE' })
      toast.success(result.message)
      setDeleteTarget(null)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <PageLoader label="Filiallar yuklanmoqda..." />
  if (error) return <ErrorState message={error} onRetry={load} />

  const hasRoom = !maxBranches || branches.length < maxBranches

  return (
    <div>
      <PageHeader
        eyebrow="Markaz boshqaruvi"
        title="Filiallar"
        description="Markazingizning filiallarini boshqaring. Tarif limiti filiallar sonini avtomatik cheklaydi."
        action={<span className="badge bg-blue-50 text-electric">{branches.length}/{maxBranches || '∞'} {t('filial')}</span>}
      />

      <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
        <form onSubmit={createBranch} className="card h-fit space-y-3 p-5">
          <div className="mb-1 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-electric"><LuPlus className="h-4 w-4" /></span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">{t('Yangi filial')}</h2>
              <p className="text-[10px] text-slate-400">{t(hasRoom ? 'Filial ma’lumotlarini kiriting.' : 'Tarifdagi filial limiti to‘ldi.')}</p>
            </div>
          </div>
          <Field label="Filial nomi">
            <input className="input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={t('Masalan: Chilonzor filiali')} required disabled={!hasRoom} />
          </Field>
          <Field label="Manzil">
            <input className="input" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} placeholder={t('Manzil')} disabled={!hasRoom} />
          </Field>
          <Field label="Telefon">
            <input className="input" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+998 90 123 45 67" disabled={!hasRoom} />
          </Field>
          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-500">{t('Filial administratori')}</p>
            <div className="space-y-3">
              <Field label="F.I.Sh.">
                <input className="input" value={form.adminFullName} onChange={(event) => setForm({ ...form, adminFullName: event.target.value })} required disabled={!hasRoom} />
              </Field>
              <Field label="Login">
                <input className="input" autoComplete="off" value={form.adminLogin} onChange={(event) => setForm({ ...form, adminLogin: event.target.value })} required disabled={!hasRoom} />
              </Field>
              <Field label="Telefon (ixtiyoriy)">
                <input className="input" value={form.adminPhone} onChange={(event) => setForm({ ...form, adminPhone: event.target.value })} placeholder="+998 90 123 45 67" disabled={!hasRoom} />
              </Field>
              <Field label="Vaqtinchalik parol" hint="Parol kamida 8 belgi, harf va raqamdan iborat bo‘lsin.">
                <input className="input" autoComplete="new-password" value={form.adminPassword} onChange={(event) => setForm({ ...form, adminPassword: event.target.value })} required disabled={!hasRoom} />
              </Field>
            </div>
          </div>
          {!hasRoom && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">{t('Yangi filial qo‘shish uchun tarif limitini oshiring yoki mavjud filialni o‘chiring.')}</p>}
          <button type="submit" className="btn-primary w-full" disabled={saving || !hasRoom}>
            <LuPlus className="h-4 w-4" />{saving ? t('Saqlanmoqda...') : t('Filial yaratish')}
          </button>
        </form>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">{t('Faol filiallar')}</h2>
              <p className="mt-1 text-[10px] text-slate-400">{t(maxBranches ? 'Tarif limiti:' : 'Tarifda filiallar soni cheklanmagan')} {maxBranches ? `${maxBranches} ${t('ta')}` : ''}</p>
            </div>
            <LuBuilding2 className="h-5 w-5 text-slate-300" />
          </div>
          {branches.length === 0 ? (
            <EmptyState icon={LuBuilding2} title="Filiallar hali yo‘q" description="Yangi filial yaratish uchun chapdagi formadan foydalaning." />
          ) : (
            <div className="space-y-2">
              {branches.map((branch) => (
                <div key={branch.id} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-electric"><LuBuilding2 className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-800">{branch.name}</p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
                      {branch.address && <span className="inline-flex items-center gap-1"><LuMapPin className="h-3 w-3" />{branch.address}</span>}
                      {branch.phone && <span className="inline-flex items-center gap-1"><LuPhone className="h-3 w-3" />{branch.phone}</span>}
                    </div>
                    {branch.adminName && <p className="mt-2 text-[10px] font-semibold text-slate-500">{t('Administrator')}: {branch.adminName} · @{branch.adminLogin}</p>}
                  </div>
                  <button type="button" onClick={() => setDeleteTarget(branch)} aria-label={`${branch.name}${t(' filialini o‘chirish')}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600">
                    <LuTrash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeBranch}
        title="Filialni o‘chirish"
        description={deleteTarget ? `${deleteTarget.name}${t(' filialini ro‘yxatdan o‘chirmoqchimisiz?')}` : ''}
        loading={deleting}
      />
      <CredentialModal open={Boolean(credentials)} onClose={() => setCredentials(null)} credentials={credentials} />
    </div>
  )
}
