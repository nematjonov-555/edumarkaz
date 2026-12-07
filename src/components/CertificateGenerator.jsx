import { useEffect, useRef, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api, API_BASE } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { ConfirmDialog } from './ui.jsx'
import { LuDownload, LuImage, LuLoaderCircle, LuPrinter, LuQrCode, LuSave, LuTrash2 } from 'react-icons/lu'

const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result || ''))
  reader.onerror = () => reject(new Error('Fayl o‘qilmadi.'))
  reader.readAsDataURL(file)
})

const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new Image()
  image.onload = () => resolve(image)
  image.onerror = () => reject(new Error('Shablon ochilmadi.'))
  image.src = src
})

const renderPdfToDataUrl = async (file) => {
  if (!window.pdfjsLib) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'
      script.async = true
      script.onload = resolve
      script.onerror = () => reject(new Error('PDF o‘qish kutubxonasi yuklanmadi.'))
      document.head.appendChild(script)
    })
  }
  const pdfjs = window.pdfjsLib
  if (pdfjs?.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const doc = await pdfjs.getDocument({ data: bytes }).promise
  const page = await doc.getPage(1)
  const viewport = page.getViewport({ scale: 2 })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  const ctx = canvas.getContext('2d')
  await page.render({ canvasContext: ctx, viewport }).promise
  return canvas.toDataURL('image/png')
}

const templateToDataUrl = async (file) => {
  const name = String(file?.name || '').toLowerCase()
  const isPdf = file?.type === 'application/pdf' || name.endsWith('.pdf')
  return isPdf ? renderPdfToDataUrl(file) : readFileAsDataUrl(file)
}

const composeCertificate = async (templateDataUrl, certificate, qrCanvas) => {
  const image = await loadImage(templateDataUrl)
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth || 1600
  canvas.height = image.naturalHeight || 1100
  const ctx = canvas.getContext('2d')
  const width = canvas.width
  const height = canvas.height
  ctx.drawImage(image, 0, 0, width, height)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#111827'
  ctx.font = `700 ${Math.round(width * 0.045)}px "Space Grotesk", sans-serif`
  ctx.fillText(certificate.studentName, width / 2, height * 0.55, width * 0.78)
  ctx.fillStyle = '#475569'
  ctx.font = `500 ${Math.round(width * 0.028)}px "Space Grotesk", sans-serif`
  ctx.fillText(certificate.direction, width / 2, height * 0.64, width * 0.74)

  ctx.textAlign = 'left'
  ctx.fillStyle = '#334155'
  ctx.font = `600 ${Math.round(width * 0.016)}px "Space Grotesk", sans-serif`
  ctx.fillText(certificate.number, width * 0.07, height * 0.92)

  if (qrCanvas) {
    const qrSize = Math.round(width * 0.105)
    ctx.drawImage(qrCanvas, width - qrSize - width * 0.06, height - qrSize - height * 0.06, qrSize, qrSize)
  }
  return canvas.toDataURL('image/png')
}

const withApiBase = (path) => (path.startsWith('/api/') ? `${API_BASE}${path.slice(4)}` : path)

