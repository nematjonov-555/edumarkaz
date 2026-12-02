import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import { api } from '../lib/api.js'
import { LuArrowLeft, LuFileText, LuShieldCheck, LuMail, LuPhone, LuCalendarDays } from 'react-icons/lu'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'

const OFERTA = [
  {
    title: '1. Umumiy qoidalar',
    body: [
      'Ushbu Ommaviy oferta EduNur platformasidan foydalanish bo‘yicha shartlarni belgilaydi. Platformadan ro‘yxatdan o‘tish yoki undan foydalanish orqali siz ushbu oferta shartlariga to‘liq rozilik bildirasiz.',
      'Platforma egasi o‘quv markazlari uchun CRM/ERP xizmatlarini taqdim etadi. Xizmatlar O‘zbekiston Respublikasi qonunchiligiga muvofiq ko‘rsatiladi.'
    ]
  },
  {
    title: '2. Hisoblar va rollar',
    body: [
      'Platformada alohida platforma egasi hamda o‘quv markazi uchun Boshliq/Rahbar, Menejer va Xodim rollari mavjud. Platforma egasi markaz hisobini, oylik obunani va to‘lovlarni boshqaradi.',
      'Rahbar o‘z markazi doirasida Menejer va Xodim hisoblarini yaratadi. Har bir foydalanuvchi o‘z login va paroli maxfiyligini ta’minlashi shart. Loginlar faol hisoblar orasida takrorlanmaydi.'
    ]
  },
  {
    title: '3. Obuna va to‘lov',
    body: [
      'Har bir markaz uchun oylik obuna to‘lovi, amal qilish muddati va to‘lov rekvizitlari platforma egasi tomonidan belgilanadi. Obuna muddati tugaganda markaz hisoblari vaqtincha bloklanadi va to‘lov sahifasi ko‘rsatiladi.',
      'Markaz to‘lov cheki yoki skrinshotini yuklaydi. Platforma egasi chekni ko‘rib chiqib tasdiqlashi yoki sabab ko‘rsatgan holda rad etishi mumkin. Tasdiqlangach obuna muddati yangilanadi va dostup tiklanadi.',
      'To‘lovlar qaytarilishi O‘zbekiston Respublikasi qonunchiligida nazarda tutilgan hollar bundan mustasno, amalga oshirilmaydi.'
    ]
  },
  {
    title: '4. Foydalanuvchi majburiyatlari',
    body: [
      'Foydalanuvchi kiritayotgan barcha ma’lumotlarning to‘g‘riligi va qonuniyligi uchun javobgar. Boshqa shaxslarning shaxsiy ma’lumotlarini ularning roziligisiz kiritish taqiqlanadi.',
      'Platformadan noqonuniy faoliyat, boshqa hisoblarga ruxsatsiz kirish, tizimga zarar yetkazish yoki xizmatni buzish maqsadida foydalanish qat’iyan man etiladi.'
    ]
  },
  {
    title: '5. Xizmat sifati va javobgarlik',
    body: [
      'Platforma egasi xizmatning uzluksiz ishlashi uchun oqilona choralarni ko‘radi, biroq internet, elektr ta’minoti yoki uchinchi tomon xizmatlaridagi uzilishlar uchun javobgar emas.',
      'Foydalanuvchi ma’lumotlarining zaxira nusxasini mustaqil saqlashga haqli. Platforma ma’lumotlarni yo‘qotish ehtimolini kamaytirish uchun atomik saqlash va muntazam zaxiralash usullarini qo‘llaydi.'
    ]
  },
  {
    title: '6. Shartlarni o‘zgartirish',
    body: [
      'Platforma egasi ushbu oferta shartlariga o‘zgartirish kiritish huquqini saqlab qoladi. Muhim o‘zgarishlar haqida foydalanuvchilar platforma orqali xabardor qilinadi.',
      'O‘zgartirishlar e’lon qilingan kundan boshlab kuchga kiradi. Platformadan keyingi foydalanish yangilangan shartlarga rozilik hisoblanadi.'
    ]
  }
]

