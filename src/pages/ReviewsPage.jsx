import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PublicHeader from '../components/PublicHeader.jsx'
import ProfileAvatar from '../components/ProfileAvatar.jsx'
import { api } from '../lib/api.js'
import { LuArrowLeft, LuStar } from 'react-icons/lu'
import { useLanguage } from '../lib/language.jsx'

export default function ReviewsPage() {
  const { t } = useLanguage()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api('/public/reviews?all=1')
      .then((result) => setItems(result.reviews || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="landing-bg min-h-screen text-white">
      <PublicHeader active="Fikrlar" />
      <main className="section py-16 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="eyebrow">{t('Fikrlar')}</span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">{t('Markaz rahbarlari nima deydi?')}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/55 sm:text-base">{t('EduNur foydalanuvchilarining barcha baholari va izohlari.')}</p>
        </div>

        {loading ? (
          <p className="mt-12 text-center text-sm text-white/40">{t('Fikrlar yuklanmoqda...')}</p>
        ) : (
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <article key={item.id} className="glass rounded-2xl p-6 transition duration-300 hover:-translate-y-1 hover:border-white/20">
                <div className="flex gap-0.5 text-amber-300">
                  {[1, 2, 3, 4, 5].map((star) => <LuStar key={star} className={`h-3.5 w-3.5 ${star <= item.rating ? 'fill-current' : 'text-white/15'}`} />)}
                </div>
                <p className="mt-4 min-h-14 text-sm leading-7 text-white/60">“{item.comment}”</p>
                <div className="mt-6 flex items-center gap-3 border-t border-white/10 pt-5">
                  <ProfileAvatar publicPhoto photo={item.profilePhoto} name={item.ownerName} className="h-10 w-10" fallbackClassName="bg-white/10 text-white" />
                  <div>
                    <p className="text-xs font-extrabold text-white">{item.ownerName}</p>
                    <p className="mt-0.5 text-[10px] text-white/35">{item.companyName} {t('rahbari')}</p>
                  </div>
                </div>
              </article>
            ))}
            {!items.length && <p className="col-span-full rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-white/40">{t('Hali fikrlar yo‘q. Markaz rahbarlari fikrlarini keyinroq shu yerda ko‘rishingiz mumkin.')}</p>}
          </div>
        )}

        <div className="mt-10 text-center">
          <Link to="/" className="btn-ghost"><LuArrowLeft className="h-4 w-4" />{t('Bosh sahifaga qaytish')}</Link>
        </div>
      </main>
    </div>
  )
}