export default function CertificateGenerator() {
  const { t } = useLanguage()
  const fileRef = useRef(null)
  const qrRef = useRef(null)
  const [template, setTemplate] = useState(null)
  const [studentName, setStudentName] = useState('')
  const [direction, setDirection] = useState('')
  const [certificates, setCertificates] = useState([])
  const [generated, setGenerated] = useState(null)
  const [preview, setPreview] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const [templateResult, listResult] = await Promise.all([
        api('/company/certificates/template'),
        api('/company/certificates')
      ])
      setTemplate(templateResult.template)
      setCertificates(listResult.certificates || [])
    } catch (err) {
      handleError(err, false)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  useEffect(() => {
    if (!generated || !qrRef.current) return undefined
    let cancelled = false
    const build = async () => {
      try {
        const dataUrl = await composeCertificate(generated.template.dataUrl, generated.certificate, qrRef.current)
        if (cancelled) return
        setPreview(dataUrl)
        await api(`/company/certificates/${encodeURIComponent(generated.certificate.id)}/image`, {
          method: 'PATCH',
          body: { dataUrl }
        })
        await load()
      } catch (err) {
        handleError(err, false)
      }
    }
    void build()
    return () => { cancelled = true }
  }, [generated])

  const uploadTemplate = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setSaving('template')
    try {
      const dataUrl = await templateToDataUrl(file)
      const result = await api('/company/certificates/template', {
        method: 'POST',
        body: { dataUrl, name: file.name }
      })
      setTemplate(result.template)
      toast.success(result.message)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving('')
    }
  }

  const printCertificate = () => {
    if (!preview) return
    const win = window.open('', '_blank')
    if (!win) return toast.error(t('Brauzer chop etish oynasini blokladi.'))
    const safeTitle = (generated?.certificate?.number || 'sertifikat').replace(/[^\w-]/g, '_')
    win.document.write(`<!doctype html><html><head><title>${safeTitle}</title><style>html,body{margin:0;height:100%;background:#fff}body{display:grid;place-items:center}img{max-width:100%;max-height:100vh;object-fit:contain}@page{size:auto;margin:10mm}</style></head><body><img id="cert" src="${preview}" alt="Certificate"/><script>const img=document.getElementById('cert');img.onload=()=>{window.focus();window.print();};</script></body></html>`)
    win.document.close()
  }

  const create = async (event) => {
    event.preventDefault()
    setSaving('certificate')
    try {
      const result = await api('/company/certificates', {
        method: 'POST',
        body: { studentName, direction }
      })
      setGenerated(result)
      setPreview('')
      toast.success(result.message)
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving('')
    }
  }

  const removeCertificate = async () => {
    if (!confirmDelete) return
    setSaving('delete')
    try {
      await api(`/company/certificates/${encodeURIComponent(confirmDelete.id)}`, { method: 'DELETE' })
      if (generated?.certificate?.id === confirmDelete.id) {
        setGenerated(null)
        setPreview('')
      }
      toast.success(t('Sertifikat o‘chirildi.'))
      setConfirmDelete(null)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving('')
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">{t('Sertifikat shabloni')}</h2>
            <p className="mt-1 text-xs text-slate-500">{t('Bitta shablon yuklanadi va doimiy ishlatiladi. PowerPoint yoki istalgan dasturda tayyorlangan rasm ustiga matn va QR joylashtiriladi.')}</p>
          </div>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={saving === 'template'} className="btn-light">
            {saving === 'template' ? <LuLoaderCircle className="h-4 w-4 animate-spin" /> : <LuImage className="h-4 w-4" />}
            {t(template ? 'Shablonni yangilash' : 'Shablon yuklash')}
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,application/pdf,.pdf" onChange={uploadTemplate} className="hidden" />
        </div>
        {template?.dataUrl ? (
          <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            <img src={template.dataUrl} alt={t('Sertifikat shabloni')} className="mx-auto max-h-[360px] w-full object-contain" />
            <div className="border-t border-slate-200 bg-white px-4 py-2 text-[11px] font-bold text-emerald-600">{t('Bu shablon doimiy saqlanadi va har bir yangi sertifikat uchun ishlatiladi.')}</div>
          </div>
        ) : (
          <div className="mt-4 grid min-h-[220px] place-items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <div>
              <LuImage className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-bold text-slate-500">{t('Hali shablon yuklanmadi')}</p>
              <p className="mt-1 text-xs text-slate-400">{t('PDF, PNG, JPG yoki WEBP · maksimum 6 MB')}</p>
            </div>
          </div>
        )}

        <form onSubmit={create} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">{t('O‘quvchining to‘liq ismi')}</span>
            <input className="input" value={studentName} onChange={(event) => setStudentName(event.target.value)} placeholder={t('Masalan: Ali Valiyev')} />
          </label>
          <label className="block">
            <span className="label">{t('Bitirgan yo‘nalishi')}</span>
            <input className="input" value={direction} onChange={(event) => setDirection(event.target.value)} placeholder={t('Masalan: Beginner')} />
          </label>
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            <button type="submit" disabled={saving === 'certificate' || !template} className="btn-primary">
              {saving === 'certificate' ? <LuLoaderCircle className="h-4 w-4 animate-spin" /> : <LuSave className="h-4 w-4" />}
              {t('Sertifikat yaratish')}
            </button>
            {preview && (
              <button type="button" className="btn-light" onClick={printCertificate}>
                <LuPrinter className="h-4 w-4" />{t('Chop etish')}
              </button>
            )}
            {preview && (
              <a className="btn-light" href={preview} download={`${generated?.certificate?.number || 'sertifikat'}.png`}>
                <LuDownload className="h-4 w-4" />{t('Yuklab olish')}
              </a>
            )}
          </div>
        </form>
        {!template && <p className="mt-2 text-xs font-semibold text-red-500">{t('Avval shablon yuklang.')}</p>}
      </section>

      <section className="card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">{t('Yaratilgan sertifikatlar')}</h2>
            <p className="mt-1 text-[11px] text-slate-500">{t('Har biriga alohida raqam va QR beriladi.')}</p>
          </div>
          <LuQrCode className="h-5 w-5 text-electric" />
        </div>
        <div className="mt-3 max-h-[460px] space-y-2 overflow-y-auto">
          {certificates.map((certificate) => (
            <div key={certificate.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-slate-800">{certificate.studentName}</p>
                <p className="mt-1 truncate text-[11px] text-slate-500">{certificate.direction}</p>
                <p className="mt-1 text-[10px] font-bold text-electric">{certificate.number}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {certificate.imageUrl && (
                  <a href={withApiBase(certificate.imageUrl)} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-electric" title={t('Sertifikatni ochish')}><LuQrCode className="h-4 w-4" /></a>
                )}
                <button type="button" onClick={() => setConfirmDelete(certificate)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title={t('Sertifikatni o‘chirish')}><LuTrash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
          {!certificates.length && !loading && <p className="py-8 text-center text-xs text-slate-400">{t('Hali sertifikat yaratilmadi.')}</p>}
        </div>
        {preview && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-2">
            <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">{t('Oxirgi sertifikat')}</p>
            <img src={preview} alt={t('Yaratilgan sertifikat')} className="w-full rounded-lg" />
          </div>
        )}
      </section>

      <div className="hidden">
        <QRCodeCanvas
          ref={qrRef}
          value={generated ? `${window.location.origin}/?cert=${encodeURIComponent(generated.certificate.number)}` : ''}
          size={240}
          level="M"
          includeMargin
        />
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={removeCertificate}
        title={t('Sertifikatni o‘chirish')}
        description={`${confirmDelete?.studentName || ''} · ${confirmDelete?.number || ''} ${t('sertifikati butunlay o‘chiriladi. QR orqali tekshirish ham ishlamaydi.')}`}
        loading={saving === 'delete'}
      />
    </div>
  )
}
