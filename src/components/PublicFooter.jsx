import { Link } from 'react-router-dom'
import { LuClock, LuInstagram, LuMail, LuMapPin, LuPhone, LuSend } from 'react-icons/lu'
import Brand from './Brand.jsx'
import { useLanguage } from '../lib/language.jsx'

export default function PublicFooter({ settings }) {
  const { t } = useLanguage()
  const pricingEnabled = settings.pricingEnabled !== false

  return (
    <footer className="border-t border-white/10 bg-[#040811] pb-10 pt-14">
      <div className="section">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Brand light />
            <p className="mt-4 max-w-xs text-xs leading-6 text-white/35">{t('O‘quv markazlari uchun yagona boshqaruv tizimi.')}</p>
            <div className="mt-5 flex gap-2">
              <a href={settings.ownerContactLink || settings.telegram} target="_blank" rel="noreferrer" aria-label="Telegram" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuSend className="h-4 w-4" /></a>
              <a href={settings.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuInstagram className="h-4 w-4" /></a>
              <a href={`mailto:${settings.email}`} aria-label={t('Email')} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuMail className="h-4 w-4" /></a>
              <a href={`tel:${settings.phone?.replace(/\s/g, '')}`} aria-label={t('Telefon')} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuPhone className="h-4 w-4" /></a>
            </div>
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">{t('Mahsulot')}</p>
            <div className="mt-4 space-y-2.5">
              {[['Imkoniyatlar', '/#imkoniyatlar'], ...(pricingEnabled ? [['Narxlar', '/narxlar']] : []), ['Fikrlar', '/fikrlar'], ['Savollar', '/#savollar'], ['Bog‘lanish', '/boglanish']].map(([label, href]) => href.startsWith('/') && !href.startsWith('/#') ? (
                <Link key={label} to={href} className="block text-xs text-white/35 hover:text-white">{t(label)}</Link>
              ) : (
                <a key={label} href={href} className="block text-xs text-white/35 hover:text-white">{t(label)}</a>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">{t('Huquqiy')}</p>
            <div className="mt-4 space-y-2.5">
              <Link to="/maxfiylik" className="block text-xs text-white/35 hover:text-white">{t('Maxfiylik siyosati')}</Link>
              <Link to="/oferta" className="block text-xs text-white/35 hover:text-white">{t('Ommaviy oferta')}</Link>
            </div>
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">{t('Bog‘lanish')}</p>
            <div className="mt-4 space-y-3 text-xs text-white/35">
              <p className="flex items-start gap-2"><LuMapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky" />{settings.address}</p>
              <p className="flex items-center gap-2"><LuPhone className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.phone}</p>
              <p className="flex items-center gap-2"><LuMail className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.email}</p>
              <p className="flex items-center gap-2"><LuClock className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.workingHours}</p>
            </div>
          </div>
        </div>
        <div className="mt-10 border-t border-white/10 pt-6 text-[10px] text-white/25">© {new Date().getFullYear()} EduNur. {t('Barcha huquqlar himoyalangan.')}</div>
      </div>
    </footer>
  )
}
