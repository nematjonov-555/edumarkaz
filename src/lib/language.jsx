import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { LuChevronDown } from 'react-icons/lu'

const LANGUAGE_KEY = 'edumarkaz-language'

export const LANGUAGES = [
  { code: 'uz', label: "O‘zbek", flag: '🇺🇿', htmlLang: 'uz' },
  { code: 'ru', label: 'Русский', flag: '🇷🇺', htmlLang: 'ru' },
  { code: 'en', label: 'English', flag: '🇬🇧', htmlLang: 'en' }
]

const translations = {
  ru: {
    'Bosh sahifa': 'Главная',
    Imkoniyatlar: 'Возможности',
    Narxlar: 'Цены',
    Fikrlar: 'Отзывы',
    'Biz haqimizda': 'О нас',
    Savollar: 'Вопросы',
    'Bog‘lanish': 'Контакты',
    Kirish: 'Войти',
    'Bepul demo': 'Бесплатное демо',
    'Demo olish': 'Получить демо',
    'Markazingiz hajmiga mos tarif': 'Тариф для вашего учебного центра',
    'Yashirin to‘lovlar yo‘q. Tarifni istalgan vaqtda o‘zgartirish mumkin.': 'Без скрытых платежей. Тариф можно изменить в любое время.',
    Oylik: 'Ежемесячно',
    Yillik: 'Ежегодно',
    'Asosiy imkoniyatlar': 'Основные возможности',
    'Tariflarni taqqoslash': 'Сравнение тарифов',
    Imkoniyat: 'Возможность',
    Limitlar: 'Лимиты',
    'Har bir tarifda': 'В каждом тарифе',
    'O‘quvchi, guruh va fanlar': 'Ученики, группы и предметы',
    'Davomat (kunlik va oylik)': 'Посещаемость (дневная и месячная)',
    'To‘lov va qarzdorlik nazorati': 'Контроль платежей и задолженности',
    'Ota-onalar uchun Telegram bot va ilova': 'Telegram-бот и приложение для родителей',
    'Hodimlar va rollar bo‘yicha ruxsatlar': 'Сотрудники и права доступа по ролям',
    'Lidlar bilan ishlash': 'Работа с лидами',
    'Boshqaruv': 'Панель управления',
    "O'quvchilar": 'Ученики',
    Guruhlar: 'Группы',
    Davomat: 'Посещаемость',
    'EduCoin do‘koni': 'Магазин EduCoin',
    Sertifikatlar: 'Сертификаты',
    Lidlar: 'Лиды',
    'Oylik to‘lov': 'Ежемесячные платежи',
    Moliya: 'Финансы',
    Jamoa: 'Команда',
    Filiallar: 'Филиалы',
    Hisobotlar: 'Отчёты',
    Sozlamalar: 'Настройки',
    'Obuna va to‘lov': 'Подписка и оплата',
    Navigatsiya: 'Навигация',
    'O‘qituvchilar paneli': 'Панель преподавателя',
    'O‘quvchilarim': 'Мои ученики',
    'Uyga vazifa': 'Домашние задания',
    Baholash: 'Оценки',
    'Ish reja': 'План уроков',
    'Demo · 14 kun bepul': 'Демо · 14 дней бесплатно',
    'Pullik tarif': 'Платный тариф',
    'Xabar yuborish': 'Отправить сообщение',
    'To‘liq ism *': 'Полное имя *',
    'Telefon *': 'Телефон *',
    'Telegram username *': 'Имя пользователя Telegram *',
    'Markaz nomi': 'Название центра',
    'Xabar *': 'Сообщение *',
    'Xabaringiz yuborildi!': 'Ваше сообщение отправлено!',
    'Mutaxassisimiz tez orada siz bilan bog‘lanadi. Bizga ishonch bildirganingiz uchun rahmat.': 'Наш специалист скоро свяжется с вами. Спасибо за доверие.',
    'Yana xabar yuborish': 'Отправить ещё одно сообщение',
    'Ism Familiya': 'Имя и фамилия',
    'Markazingiz nomi': 'Название вашего центра',
    'Qanday masalada yordam kerak?': 'Чем мы можем помочь?',
    'Yuborilmoqda...': 'Отправка...',
    'Formani yuborish orqali Maxfiylik siyosatiga rozilik bildirasiz.': 'Отправляя форму, вы соглашаетесь с политикой конфиденциальности.',
    'Eng ommabop': 'Самый популярный',
    chegirma: 'скидка',
    yil: 'год',
    oy: 'месяц',
    Telefon: 'Телефон',
    Manzil: 'Адрес',
    'Ish vaqti': 'Рабочее время',
    'Bepul demo va konsultatsiya': 'Бесплатное демо и консультация',
    'Formani to‘ldiring yoki qulay kanal orqali bog‘laning. Mutaxassisimiz 30 daqiqa ichida aloqaga chiqadi.': 'Заполните форму или свяжитесь с нами удобным способом. Наш специалист ответит в течение 30 минут.',
    'Barcha tariflar 14 kunlik bepul sinovni o‘z ichiga oladi. Karta talab qilinmaydi.': 'Все тарифы включают 14-дневный бесплатный пробный период. Банковская карта не требуется.',
    'Platforma boshqaruvi': 'Управление платформой',
    'EduNur egasi paneli': 'Панель владельца EduNur',
    Markazlar: 'Центры',
    "To'lovlar": 'Платежи',
    Xabarlar: 'Сообщения',
    Hisobot: 'Отчёт',
    'Sayt sozlamalari': 'Настройки сайта',
    'Boshqaruv markazi': 'Центр управления',
    Markaz: 'Центр',
    "O'quv jarayoni": 'Учебный процесс',
    'Xodimlar va aloqa': 'Персонал и коммуникации',
    'O‘quvchilar va guruhlar': 'Ученики и группы',
    'QR va qo‘lda davomat': 'QR и ручная отметка посещаемости',
    'Face ID davomat': 'Посещаемость по Face ID',
    'Baholash va guruh reytingi': 'Оценки и рейтинг группы',
    'Kurs dasturi va dars rejasi': 'Программа курса и план уроков',
    'Sertifikat generatsiyasi': 'Создание сертификатов',
    'Xona va jadval boshqaruvi': 'Управление аудиториями и расписанием',
    'Telegram o‘quvchi paneli': 'Ученический кабинет в Telegram',
    'O‘quvchi yutuqlari va medallar': 'Достижения и награды учеников',
    'EduCoin va sovg‘alar do‘koni': 'EduCoin и магазин подарков',
    'To‘lovlar va qarzdorlik': 'Платежи и задолженность',
    'QR tasdiqli to‘lov cheki': 'Квитанции с подтверждением по QR',
    'To‘lovni qaytarish': 'Возврат платежей',
    'Xarajatlar hisobi': 'Учёт расходов',
    'Moliyaviy hisobotlar': 'Финансовые отчёты',
    'Excel eksport': 'Экспорт в Excel',
    'Xodimlar va rollar': 'Сотрудники и роли',
    'Oylik hisoblash': 'Расчёт зарплаты',
    'O‘qituvchilar samaradorligi': 'Эффективность преподавателей',
    'Dars eslatmalari': 'Напоминания об уроках',
    'Lidlar CRM': 'CRM для лидов',
    'Telegram xabarlar': 'Сообщения Telegram',
    'SMS paketi': 'Пакет SMS',
    'Filiallar boshqaruvi': 'Управление филиалами',
    'Kengaytirilgan hisobotlar': 'Расширенные отчёты',
    'Ustuvor qo‘llab-quvvatlash': 'Приоритетная поддержка',
    'Shaxsiy menejer': 'Персональный менеджер',
    'API va webhook': 'API и вебхуки'
  },
  en: {
    'Bosh sahifa': 'Home',
    Imkoniyatlar: 'Features',
    Narxlar: 'Pricing',
    Fikrlar: 'Reviews',
    'Biz haqimizda': 'About us',
    Savollar: 'FAQs',
    'Bog‘lanish': 'Contact',
    Kirish: 'Sign in',
    'Bepul demo': 'Free demo',
    'Demo olish': 'Get a demo',
    'Markazingiz hajmiga mos tarif': 'A plan that fits your learning center',
    'Yashirin to‘lovlar yo‘q. Tarifni istalgan vaqtda o‘zgartirish mumkin.': 'No hidden fees. Change your plan at any time.',
    Oylik: 'Monthly',
    Yillik: 'Yearly',
    'Asosiy imkoniyatlar': 'Key features',
    'Tariflarni taqqoslash': 'Compare plans',
    Imkoniyat: 'Feature',
    Limitlar: 'Limits',
    'Har bir tarifda': 'Included in every plan',
    'O‘quvchi, guruh va fanlar': 'Students, groups, and subjects',
    'Davomat (kunlik va oylik)': 'Daily and monthly attendance',
    'To‘lov va qarzdorlik nazorati': 'Payments and debt tracking',
    'Ota-onalar uchun Telegram bot va ilova': 'Telegram bot and app for parents',
    'Hodimlar va rollar bo‘yicha ruxsatlar': 'Staff and role-based permissions',
    'Lidlar bilan ishlash': 'Lead management',
    'Boshqaruv': 'Dashboard',
    "O'quvchilar": 'Students',
    Guruhlar: 'Groups',
    Davomat: 'Attendance',
    'EduCoin do‘koni': 'EduCoin store',
    Sertifikatlar: 'Certificates',
    Lidlar: 'Leads',
    'Oylik to‘lov': 'Monthly payments',
    Moliya: 'Finance',
    Jamoa: 'Team',
    Filiallar: 'Branches',
    Hisobotlar: 'Reports',
    Sozlamalar: 'Settings',
    'Obuna va to‘lov': 'Subscription and payment',
    Navigatsiya: 'Navigation',
    'O‘qituvchilar paneli': 'Teacher panel',
    'O‘quvchilarim': 'My students',
    'Uyga vazifa': 'Homework',
    Baholash: 'Grades',
    'Ish reja': 'Lesson plan',
    'Demo · 14 kun bepul': 'Demo · 14 days free',
    'Pullik tarif': 'Paid plan',
    'Xabar yuborish': 'Send message',
    'To‘liq ism *': 'Full name *',
    'Telefon *': 'Phone *',
    'Telegram username *': 'Telegram username *',
    'Markaz nomi': 'Center name',
    'Xabar *': 'Message *',
    'Xabaringiz yuborildi!': 'Your message has been sent!',
    'Mutaxassisimiz tez orada siz bilan bog‘lanadi. Bizga ishonch bildirganingiz uchun rahmat.': 'Our specialist will contact you soon. Thank you for trusting us.',
    'Yana xabar yuborish': 'Send another message',
    'Ism Familiya': 'Full name',
    'Markazingiz nomi': 'Your center name',
    'Qanday masalada yordam kerak?': 'How can we help?',
    'Yuborilmoqda...': 'Sending...',
    'Formani yuborish orqali Maxfiylik siyosatiga rozilik bildirasiz.': 'By submitting this form, you agree to the privacy policy.',
    'Eng ommabop': 'Most popular',
    chegirma: 'discount',
    yil: 'year',
    oy: 'month',
    Telefon: 'Phone',
    Manzil: 'Address',
    'Ish vaqti': 'Business hours',
    'Bepul demo va konsultatsiya': 'Free demo and consultation',
    'Formani to‘ldiring yoki qulay kanal orqali bog‘laning. Mutaxassisimiz 30 daqiqa ichida aloqaga chiqadi.': 'Fill out the form or contact us through a channel that works for you. Our specialist will respond within 30 minutes.',
    'Barcha tariflar 14 kunlik bepul sinovni o‘z ichiga oladi. Karta talab qilinmaydi.': 'All plans include a 14-day free trial. No card required.',
    'Platforma boshqaruvi': 'Platform management',
    'EduNur egasi paneli': 'EduNur owner panel',
    Markazlar: 'Centers',
    "To'lovlar": 'Payments',
    Xabarlar: 'Messages',
    Hisobot: 'Report',
    'Sayt sozlamalari': 'Site settings',
    'Boshqaruv markazi': 'Management center',
    Markaz: 'Center',
    "O'quv jarayoni": 'Learning',
    'Xodimlar va aloqa': 'Staff and communication',
    'O‘quvchilar va guruhlar': 'Students and groups',
    'QR va qo‘lda davomat': 'QR and manual attendance',
    'Face ID davomat': 'Face ID attendance',
    'Baholash va guruh reytingi': 'Grading and group ranking',
    'Kurs dasturi va dars rejasi': 'Course curriculum and lesson plans',
    'Sertifikat generatsiyasi': 'Certificate generation',
    'Xona va jadval boshqaruvi': 'Room and schedule management',
    'Telegram o‘quvchi paneli': 'Telegram student portal',
    'O‘quvchi yutuqlari va medallar': 'Student achievements and medals',
    'EduCoin va sovg‘alar do‘koni': 'EduCoin and rewards store',
    'To‘lovlar va qarzdorlik': 'Payments and debt tracking',
    'QR tasdiqli to‘lov cheki': 'QR-verified payment receipts',
    'To‘lovni qaytarish': 'Refunds',
    'Xarajatlar hisobi': 'Expense tracking',
    'Moliyaviy hisobotlar': 'Financial reports',
    'Excel eksport': 'Excel export',
    'Xodimlar va rollar': 'Staff and roles',
    'Oylik hisoblash': 'Payroll calculation',
    'O‘qituvchilar samaradorligi': 'Teacher performance',
    'Dars eslatmalari': 'Lesson reminders',
    'Lidlar CRM': 'Lead CRM',
    'Telegram xabarlar': 'Telegram messages',
    'SMS paketi': 'SMS package',
    'Filiallar boshqaruvi': 'Branch management',
    'Kengaytirilgan hisobotlar': 'Advanced reports',
    'Ustuvor qo‘llab-quvvatlash': 'Priority support',
    'Shaxsiy menejer': 'Personal manager',
    'API va webhook': 'API and webhooks'
  }
}

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    try {
      const saved = window.localStorage.getItem(LANGUAGE_KEY)
      return LANGUAGES.some((item) => item.code === saved) ? saved : 'uz'
    } catch {
      return 'uz'
    }
  })

  useEffect(() => {
    const selected = LANGUAGES.find((item) => item.code === language) || LANGUAGES[0]
    document.documentElement.lang = selected.htmlLang
    try {
      window.localStorage.setItem(LANGUAGE_KEY, language)
    } catch {
      // Language selection still works for the current page if storage is unavailable.
    }
  }, [language])

  const value = useMemo(() => ({
    language,
    setLanguage,
    t: (text) => translations[language]?.[text] || text
  }), [language])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used within LanguageProvider.')
  return context
}

