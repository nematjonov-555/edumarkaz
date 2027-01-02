import { Link } from 'react-router-dom'
import { LuArrowLeft, LuGraduationCap, LuShieldCheck, LuSparkles, LuUsers } from 'react-icons/lu'
import AiAssistant from '../components/AiAssistant.jsx'
import Brand from '../components/Brand.jsx'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'

export default function AiAssistantPage() {
  const { t } = useLanguage()
  const capabilities = [
    {
      icon: LuGraduationCap,
      title: 'O‘quvchi uchun tushunarli izoh',
      text: 'Mavzuni sodda qilib tushuntiradi va masalani yechish yo‘lini ko‘rsatadi.'
    },
    {
      icon: LuUsers,
      title: 'Jamoa uchun amaliy ko‘mak',
      text: 'O‘qituvchi va markaz xodimlariga kundalik ishlarni bajarishda yordam beradi.'
    },
    {
      icon: LuShieldCheck,
      title: 'Tasdiq sizning qo‘lingizda',
      text: 'Ma’lumotni o‘zgartirishdan oldin AI amalni ko‘rsatadi. Faqat tasdiqlasangiz bajariladi.'
    }
  ]

  return (
    <main className="landing-bg min-h-screen overflow-hidden text-white">
      <header className="border-b border-white/10 bg-[#071122]/90 backdrop-blur-xl">
        <div className="section flex h-[72px] items-center justify-between gap-3">
          <Link to="/" aria-label={t('Bosh sahifa')}><Brand light /></Link>
          <div className="flex items-center gap-2">
            <LanguageSelector dark />
            <Link to="/kirish" className="btn-ghost h-10 px-4 text-xs">{t('Kirish')}</Link>
            <Link to="/" className="btn-primary h-10 px-4 text-xs">
              <LuArrowLeft className="h-4 w-4" />
              {t('Chiqish')}
            </Link>
          </div>
        </div>
      </header>

      <section className="relative border-b border-white/[0.07] py-16 sm:py-20">
        <div className="pointer-events-none absolute left-1/2 top-10 h-72 w-72 -translate-x-1/2 rounded-full bg-electric/15 blur-[100px]" />
        <div className="section relative">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky/20 bg-sky/10 px-3 py-1.5 text-[10px] font-extrabold text-sky">
              <LuSparkles className="h-3.5 w-3.5" />EduNur AI
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
              {t('Savolga javob. Kerakli ishga yordam.')}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/55 sm:text-base">
              {t('EduNur AI saytdan foydalanish va o‘qish bo‘yicha savollarga javob beradi. Markaz jamoasi va platforma egasiga kundalik ishlarni bajarishda yordam beradi.')}
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {capabilities.map((item) => (
              <article key={item.title} className="glass rounded-2xl p-5">
                <span className="grid h-11 w-11 place-items-center rounded-xl border border-sky/15 bg-sky/10 text-sky">
                  <item.icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-sm font-extrabold text-white">{t(item.title)}</h2>
                <p className="mt-2 text-xs leading-5 text-white/45">{t(item.text)}</p>
              </article>
            ))}
          </div>

          <div className="mx-auto mt-8 max-w-5xl">
            <AiAssistant endpoint="/public/ai/chat" display="inline" />
          </div>
        </div>
      </section>
    </main>
  )
}
