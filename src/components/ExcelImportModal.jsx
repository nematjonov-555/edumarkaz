import { useRef, useState } from 'react'
import { LuDownload, LuFileSpreadsheet, LuUpload, LuTriangleAlert, LuCheck, LuLoaderCircle, LuX } from 'react-icons/lu'
import { toast } from 'sonner'
import { api, apiBlob } from '../lib/api.js'
import { Modal } from './ui.jsx'
import { useLanguage } from '../lib/language.jsx'

const MODE_TITLES = {
  students: 'O‘quvchilarni Excel orqali qo‘shish',
  groups: 'Guruhlarni Excel orqali qo‘shish',
  users: 'Xodimlarni Excel orqali qo‘shish'
}

const MODE_DESCRIPTIONS = {
  students: 'Ism, familiya, telefon, ota-ona ismi va telefoni, guruh hamda sanalar ustunlarini to‘ldiring.',
  groups: 'Guruh nomi, kurs, o‘qituvchi, kunlar, vaqt, xona va to‘lov ustunlarini to‘ldiring.',
  users: 'Ism, familiya, telefon, login, parol va lavozim ustunlarini to‘ldiring.'
}

export default function ExcelImportModal({ open, onClose, mode = 'students', onImported, onCredentials }) {
  const { t } = useLanguage()
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [result, setResult] = useState(null)

  const reset = () => {
    setFile(null)
    setResult(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const close = () => {
    if (busy) return
    reset()
    onClose?.()
  }

  const downloadTemplate = async () => {
    setDownloading(true)
    try {
      const blob = await apiBlob(`/company/import/template/${mode}`)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${mode}-template.xlsx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setDownloading(false)
    }
  }

  const upload = async () => {
    if (!file) return toast.error(t('Avval Excel faylini tanlang.'))
    setBusy(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('mode', mode)
      const data = await api('/company/import/excel', { method: 'POST', body: formData, isForm: true })
      setResult(data)
      toast.success(data.message)
      if (data.credentials?.length) onCredentials?.(data.credentials)
      onImported?.()
    } catch (error) {
      toast.error(error.data?.error || error.message)
      setResult({ error: error.data?.error || error.message, errors: error.data?.errors || [] })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={MODE_TITLES[mode] || MODE_TITLES.students}
      description={MODE_DESCRIPTIONS[mode] || MODE_DESCRIPTIONS.students}
      size="lg"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-electric shadow-sm"><LuFileSpreadsheet className="h-5 w-5" /></span>
            <div>
              <p className="text-xs font-extrabold text-slate-800">{t('Shablonni yuklab oling')}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{t('Ustun nomlari shablonga mos bo‘lsa, import avtomatik aniqlanadi.')}</p>
            </div>
          </div>
          <button type="button" onClick={downloadTemplate} disabled={downloading} className="btn-light">
            <LuDownload className="h-4 w-4" />{t(downloading ? 'Yuklanmoqda...' : 'Shablonni olish')}
          </button>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-white px-5 py-8 text-center transition hover:border-electric hover:bg-blue-50/40">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(event) => { setFile(event.target.files?.[0] || null); setResult(null) }}
          />
          {file ? <LuCheck className="h-8 w-8 text-emerald-600" /> : <LuUpload className="h-8 w-8 text-electric" />}
          <span className="text-sm font-extrabold text-slate-800">{file ? file.name : t('Excel faylini tanlang yoki shu yerga tashlang')}</span>
          <span className="text-[11px] font-semibold text-slate-400">{t('XLSX, XLS yoki CSV · maksimal 5 MB')}</span>
        </label>

        {result && (
          <div className={`rounded-2xl border p-4 ${result.error ? 'border-red-200 bg-red-50' : 'border-emerald-200 bg-emerald-50'}`}>
            <p className={`text-sm font-extrabold ${result.error ? 'text-red-700' : 'text-emerald-700'}`}>
              {result.error || result.message}
            </p>
            {result.imported && (
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-bold text-slate-600">
                <span className="rounded-lg bg-white px-2.5 py-1">{result.imported.students} {t('o‘quvchi')}</span>
                <span className="rounded-lg bg-white px-2.5 py-1">{result.imported.groups} {t('guruh')}</span>
                <span className="rounded-lg bg-white px-2.5 py-1">{result.imported.users} {t('xodim')}</span>
                {result.skipped?.length > 0 && <span className="rounded-lg bg-white px-2.5 py-1">{result.skipped.length} {t('takroriy qator o‘tkazib yuborildi')}</span>}
              </div>
            )}
            {result.errors?.length > 0 && (
              <div className="mt-3 max-h-40 overflow-y-auto rounded-xl bg-white/80 p-3">
                {result.errors.slice(0, 20).map((item, index) => (
                  <p key={`${item.kind}-${item.row}-${index}`} className="text-[11px] font-semibold text-red-700">
                    {t(item.kind)} · {item.row}-{t('qator')}: {item.message}
                  </p>
                ))}
              </div>
            )}
            {result.credentials?.length > 0 && (
              <div className="mt-3 max-h-40 overflow-y-auto rounded-xl bg-white/80 p-3">
                <p className="mb-2 text-[11px] font-extrabold text-slate-700">{t('Yaratilgan hisoblar (parolni saqlang):')}</p>
                {result.credentials.map((item) => (
                  <p key={`${item.row}-${item.login}`} className="text-[11px] font-semibold text-slate-600">
                    {item.fullName} · {t('login')}: <b>{item.login}</b> · {t('parol')}: <b>{item.password}</b>
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
            <LuTriangleAlert className="h-4 w-4" />{t('Noto‘g‘ri qatorlar ko‘rsatiladi, to‘g‘rilari import qilinadi.')}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={close} className="btn-light"><LuX className="h-4 w-4" />{t('Yopish')}</button>
            <button type="button" onClick={upload} disabled={!file || busy} className="btn-primary">
              {busy ? <LuLoaderCircle className="h-4 w-4 animate-spin" /> : <LuUpload className="h-4 w-4" />}
              {t(busy ? 'Yuklanmoqda...' : 'Saytga yuklash')}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
