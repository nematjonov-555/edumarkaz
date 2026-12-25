import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import { api } from '../lib/api.js'
import { LuArrowLeft, LuFileText, LuShieldCheck, LuMail, LuPhone, LuCalendarDays } from 'react-icons/lu'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'

const OFERTA = [
  {
    title: '1. Oferta va rozilik',
    body: [
      'Ushbu ommaviy oferta EduNur dasturiy platformasidan foydalanish shartlarini belgilaydi. Bepul markaz ochishda foydalanuvchi oferta va Maxfiylik siyosatiga rozilik katakchasini belgilab, ro‘yxatdan o‘tishni yuboradi. Rozilik va hujjatlarning amaldagi tahriri hisobga qayd etiladi.',
      'Platformadan foydalanishni boshlashdan oldin hujjatlarni o‘qing. Agar markaz nomidan ish ko‘rsangiz, markazni ushbu shartlarga bog‘lash vakolatingiz borligini tasdiqlaysiz.'
    ]
  },
  {
    title: '2. Platforma xizmati',
    body: [
      'EduNur o‘quv markazlari uchun o‘quvchilar, guruhlar, dars jadvali, davomat, to‘lovlar, xodimlar va hisobotlarni boshqarish vositalarini taqdim etadi. Imkoniyatlar tanlangan tarif va saytda ko‘rsatilgan sozlamalarga bog‘liq.',
      'Platforma o‘quv markazining o‘zi emas va uning o‘quv, moliyaviy yoki huquqiy qarorlarini qabul qilmaydi.'
    ]
  },
  {
    title: '3. Hisoblar va markaz majburiyatlari',
    body: [
      'Markaz rahbari ro‘yxatdan o‘tishda to‘g‘ri ma’lumot beradi, hisobga kirish ma’lumotlarini asraydi va xodimlarga kerakli ruxsatlarni belgilaydi. Hisob orqali bajarilgan harakatlar uchun markaz javob beradi.',
      'Markaz o‘quvchi, ota-ona, xodim va boshqa shaxslar ma’lumotlarini platformaga kiritish uchun tegishli qonuniy asosga ega bo‘lishi, zarur hollarda ularni xabardor qilishi yoki roziligini olishi shart.'
    ]
  },
  {
    title: '4. Bepul tarif, obuna va to‘lov',
    body: [
      'Bepul tarifning muddati va imkoniyatlari ro‘yxatdan o‘tish sahifasida ko‘rsatiladi. Pulli tarifning narxi, davri va shartlari to‘lovdan oldin ko‘rsatiladi; markaz to‘lovni yuborish bilan shu shartlarni qabul qiladi.',
      'Obuna holati to‘lov tasdiqlanishi va hisobda ko‘rsatilgan muddatga qarab belgilanadi. Qonunchilikda majburiy belgilangan hollar bundan mustasno, qaytarish yoki bekor qilish shartlari tegishli tarif va to‘lov shartlarida belgilanadi.'
    ]
  },
  {
    title: '5. Qonuniy foydalanish va sun’iy intellekt',
    body: [
      'Platformadan qonuniy maqsadda foydalaning. Ruxsatsiz kirish, xizmatga xalaqit berish yoki huquqingiz bo‘lmagan shaxslarning ma’lumotlarini kiritish mumkin emas.',
      'AI javoblari xato yoki to‘liq bo‘lmasligi mumkin va professional maslahat o‘rnini bosmaydi. AI taklif qilgan ma’lumotni tekshirish va bajariladigan amallarni tasdiqlash markaz zimmasida; maxfiy ma’lumotlarni keraksiz yubormang.'
    ]
  },
  {
    title: '6. Xizmat, o‘zgarishlar va bog‘lanish',
    body: [
      'Platforma uzluksiz ishlashini ta’minlashga oqilona harakat qilamiz, ammo texnik xizmat, internet yoki xizmat ko‘rsatuvchi hamkorlardagi uzilishlar bo‘lishi mumkin. Markaz muhim ma’lumotlarining nusxasini saqlashi kerak.',
      'Oferta yangilansa, yangi tahrir va kuchga kirish sanasi shu sahifada e’lon qilinadi. Savollar yoki shikoyatlar bo‘yicha sahifada ko‘rsatilgan aloqa kanallariga murojaat qiling.'
    ]
  }
]

