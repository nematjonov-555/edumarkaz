import { useState } from 'react'
import { LuDownload, LuMonitorDown, LuSmartphone } from 'react-icons/lu'
import { apiBlob } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { useLanguage } from '../lib/language.jsx'

const packages = [
  { platform: 'android', name: 'EduNur.apk', label: 'Android ilovasini yuklab olish', Icon: LuSmartphone },
  { platform: 'windows', name: 'EduNur-Setup.exe', label: 'Windows ilovasini yuklab olish', Icon: LuMonitorDown }
]

export default function AppDownloadPanel({ enabled }) {
  const { t } = useLanguage()
  const [downloading, setDownloading] = useState('')

  const download = async (item) => {
    setDownloading(item.platform)
    try {
      const blob = await apiBlob(`/company/app-downloads/${item.platform}`)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = item.name
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      handleError(error, false)
    } finally {
      setDownloading('')
    }
  }

  return (
    <section className="card p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-electric"><LuDownload className="h-5 w-5" /></span>
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">{t('Ilovalar')}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">{t('EduNur ilovasini telefon yoki Windows kompyuteriga yuklab oling.')}</p>
        </div>
      </div>
      {enabled ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {packages.map((item) => {
            const Icon = item.Icon
            return (
              <button key={item.platform} type="button" onClick={() => download(item)} disabled={Boolean(downloading)} className="btn-light justify-center">
                {downloading === item.platform
                  ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/20 border-t-current" />
                  : <Icon className="h-4 w-4" />}
                {t(downloading === item.platform ? 'Yuklanmoqda...' : item.label)}
              </button>
            )
          })}
        </div>
      ) : (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">{t('Ilovalarni yuklab olish ushbu tarifda yoqilmagan. Markaz rahbari tarif imkoniyatlarini platforma egasi bilan kelishishi mumkin.')}</p>
      )}
    </section>
  )
}
