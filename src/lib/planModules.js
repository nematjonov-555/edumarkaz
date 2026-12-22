export const PLAN_MODULE_GROUPS = [
  {
    title: "O'quv jarayoni",
    items: [
      { key: 'students', label: "O‘quvchilar va guruhlar" },
      { key: 'attendance', label: 'QR va qo‘lda davomat' },
      { key: 'faceAttendance', label: 'Face ID davomat' },
      { key: 'grades', label: 'Baholash va guruh reytingi' },
      { key: 'homework', label: 'Uyga vazifa' },
      { key: 'lessonPlans', label: 'Kurs dasturi va dars rejasi' },
      { key: 'certificates', label: 'Sertifikat generatsiyasi' },
      { key: 'rooms', label: 'Xona va jadval boshqaruvi' },
      { key: 'studentPortal', label: 'Telegram o‘quvchi paneli' },
      { key: 'achievements', label: 'O‘quvchi yutuqlari va medallar' },
      { key: 'educoin', label: 'EduCoin va sovg‘alar do‘koni' },
      { key: 'liveLessons', label: 'Onlayn darslar va jonli efir' }
    ]
  },
  {
    title: 'Moliya',
    items: [
      { key: 'finance', label: 'To‘lovlar va qarzdorlik' },
      { key: 'receipts', label: 'QR tasdiqli to‘lov cheki' },
      { key: 'refunds', label: 'To‘lovni qaytarish' },
      { key: 'expenses', label: 'Xarajatlar hisobi' },
      { key: 'reports', label: 'Moliyaviy hisobotlar' },
      { key: 'excel', label: 'Excel eksport' }
    ]
  },
  {
    title: 'Xodimlar va aloqa',
    items: [
      { key: 'team', label: 'Xodimlar va rollar' },
      { key: 'payroll', label: 'Oylik hisoblash' },
      { key: 'teacherEfficiency', label: 'O‘qituvchilar samaradorligi' },
      { key: 'reminders', label: 'Dars eslatmalari' },
      { key: 'leads', label: 'Lidlar CRM' },
      { key: 'messages', label: 'Telegram xabarlar' },
      { key: 'telegramGroups', label: 'Telegram guruhlar avtomatizatsiyasi' },
      { key: 'sms', label: 'SMS paketi' }
    ]
  },
  {
    title: 'Boshqaruv',
    items: [
      { key: 'branches', label: 'Filiallar boshqaruvi' },
      { key: 'reportsAdvanced', label: 'Kengaytirilgan hisobotlar' },
      { key: 'support', label: 'Ustuvor qo‘llab-quvvatlash' },
      { key: 'manager', label: 'Shaxsiy menejer' },
      { key: 'api', label: 'API va webhook' },
      { key: 'learningCenterMap', label: 'Ommaviy o‘quv markazlari xaritasi' },
      { key: 'appDownloads', label: 'Android va Windows ilovasi' },
      { key: 'ubuntuDownloads', label: 'Ubuntu ilovasini yuklab olish' }
    ]
  }
]

export function planModuleEnabled(plan, key) {
  if (!plan) return false
  if (plan.modules && typeof plan.modules[key] === 'boolean') return plan.modules[key]
  if (['studentPortal', 'educoin', 'faceAttendance'].includes(key)) return Boolean(plan[key])
  return false
}

const ALL_MODULE_KEYS = PLAN_MODULE_GROUPS.flatMap((group) => group.items.map((item) => item.key))
const buildModules = (enabledKeys) => Object.fromEntries(ALL_MODULE_KEYS.map((key) => [key, enabledKeys.includes(key)]))

const FREE_KEYS = ['students', 'attendance', 'grades', 'homework', 'finance', 'receipts', 'team', 'reminders']
const STARTER_KEYS = [
  'students', 'attendance', 'grades', 'homework', 'lessonPlans', 'rooms',
  'finance', 'receipts', 'expenses', 'reports', 'team', 'payroll', 'leads', 'messages', 'reminders'
]
const STANDARD_KEYS = [
  ...STARTER_KEYS, 'telegramGroups', 'faceAttendance', 'studentPortal', 'achievements', 'liveLessons', 'certificates',
  'refunds', 'excel', 'teacherEfficiency', 'reportsAdvanced', 'branches', 'support', 'appDownloads', 'learningCenterMap'
]

export const DEFAULT_PRICING_PLANS = [
  {
    id: 'free',
    name: 'Bepul',
    description: 'Yangi markazlar uchun 3 oylik bepul boshlash imkoniyati.',
    monthlyPrice: 0,
    maxStudents: 20,
    maxTeachers: 1,
    maxBranches: 1,
    studentPortal: false,
    educoin: false,
    modules: buildModules(FREE_KEYS),
    features: ['3 oy bepul foydalanish', '20 tagacha o‘quvchi', '1 ta xodim hisobi', 'O‘quvchi va davomat', 'Baholash va uyga vazifa', 'Asosiy moliya'],
    cta: 'Bepul boshlash',
    popular: false,
    badge: 'Bepul'
  },
  {
    id: 'starter',
    name: 'Boshlang‘ich',
    description: 'Endi boshlayotgan kichik markazlar uchun.',
    monthlyPrice: 499000,
    maxStudents: 50,
    maxTeachers: 3,
    maxBranches: 1,
    studentPortal: false,
    educoin: false,
    modules: buildModules(STARTER_KEYS),
    features: ['50 tagacha o‘quvchi', '3 ta xodim hisobi', 'CRM va davomat', 'Asosiy moliya hisoboti', 'Telegram qo‘llab-quvvatlash'],
    cta: 'Boshlash',
    popular: false,
    badge: 'Boshlang‘ich'
  },
  {
    id: 'standard',
    name: 'Standart',
    description: 'O‘sayotgan markazlar uchun eng ommabop tanlov.',
    monthlyPrice: 899000,
    maxStudents: 200,
    maxTeachers: 10,
    maxBranches: 3,
    studentPortal: true,
    educoin: false,
    modules: buildModules(STANDARD_KEYS),
    features: ['200 tagacha o‘quvchi', '10 ta xodim hisobi', 'To‘liq CRM + ERP', 'Ota-ona eslatmalari', 'Kengaytirilgan hisobotlar', 'Ustuvor qo‘llab-quvvatlash'],
    cta: 'Tanlash',
    popular: true,
    badge: 'Eng ommabop'
  },
  {
    id: 'premium',
    name: 'Premium',
    description: 'Ko‘p filialli va yirik o‘quv markazlari uchun.',
    monthlyPrice: 1490000,
    maxStudents: 0,
    maxTeachers: 30,
    maxBranches: 0,
    studentPortal: true,
    educoin: true,
    faceAttendance: true,
    modules: buildModules(ALL_MODULE_KEYS),
    features: ['Cheksiz o‘quvchi', '30 ta xodim hisobi', 'Filiallar boshqaruvi', 'SMS integratsiyasi', 'Shaxsiy menejer', 'API va webhook'],
    cta: 'Bog‘lanish',
    popular: false,
    badge: 'Premium'
  }
]