const PRIVACY = [
  {
    title: '1. Ma’lumotlar uchun kim javobgar',
    body: [
      'EduNur akkaunt, obuna va qo‘llab-quvvatlash ma’lumotlarini platformani yuritish uchun qayta ishlaydi. Markaz o‘z o‘quvchilari, ota-onalari va xodimlarining ma’lumotlarini qaysi maqsadda kiritishi va ulardan foydalanishini o‘zi belgilaydi.',
      'Markaz yuklagan o‘quvchi va xodim ma’lumotlariga nisbatan markaz tegishli ruxsat va qonuniy asosni ta’minlashi, ushbu siyosatni ularga yetkazishi kerak.'
    ]
  },
  {
    title: '2. Qanday ma’lumotlar qayta ishlanadi',
    body: [
      'Ro‘yxatdan o‘tishda markaz va rahbarning ismi, telefon raqami, emaili hamda login; xizmatda esa xodimlar, o‘quvchilar va ota-onalarning aloqa ma’lumotlari, guruh, dars, davomat, baho, vazifa, to‘lov va yuklangan fayllar qayta ishlanishi mumkin.',
      'Siz yuborgan AI so‘rovlari, biriktirmalar, email tasdiqlash kodi va xizmatdan foydalanish bo‘yicha texnik ma’lumotlar ham tegishli funksiyalarni bajarish uchun qayta ishlanishi mumkin. Faqat zarur ma’lumotni kiriting.',
      'Face ID davomat yoqilganda, markaz yuklagan profil rasmlari va kamera oqimi yuzni moslashtirish uchun ishlatiladi. Yuzni taqqoslash brauzerda bajariladi; kamera tasviri va yuz tavsifi serverga yuborilmaydi, davomat natijasi esa serverda qayd etiladi. Markaz funksiyani yoqishdan oldin o‘quvchilarni, zarur hollarda ularning qonuniy vakillarini xabardor qilishi va rozilik olishi kerak.'
    ]
  },
  {
    title: '3. Foydalanish maqsadlari',
    body: [
      'Ma’lumotlar hisob va xavfsizlikni ta’minlash, dars jarayoni va markaz boshqaruvini yuritish, to‘lovlarni hisobga olish, bildirishnomalar yuborish, yordam ko‘rsatish va xizmatni yaxshilash uchun ishlatiladi.',
      'Har bir markaz akkauntlari boshqa markazlardan ajratiladi. Platforma operatori texnik yordam, xavfsizlik yoki xizmatni ko‘rsatish uchun zarur bo‘lgan holatlarda vakolatli kirish huquqiga ega bo‘lishi mumkin.'
    ]
  },
  {
    title: '4. Xizmat ko‘rsatuvchi hamkorlar',
    body: [
      'Xosting, email, Telegram, AI va boshqa integratsiyalar yoqilgan bo‘lsa, ma’lumotlarning zarur qismi ushbu xizmatlarni ko‘rsatuvchi hamkorlarga uzatilishi mumkin. Ular ma’lumotdan xizmatni bajarish doirasida foydalanadi.',
      'Shaxsiy ma’lumotlar reklama ro‘yxati sifatida sotilmaydi. Qonuniy talab yoki xavfsizlik hodisasiga javob berish zarur bo‘lsa, tegishli ma’lumot vakolatli organlarga taqdim etilishi mumkin.'
    ]
  },
  {
    title: '5. Himoya va saqlash muddati',
    body: [
      'Parollar qayta tiklab bo‘lmaydigan xesh ko‘rinishida saqlanadi va kirish huquqlari rol bo‘yicha cheklanadi. Xavfsizlik choralariga qaramay, internet orqali uzatish yoki saqlashning mutlaq xavfsizligini kafolatlab bo‘lmaydi.',
      'Ma’lumotlar xizmat faol bo‘lgan davrda, zaxira nusxalarini yangilash uchun zarur muddatda va qonun talab qilgan hollarda saqlanishi mumkin. O‘chirish so‘rovlari qonuniy va hisob-kitob majburiyatlari inobatga olingan holda ko‘rib chiqiladi.'
    ]
  },
  {
    title: '6. Huquqlaringiz va aloqa',
    body: [
      'Ma’lumotlaringizni ko‘rish, tuzatish yoki o‘chirish bo‘yicha so‘rov yuborishingiz mumkin. Markazga tegishli o‘quvchi ma’lumotlari bo‘yicha avvalo o‘sha markaz rahbariga murojaat qiling.',
      'Voyaga yetmaganlar ma’lumotlarini kiritishdan oldin markaz ota-ona yoki qonuniy vakilga tegishli xabar va roziliklarni ta’minlashi kerak. Siyosat yoki ma’lumotlar bo‘yicha savollar uchun quyidagi aloqa kanallaridan foydalaning.'
    ]
  }
]

