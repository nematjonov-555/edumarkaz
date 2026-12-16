import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api, API_BASE } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { dateTimeUz } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Field, Modal, Spinner } from '../components/ui.jsx'
import EduCoinIcon from '../components/EduCoinIcon.jsx'
import { LuCoins, LuImagePlus, LuPackagePlus, LuPencil, LuRefreshCcw, LuSave, LuSettings2, LuShoppingBag, LuTrash2, LuUpload } from 'react-icons/lu'
import { ACHIEVEMENT_LIST, DEFAULT_EDUCOIN_VALUES } from '../lib/achievements.jsx'

const EMPTY_PRODUCT = { name: '', description: '', price: '', stock: '' }

export default function CompanyStudentStore() {
  const { t } = useLanguage()
  const [data, setData] = useState({ products: [], purchases: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_PRODUCT)
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [rules, setRules] = useState(null)
  const [savingRules, setSavingRules] = useState(false)
  const imageObjectUrl = useRef('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [storeData, ruleData] = await Promise.all([
        api('/company/student-store'),
        api('/company/educoin-rules')
      ])
      setData(storeData)
      setRules(ruleData.rules)
    } catch (requestError) {
      setError(handleError(requestError, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const editProduct = (product = null) => {
    setEditing(product)
    setForm(product
      ? { name: product.name, description: product.description || '', price: String(product.price), stock: product.stock === null ? '' : String(product.stock) }
      : EMPTY_PRODUCT)
    if (imageObjectUrl.current) URL.revokeObjectURL(imageObjectUrl.current)
    imageObjectUrl.current = ''
    setImageFile(null)
    setImagePreview(product?.image
      ? `${API_BASE}/public/student-store/photos/${encodeURIComponent(product.image)}`
      : '')
    setOpen(true)
  }

  const chooseImage = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) {
      toast.error(t('JPG, PNG yoki WEBP rasm tanlang (3 MB gacha).'))
      return
    }
    if (imageObjectUrl.current) URL.revokeObjectURL(imageObjectUrl.current)
    imageObjectUrl.current = URL.createObjectURL(file)
    setImagePreview(imageObjectUrl.current)
    setImageFile(file)
  }

  useEffect(() => () => {
    if (imageObjectUrl.current) URL.revokeObjectURL(imageObjectUrl.current)
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    if (!editing && !imageFile) return toast.error(t('Mahsulot rasmini yuklang.'))
    setSaving(true)
    try {
      const body = new FormData()
      body.append('name', form.name)
      body.append('description', form.description)
      body.append('price', form.price)
      body.append('stock', form.stock)
      if (imageFile) body.append('photo', imageFile)
      const result = editing
        ? await api(`/company/student-store/products/${editing.id}`, { method: 'PATCH', body, isForm: true })
        : await api('/company/student-store/products', { method: 'POST', body, isForm: true })
      toast.success(result.message)
      setOpen(false)
      if (imageObjectUrl.current) URL.revokeObjectURL(imageObjectUrl.current)
      imageObjectUrl.current = ''
      setImageFile(null)
      await load()
    } catch (requestError) {
      handleError(requestError, false)
    } finally {
      setSaving(false)
    }
  }

  const removeProduct = async (product) => {
    setBusy(product.id)
    try {
      const result = await api(`/company/student-store/products/${product.id}`, { method: 'DELETE' })
      toast.success(result.message)
      await load()
    } catch (requestError) {
      handleError(requestError, false)
    } finally {
      setBusy('')
    }
  }

  const reviewPurchase = async (purchase, status) => {
    setBusy(purchase.id)
    try {
      const result = await api(`/company/student-store/purchases/${purchase.id}`, { method: 'PATCH', body: { status } })
      toast.success(result.message)
      await load()
    } catch (requestError) {
      handleError(requestError, false)
    } finally {
      setBusy('')
    }
  }

  const setRuleValue = (key, value, achievementId = '') => {
    setRules((current) => {
      if (!current) return current
      if (achievementId) {
        return { ...current, achievements: { ...current.achievements, [achievementId]: value } }
      }
      return { ...current, [key]: value }
    })
  }

  const saveRules = async () => {
    if (!rules) return
    setSavingRules(true)
    try {
      const result = await api('/company/educoin-rules', { method: 'PATCH', body: rules })
      setRules(result.rules)
      toast.success(result.message)
    } catch (requestError) {
      handleError(requestError, false)
    } finally {
      setSavingRules(false)
    }
  }

  if (loading) return <PageLoader label={t('EduCoin do‘koni yuklanmoqda...')} />
  if (error) return <ErrorState message={error} onRetry={load} />

  return (
    <div>
      <PageHeader
        eyebrow={t('O‘quvchi Mini App')}
        title={t('EduCoin do‘koni')}
        description={t('Mahsulotlar va EduCoin narxlarini boshqaring, o‘quvchilarning xarid so‘rovlarini ko‘rib chiqing.')}
        action={<div className="flex gap-2"><button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button><button type="button" onClick={() => editProduct()} className="btn-primary"><LuPackagePlus className="h-4 w-4" />{t('Mahsulot qo‘shish')}</button></div>}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="card flex items-center justify-between p-4"><div><p className="text-[10px] font-bold uppercase text-slate-400">{t('Mahsulotlar')}</p><p className="mt-1 text-xl font-black text-slate-900">{data.products.filter((item) => item.active !== false).length}</p></div><LuShoppingBag className="h-6 w-6 text-blue-600" /></div>
        <div className="card flex items-center justify-between p-4"><div><p className="text-[10px] font-bold uppercase text-slate-400">{t('Kutilayotgan xaridlar')}</p><p className="mt-1 text-xl font-black text-slate-900">{data.purchases.filter((item) => item.status === 'pending').length}</p></div><LuCoins className="h-6 w-6 text-amber-500" /></div>
      </div>

      {rules && (
        <div className="card mb-4 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><LuSettings2 className="h-4 w-4 text-amber-600" />{t('EduCoin mukofot qiymatlari')}</h2>
              <p className="mt-1 text-[10px] leading-5 text-slate-400">{t('Baho, davomat, uy vazifasi, reyting va har bir nishon uchun beriladigan EduCoin miqdorini markaz o‘zi belgilaydi.')}</p>
              <p className="mt-1 text-[10px] leading-5 text-amber-600">{t('EduCoin faqat 9 va 10 baholar uchun beriladi.')}</p>
            </div>
            <button type="button" disabled={savingRules} onClick={saveRules} className="btn-primary text-xs">{savingRules ? <Spinner className="h-3.5 w-3.5" /> : <LuSave className="h-3.5 w-3.5" />}{t('Saqlash')}</button>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['grade', '9-10 baho uchun'],
              ['homework', 'Uy vazifasi'],
              ['attendance', 'Davomat'],
              ['rankFirst', '1-o‘rin'],
              ['rankSecond', '2-o‘rin'],
              ['rankThird', '3-o‘rin']
            ].map(([key, label]) => (
              <label key={key} className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                <span className="block text-[9px] font-extrabold uppercase tracking-wide text-slate-400">{t(label)}</span>
                <input type="number" min="0" max="10000" step="1" value={rules[key] ?? DEFAULT_EDUCOIN_VALUES[key]} onChange={(event) => setRuleValue(key, event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-black text-slate-800 outline-none focus:border-blue-400" />
              </label>
            ))}
          </div>
          <details className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
            <summary className="cursor-pointer text-xs font-extrabold text-slate-700">{t('Nishonlar uchun mukofotlar')} ({ACHIEVEMENT_LIST.length})</summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {ACHIEVEMENT_LIST.map((achievement) => (
                <label key={achievement.id} className="flex items-center gap-2 rounded-lg border border-white bg-white p-2">
                  <span className="min-w-0 flex-1 truncate text-[10px] font-bold text-slate-600">{t(achievement.title)}</span>
                  <input type="number" min="0" max="10000" step="1" value={rules.achievements?.[achievement.id] ?? 0} onChange={(event) => setRuleValue('', event.target.value, achievement.id)} className="w-16 rounded-md border border-slate-200 px-1.5 py-1 text-xs font-black text-amber-700 outline-none focus:border-amber-400" />
                </label>
              ))}
            </div>
          </details>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4"><h2 className="text-sm font-extrabold text-slate-900">{t('Mahsulotlar')}</h2></div>
        {data.products.length ? <div className="divide-y divide-slate-100">{data.products.map((product) => <div key={product.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-center gap-3">{product.image && <img src={`${API_BASE}/public/student-store/photos/${encodeURIComponent(product.image)}`} alt={product.name} className="h-16 w-16 shrink-0 rounded-xl object-cover" />}<div className="min-w-0"><p className="text-sm font-extrabold text-slate-800">{product.name} <span className="ml-1 inline-flex items-center gap-1 text-xs text-amber-600">{product.price} <EduCoinIcon className="h-4 w-4 text-[9px]" /></span></p><p className="mt-1 text-xs text-slate-500">{product.description || t('Tavsif yo‘q')} · {product.stock === null ? t('Cheklanmagan') : `${product.stock} ${t('dona')}`}</p><p className="mt-1 text-[10px] font-bold text-slate-400">{t(product.active === false ? 'Yashirilgan' : 'Sotuvda')}</p></div></div><div className="flex gap-2"><button type="button" onClick={() => editProduct(product)} className="btn-light text-xs"><LuPencil className="h-3.5 w-3.5" />{t('Tahrirlash')}</button>{product.active !== false && <button type="button" disabled={busy === product.id} onClick={() => removeProduct(product)} className="btn-light text-xs text-red-600"><LuTrash2 className="h-3.5 w-3.5" />{t('Yashirish')}</button>}</div></div>)}</div> : <EmptyState icon={LuShoppingBag} title={t('Mahsulotlar yo‘q')} description={t('Do‘konga birinchi mahsulotni qo‘shing.')} action={<button type="button" onClick={() => editProduct()} className="btn-primary"><LuPackagePlus className="h-4 w-4" />{t('Mahsulot qo‘shish')}</button>} />}
      </div>

      <div className="card mt-4 overflow-hidden">
        <div className="border-b border-slate-100 p-4"><h2 className="text-sm font-extrabold text-slate-900">{t('O‘quvchilar xaridlari')}</h2><p className="mt-1 text-[10px] text-slate-400">{t('Bekor qilingan so‘rovdagi EduCoin o‘quvchiga qaytariladi.')}</p></div>
        {data.purchases.length ? <div className="divide-y divide-slate-100">{data.purchases.map((purchase) => <div key={purchase.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-extrabold">{purchase.studentName} · {purchase.productName}</p><p className="mt-1 flex items-center gap-1 text-xs text-slate-500">{purchase.price} <EduCoinIcon className="h-3.5 w-3.5 text-[8px]" /> · {dateTimeUz(purchase.createdAt)}</p><span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${purchase.status === 'ready' ? 'bg-emerald-100 text-emerald-700' : purchase.status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{t(purchase.status === 'ready' ? 'Tayyor' : purchase.status === 'cancelled' ? 'Bekor qilingan' : 'Kutilmoqda')}</span></div>{purchase.status === 'pending' && <div className="flex gap-2"><button type="button" disabled={busy === purchase.id} onClick={() => reviewPurchase(purchase, 'ready')} className="btn-primary text-xs">{t('Tayyor')}</button><button type="button" disabled={busy === purchase.id} onClick={() => reviewPurchase(purchase, 'cancelled')} className="btn-light text-xs text-red-600">{t('Bekor qilish')}</button></div>}</div>)}</div> : <div className="p-5 text-xs text-slate-400">{t('Hozircha xaridlar yo‘q.')}</div>}
      </div>

      <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-xs leading-5 text-blue-800">
        {t('Oylik mukofot: har bir baho, topshirilgan vazifa va kelgan dars uchun belgilangan miqdorda EduCoin; guruhdagi 1-, 2- va 3-o‘rinlar uchun alohida qo‘shimcha coin har oyning boshida beriladi. Nishonlar ochilganda ularning mukofoti ham avtomatik qo‘shiladi.')}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t(editing ? 'Mahsulotni tahrirlash' : 'Yangi mahsulot')}>
        <form onSubmit={submit} className="space-y-3">
          <Field label={t('Mahsulot nomi')}><input className="input" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required minLength={2} maxLength={80} /></Field>
          <Field label={t('Mahsulot rasmi')} hint={t('JPG, PNG yoki WEBP, 3 MB gacha')}>
            <label htmlFor="student-store-image" className="group flex cursor-pointer items-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-4 transition hover:border-electric/50 hover:bg-blue-50/60">
              <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white text-electric">
                <LuImagePlus className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-extrabold text-slate-800">{imageFile?.name || (editing?.image ? t('Joriy rasm saqlanadi') : t('Rasmni tanlang yoki shu yerga yuklang'))}</span>
                <span className="mt-1 block text-[10px] leading-4 text-slate-500">{t('JPG, PNG yoki WEBP, 3 MB gacha')}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-600 shadow-sm transition group-hover:border-electric/30 group-hover:text-electric">
                <LuUpload className="h-3.5 w-3.5" />{t('Fayl tanlash')}
              </span>
            </label>
            <input id="student-store-image" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={chooseImage} />
          </Field>
          {imagePreview && <img src={imagePreview} alt={t('Mahsulot ko‘rinishi')} className="h-36 w-36 rounded-2xl border border-slate-200 object-cover" />}
          <Field label={t('Tavsif')}><textarea className="input min-h-[76px] resize-y" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} maxLength={300} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Narxi (EduCoin)')}><input type="number" className="input" min="1" max="1000000" step="1" value={form.price} onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))} required /></Field>
            <Field label={t('Qoldiq soni')} hint={t('Bo‘sh qoldirilsa, cheklanmagan')}><input type="number" className="input" min="0" step="1" value={form.stock} onChange={(event) => setForm((current) => ({ ...current, stock: event.target.value }))} /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setOpen(false)} className="btn-light">{t('Bekor qilish')}</button><button type="submit" disabled={saving} className="btn-primary">{saving ? <Spinner className="h-4 w-4" /> : null}{t('Saqlash')}</button></div>
        </form>
      </Modal>
    </div>
  )
}