export function LanguageSelector({ dark = false }) {
  const { language, setLanguage } = useLanguage()
  const [open, setOpen] = useState(false)
  const selected = LANGUAGES.find((item) => item.code === language) || LANGUAGES[0]

  return (
    <div className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}
        className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition ${dark ? 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]' : 'border-slate-200 bg-white text-slate-600 hover:border-electric/40'}`}>
        <span aria-hidden="true" className="text-base leading-none">{selected.flag}</span>
        <span>{selected.label}</span>
        <LuChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className={`absolute right-0 top-full z-[100] mt-2 min-w-40 overflow-hidden rounded-xl border p-1 shadow-xl ${dark ? 'border-white/10 bg-[#0b1425]' : 'border-slate-200 bg-white'}`}>
          {LANGUAGES.map((item) => (
            <button type="button" role="menuitemradio" aria-checked={language === item.code} key={item.code}
              onClick={() => { setLanguage(item.code); setOpen(false) }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${language === item.code ? dark ? 'bg-white/10 text-white' : 'bg-blue-50 text-electric' : dark ? 'text-white/70 hover:bg-white/5' : 'text-slate-600 hover:bg-slate-50'}`}>
              <span aria-hidden="true" className="text-base leading-none">{item.flag}</span>
              <span>{item.label}</span>
              {language === item.code && <span className="ml-auto text-[10px]">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
