import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { api, API_BASE } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Field, Modal, Spinner } from '../components/ui.jsx'
import EduCoinIcon from '../components/EduCoinIcon.jsx'
import { LuCoins, LuPackagePlus, LuPencil, LuRefreshCcw, LuShoppingBag, LuTrash2 } from 'react-icons/lu'

const EMPTY_PRODUCT = { name: '', description: '', price: '', stock: '' }

export default function CompanyStudentStore() {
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
  const imageObjectUrl = useRef('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      setData(await api('/company/student-store'))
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
      toast.error('JPG, PNG yoki WEBP rasm tanlang (3 MB gacha).')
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
    if (!editing && !imageFile) return toast.error('Mahsulot rasmini yuklang.')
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

  if (loading) return <PageLoader label="EduCoin do‘koni yuklanmoqda..." />
  if (error) return <ErrorState message={error} onRetry={load} />

  return (
    <div>
      <PageHeader
        eyebrow="O‘quvchi Mini App"
        title="EduCoin do‘koni"
        description="Mahsulotlar va EduCoin narxlarini boshqaring, o‘quvchilarning xarid so‘rovlarini ko‘rib chiqing."
        action={<div className="flex gap-2"><button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />Yangilash</button><button type="button" onClick={() => editProduct()} className="btn-primary"><LuPackagePlus className="h-4 w-4" />Mahsulot qo‘shish</button></div>}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="card flex items-center justify-between p-4"><div><p className="text-[10px] font-bold uppercase text-slate-400">Mahsulotlar</p><p className="mt-1 text-xl font-black text-slate-900">{data.products.filter((item) => item.active !== false).length}</p></div><LuShoppingBag className="h-6 w-6 text-blue-600" /></div>
        <div className="card flex items-center justify-between p-4"><div><p className="text-[10px] font-bold uppercase text-slate-400">Kutilayotgan xaridlar</p><p className="mt-1 text-xl font-black text-slate-900">{data.purchases.filter((item) => item.status === 'pending').length}</p></div><LuCoins className="h-6 w-6 text-amber-500" /></div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4"><h2 className="text-sm font-extrabold text-slate-900">Mahsulotlar</h2></div>
        {data.products.length ? <div className="divide-y divide-slate-100">{data.products.map((product) => <div key={product.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-center gap-3">{product.image && <img src={`${API_BASE}/public/student-store/photos/${encodeURIComponent(product.image)}`} alt={product.name} className="h-16 w-16 shrink-0 rounded-xl object-cover" />}<div className="min-w-0"><p className="text-sm font-extrabold text-slate-800">{product.name} <span className="ml-1 inline-flex items-center gap-1 text-xs text-amber-600">{product.price} <EduCoinIcon className="h-4 w-4 text-[9px]" /></span></p><p className="mt-1 text-xs text-slate-500">{product.description || 'Tavsif yo‘q'} · {product.stock === null ? 'Cheklanmagan' : `${product.stock} dona`}</p><p className="mt-1 text-[10px] font-bold text-slate-400">{product.active === false ? 'Yashirilgan' : 'Sotuvda'}</p></div></div><div className="flex gap-2"><button type="button" onClick={() => editProduct(product)} className="btn-light text-xs"><LuPencil className="h-3.5 w-3.5" />Tahrirlash</button>{product.active !== false && <button type="button" disabled={busy === product.id} onClick={() => removeProduct(product)} className="btn-light text-xs text-red-600"><LuTrash2 className="h-3.5 w-3.5" />Yashirish</button>}</div></div>)}</div> : <EmptyState icon={LuShoppingBag} title="Mahsulotlar yo‘q" description="Do‘konga birinchi mahsulotni qo‘shing." action={<button type="button" onClick={() => editProduct()} className="btn-primary"><LuPackagePlus className="h-4 w-4" />Mahsulot qo‘shish</button>} />}
      </div>

      <div className="card mt-4 overflow-hidden">
        <div className="border-b border-slate-100 p-4"><h2 className="text-sm font-extrabold text-slate-900">O‘quvchilar xaridlari</h2><p className="mt-1 text-[10px] text-slate-400">Bekor qilingan so‘rovdagi EduCoin o‘quvchiga qaytariladi.</p></div>
        {data.purchases.length ? <div className="divide-y divide-slate-100">{data.purchases.map((purchase) => <div key={purchase.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-extrabold">{purchase.studentName} · {purchase.productName}</p><p className="mt-1 flex items-center gap-1 text-xs text-slate-500">{purchase.price} <EduCoinIcon className="h-3.5 w-3.5 text-[8px]" /> · {new Date(purchase.createdAt).toLocaleString('uz-UZ')}</p><span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${purchase.status === 'ready' ? 'bg-emerald-100 text-emerald-700' : purchase.status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{purchase.status === 'ready' ? 'Tayyor' : purchase.status === 'cancelled' ? 'Bekor qilingan' : 'Kutilmoqda'}</span></div>{purchase.status === 'pending' && <div className="flex gap-2"><button type="button" disabled={busy === purchase.id} onClick={() => reviewPurchase(purchase, 'ready')} className="btn-primary text-xs">Tayyor</button><button type="button" disabled={busy === purchase.id} onClick={() => reviewPurchase(purchase, 'cancelled')} className="btn-light text-xs text-red-600">Bekor qilish</button></div>}</div>)}</div> : <div className="p-5 text-xs text-slate-400">Hozircha xaridlar yo‘q.</div>}
      </div>

      <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-xs leading-5 text-blue-800">
        Oylik mukofot: har bir baho, topshirilgan vazifa va kelgan dars uchun 1 EduCoin; guruhdagi 1-, 2- va 3-o‘rinlar uchun 5/3/1 ta qo‘shimcha coin har oyning boshida beriladi.
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Mahsulotni tahrirlash' : 'Yangi mahsulot'}>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Mahsulot nomi"><input className="input" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required minLength={2} maxLength={80} /></Field>
          <Field label="Mahsulot rasmi" hint="JPG, PNG yoki WEBP, 3 MB gacha">
            <input type="file" accept="image/jpeg,image/png,image/webp" className="input h-auto py-2" onChange={chooseImage} required={!editing?.image && !imageFile} />
          </Field>
          {imagePreview && <img src={imagePreview} alt="Mahsulot ko‘rinishi" className="h-36 w-36 rounded-2xl border border-slate-200 object-cover" />}
          <Field label="Tavsif"><textarea className="input min-h-[76px] resize-y" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} maxLength={300} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Narxi (EduCoin)"><input type="number" className="input" min="1" max="1000000" step="1" value={form.price} onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))} required /></Field>
            <Field label="Qoldiq soni" hint="Bo‘sh qoldirilsa, cheklanmagan"><input type="number" className="input" min="0" step="1" value={form.stock} onChange={(event) => setForm((current) => ({ ...current, stock: event.target.value }))} /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setOpen(false)} className="btn-light">Bekor qilish</button><button type="submit" disabled={saving} className="btn-primary">{saving ? <Spinner className="h-4 w-4" /> : null}Saqlash</button></div>
        </form>
      </Modal>
    </div>
  )
}