const PRIVACY = [
  {
    title: '1. Qanday ma’lumotlar yig‘iladi',
    body: [
      'Platforma o‘quv markazlari nomi, rahbar va xodimlarning ismi, telefoni, logini va profil rasmlari, o‘quvchilar va ularning ota-onalari haqidagi ma’lumotlar, guruhlar, davomat, to‘lovlar va yuklangan cheklarni saqlaydi. Markaz rahbari qoldirgan baho va izoh uning ismi hamda markaz nomi bilan landing sahifada ommaga ko‘rsatiladi.',
      'Biz faqat xizmat ko‘rsatish uchun zarur bo‘lgan ma’lumotlarni yig‘amiz. To‘lov kartasi raqami va karta egasi nomi platforma egasi tomonidan kiritiladi va faqat to‘lov sahifasida ko‘rsatiladi.'
    ]
  },
  {
    title: '2. Ma’lumotlardan foydalanish',
    body: [
      'Ma’lumotlar hisobni yuritish, markaz faoliyatini boshqarish, davomat va moliyaviy hisobotlarni shakllantirish, obunani nazorat qilish hamda foydalanuvchi bilan bog‘lanish uchun ishlatiladi.',
      'Biz foydalanuvchi ma’lumotlarini uchinchi shaxslarga sotmaymiz yoki reklama maqsadida tarqatmaymiz.'
    ]
  },
  {
    title: '3. Tenant izolyatsiyasi',
    body: [
      'Har bir o‘quv markazi ma’lumotlari server darajasida izolyatsiya qilinadi. Markaz foydalanuvchilari faqat o‘z markazlariga tegishli yozuvlarni ko‘rishlari mumkin. Har bir API so‘rovida foydalanuvchining markaz IDsi tekshiriladi.',
      'Platforma egasi markazlarni boshqarish uchun zarur bo‘lgan cheklangan ma’lumotlarni ko‘rishi mumkin, biroq markazning ichki o‘quv jarayoni ma’lumotlariga ruxsatsiz aralashmaydi.'
    ]
  },
  {
    title: '4. Xavfsizlik',
    body: [
      'Parollar serverdagi database.json ma’lumotlar faylida faqat bcrypt algoritmi bilan xeshlangan ko‘rinishda saqlanadi; asl parol saqlanmaydi va brauzer xotirasiga yozilmaydi. Sessiya tokenlari ham xeshlangan ko‘rinishda saqlanadi va 30 kunlik muddat bilan amal qiladi. Profil rasmlari serverdagi ruxsatli yuklamalar papkasida saqlanadi.',
      'To‘lov cheklari faqat avtorizatsiya qilingan foydalanuvchilarga tegishli endpointlar orqali taqdim etiladi. Fayllar tasodifiy nom bilan xavfsiz katalogda saqlanadi va server tomonda turi hamda hajmi tekshiriladi.'
    ]
  },
  {
    title: '5. Ma’lumotlarni saqlash muddati',
    body: [
      'Ma’lumotlar hisob faol bo‘lgan davrda hamda qonunchilikda talab qilingan muddat davomida saqlanadi. Hisob o‘chirilganda login boshqa faol hisob uchun bo‘shatiladi, moliyaviy tarix esa qonunchilikka muvofiq saqlanishi mumkin.',
      'Foydalanuvchi o‘z ma’lumotlarini tuzatish yoki o‘chirish bo‘yicha platforma egasiga murojaat qilish huquqiga ega.'
    ]
  },
  {
    title: '6. Bog‘lanish',
    body: [
      'Maxfiylik siyosati bo‘yicha savollaringiz bo‘lsa, platforma egasi bilan saytning “Bog‘lanish” bo‘limida ko‘rsatilgan telefon yoki email orqali bog‘laning.',
      'Murojaatlar odatda 3 ish kuni ichida ko‘rib chiqiladi.'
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
            <span className="flex items-center gap-1.5"><LuCalendarDays className="h-3.5 w-3.5" />{t('Oxirgi tahrir')}: {t('1 sentabr 2026')}</span>
            <span>{t('O‘zbekiston Respublikasi')}</span>
          </p>
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-sm leading-7 text-white/50">
            {t(isOffer
              ? "Ushbu hujjat EduNur platformasidan foydalanish bo‘yicha huquq va majburiyatlarni belgilaydi. Platformadan foydalanishdan oldin diqqat bilan o‘qing."
              : "Ushbu siyosat EduNur qanday shaxsiy ma’lumotlarni yig‘ishi, ulardan foydalanishi va ularni qanday himoya qilishini tushuntiradi.")}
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
