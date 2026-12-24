import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { LuArrowLeft, LuKeyRound, LuSettings2 } from 'react-icons/lu'
import AppDownloadPanel from '../components/AppDownloadPanel.jsx'
import PasswordChangeModal from '../components/PasswordChangeModal.jsx'
import TwoFactorCard from '../components/TwoFactorCard.jsx'
import AppLockSettingsCard from '../components/AppLockSettingsCard.jsx'
import AuditLogCard from '../components/AuditLogCard.jsx'
import { PageHeader } from '../components/ui.jsx'
import { useLanguage } from '../lib/language.jsx'

export default function TeacherSettings() {
  const { t } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const [passwordOpen, setPasswordOpen] = useState(false)

  return (
    <div className="page-bg min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <PageHeader
          eyebrow="O‘qituvchi paneli"
          title="Sozlamalar"
          description="Hisobingiz xavfsizligi va ilovalarni yuklab olish."
          action={<Link to="/oqituvchi" className="btn-light"><LuArrowLeft className="h-4 w-4" />{t('Panelga qaytish')}</Link>}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <section className="card p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-electric"><LuSettings2 className="h-5 w-5" /></span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{t('Hisob sozlamalari')}</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">{t('Login nomi:')} <strong className="text-slate-700">{account?.user?.login || '—'}</strong></p>
                <p className="mt-1 text-xs leading-5 text-slate-500">{t('Parolni istalgan vaqtda yangilashingiz mumkin.')}</p>
              </div>
            </div>
            <button type="button" onClick={() => setPasswordOpen(true)} className="btn-light mt-4 w-full justify-center">
              <LuKeyRound className="h-4 w-4" />{t('Parolni almashtirish')}
            </button>
          </section>
          <TwoFactorCard />
          <AppLockSettingsCard />
          <AppDownloadPanel enabled={Boolean(account?.subscription?.modules?.appDownloads)} />
        </div>
        <div className="mt-4">
          <AuditLogCard />
        </div>
      </div>
      <PasswordChangeModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  )
}
