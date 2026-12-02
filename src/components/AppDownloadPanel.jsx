import { LuDownload, LuMonitorDown, LuSmartphone } from 'react-icons/lu'
import { useLanguage } from '../lib/language.jsx'

const RELEASE_DOWNLOAD_URL = 'https://github.com/nematjonov-555/edumarkaz/releases/latest/download'
const packages = [
  { file: 'EduNur.apk', label: 'Android ilovasini yuklab olish', Icon: LuSmartphone },
  { file: 'EduNur-Setup.exe', label: 'Windows ilovasini yuklab olish', Icon: LuMonitorDown }
]

export default function AppDownloadPanel({ enabled }) {
  const { t } = useLanguage()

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
              <a key={item.file} href={`${RELEASE_DOWNLOAD_URL}/${item.file}`} className="btn-light justify-center">
                <Icon className="h-4 w-4" />
                {t(item.label)}
              </a>
            )
          })}
        </div>
      ) : (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">{t('Ilovalarni yuklab olish ushbu tarifda yoqilmagan. Markaz rahbari tarif imkoniyatlarini platforma egasi bilan kelishishi mumkin.')}</p>
      )}
    </section>
  )
}