export default function LegalPage({ type = 'oferta' }) {
  const { t } = useLanguage()
  const [settings, setSettings] = useState({
    phone: '+998 71 200 07 07',
    email: 'salom@edumarkaz.uz',
    telegram: 'https://t.me/edumarkaz_support',
    ownerContactLink: ''
  })
  useEffect(() => {
    api('/public/settings')
      .then((data) => setSettings((current) => ({ ...current, ...data.settings })))
      .catch(() => {})
  }, [])
  const isOffer = type === 'oferta'
  const sections = isOffer ? OFERTA : PRIVACY
  return (
    <div className="landing-bg min-h-screen text-white">
      <header className="border-b border-white/10 bg-[#050914]/80 backdrop-blur-xl">
        <div className="section flex h-20 items-center justify-between">
          <Brand light />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSelector dark />
            <Link to="/" className="btn-ghost h-10"><LuArrowLeft className="h-4 w-4" />{t('Bosh sahifa')}</Link>
          </div>
        </div>
      </header>
      <main className="section py-14 sm:py-20">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.2em] text-sky">
            {isOffer ? <LuFileText className="h-4 w-4" /> : <LuShieldCheck className="h-4 w-4" />}
            {t(isOffer ? 'Ommaviy oferta' : 'Maxfiylik siyosati')}
          </div>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            {t(isOffer ? 'EduNur platformasidan foydalanish shartlari' : 'Shaxsiy ma’lumotlarni qayta ishlash siyosati')}
          </h1>
          <p className="mt-4 flex flex-wrap items-center gap-4 text-xs text-white/35">
            <span className="flex items-center gap-1.5"><LuCalendarDays className="h-3.5 w-3.5" />{t('Oxirgi tahrir')}: {t('17 dekabr 2026')}</span>
            <span>{t('O‘zbekiston Respublikasi')}</span>
          </p>
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-sm leading-7 text-white/50">
            {t(isOffer
              ? "Ushbu oferta EduNur xizmatidan foydalanish shartlarini, markaz va platforma operatorining vazifalarini bayon qiladi."
              : "Ushbu siyosat EduNur va markazlar xizmat davomida shaxsiy ma’lumotlarni qanday qayta ishlashini tushuntiradi.")}
          </div>
          <div className="mt-9 space-y-8">
            {sections.map((section) => (
              <section key={section.title} className="glass rounded-2xl p-6">
                <h2 className="text-lg font-extrabold text-white">{t(section.title)}</h2>
                <div className="mt-3 space-y-3">
                  {section.body.map((paragraph) => (
                    <p key={paragraph} className="text-sm leading-7 text-white/45">{t(paragraph)}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>
          <div className="mt-8 rounded-2xl border border-electric/20 bg-electric/10 p-6">
            <p className="text-sm font-extrabold text-white">{t('Savollaringiz bormi?')}</p>
            <p className="mt-1.5 text-xs leading-6 text-white/45">{t('Platforma egasi bilan bog‘lanish uchun quyidagi kanallardan foydalaning.')}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href={`mailto:${settings.email}`} className="btn-ghost text-xs"><LuMail className="h-4 w-4" />{settings.email}</a>
              <a href={`tel:${settings.phone?.replace(/\s/g, '')}`} className="btn-ghost text-xs"><LuPhone className="h-4 w-4" />{settings.phone}</a>
              <a href={settings.ownerContactLink || settings.telegram} target="_blank" rel="noreferrer" className="btn-ghost text-xs">Telegram</a>
              <Link to="/#boglanish" className="btn-primary text-xs">{t('Bog‘lanish sahifasi')}</Link>
            </div>
          </div>
        </div>
      </main>
      <footer className="border-t border-white/10 py-7">
        <div className="section flex flex-col items-center justify-between gap-3 text-[10px] text-white/25 sm:flex-row">
          <p>© {new Date().getFullYear()} EduNur. {t('Barcha huquqlar himoyalangan.')}</p>
          <div className="flex gap-4">
            <Link to="/oferta" className="hover:text-white">{t('Ommaviy oferta')}</Link>
            <Link to="/maxfiylik" className="hover:text-white">{t('Maxfiylik siyosati')}</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
