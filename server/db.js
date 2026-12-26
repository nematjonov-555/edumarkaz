import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { planModules, replaceLegacyCoinName, subscriptionModules } from './features.js'
import { isValidTenantSlug, uniqueTenantSlug } from './tenant-host.js'
import { addMonths, todayISO } from './utils.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const ROOT_DIR = path.resolve(__dirname, '..')
export const DATABASE_PATH = path.join(ROOT_DIR, 'database.json')
export const RECEIPT_DIR = path.join(__dirname, 'uploads', 'receipts')
export const PROFILE_IMAGE_DIR = path.join(__dirname, 'uploads', 'profiles')
export const PRODUCT_IMAGE_DIR = path.join(__dirname, 'uploads', 'products')
export const HOMEWORK_IMAGE_DIR = path.join(__dirname, 'uploads', 'homework')
export const HOMEWORK_SUBMISSION_DIR = path.join(__dirname, 'uploads', 'homework-submissions')
export const MATERIAL_DIR = path.join(__dirname, 'uploads', 'materials')
export const CERTIFICATE_TEMPLATE_DIR = path.join(__dirname, 'uploads', 'certificate-templates')
export const CERTIFICATE_IMAGE_DIR = path.join(__dirname, 'uploads', 'certificates')

const now = () => new Date().toISOString()

const STARTER_MODULES = {
  students: true,
  attendance: true,
  grades: true,
  homework: true,
  lessonPlans: true,
  rooms: true,
  finance: true,
  receipts: true,
  expenses: true,
  reports: true,
  team: true,
  payroll: true,
  leads: true,
  messages: true,
  telegramGroups: false,
  reminders: true,
  faceAttendance: false,
  studentPortal: false,
  achievements: false,
  educoin: false,
  liveLessons: false,
  certificates: false,
  refunds: false,
  excel: false,
  teacherEfficiency: false,
  reportsAdvanced: false,
  branches: false,
  sms: false,
  support: false,
  manager: false,
  api: false,
  appDownloads: false,
  ubuntuDownloads: false
}

const FREE_MODULES = Object.fromEntries(Object.keys(STARTER_MODULES).map((key) => [key, false]))
Object.assign(FREE_MODULES, {
  students: true,
  attendance: true,
  grades: true,
  homework: true,
  finance: true,
  receipts: true,
  team: true,
  reminders: true
})

const STANDARD_MODULES = {
  ...STARTER_MODULES,
  telegramGroups: true,
  faceAttendance: true,
  studentPortal: true,
  achievements: true,
  educoin: false,
  liveLessons: true,
  certificates: true,
  refunds: true,
  excel: true,
  teacherEfficiency: true,
  reportsAdvanced: true,
  branches: true,
  support: true,
  sms: false,
  manager: false,
  api: false,
  appDownloads: true
}

const PREMIUM_MODULES = Object.fromEntries(Object.keys(STARTER_MODULES).map((key) => [key, true]))

export const DEFAULT_SETTINGS = {
  brandName: 'EduNur',
  tagline: "O'quv markazingiz uchun yagona boshqaruv tizimi",
  phone: '+998 71 200 07 07',
  secondaryPhone: '+998 90 123 45 67',
  email: 'salom@edumarkaz.uz',
  telegram: 'https://t.me/edumarkaz_support',
  supportTelegramLink: 'https://t.me/edumarkaz_support',
  ownerContactLink: 'https://t.me/edumarkaz_support',
  address: "Toshkent shahri, Amir Temur ko'chasi 108, 4-qavat",
  workingHours: 'Dushanba–Shanba, 09:00–19:00',
  instagram: 'https://instagram.com/edumarkaz',
  cardNumber: '8600 1234 5678 9012',
  cardholderName: 'EDUMARKAZ MCHJ',
  paymentNote: "To'lov izohida markaz nomini ko'rsating.",
  companyLabel: 'markaz',
  heroStudents: '4 800+',
  heroCenters: '32',
  heroCities: '9',
  pricingTitle: 'Markazingiz hajmiga mos tarif',
  pricingDescription: 'Yashirin to‘lovlar yo‘q. Tarifni istalgan vaqtda o‘zgartirish mumkin.',
  pricingMonthlyLabel: 'Oylik',
  pricingYearlyLabel: 'Yillik',
  pricingYearlyDiscount: 15,
  pricingFootnote: 'Barcha tariflar 14 kunlik bepul sinovni o‘z ichiga oladi. Karta talab qilinmaydi.',
  pricingEnabled: true,
  pricingPlans: [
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
      modules: { ...FREE_MODULES },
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
      modules: { ...STARTER_MODULES },
      features: ['50 tagacha o‘quvchi', '3 ta xodim hisobi', 'CRM va davomat', 'Asosiy moliya hisoboti', 'Telegram qo‘llab-quvvatlash'],
      cta: 'Boshlash',
      popular: false,
      badge: 'Eng ommabop'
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
      modules: { ...STANDARD_MODULES },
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
      modules: { ...PREMIUM_MODULES },
      features: ['Cheksiz o‘quvchi', '30 ta xodim hisobi', 'Filiallar boshqaruvi', 'SMS integratsiyasi', 'Shaxsiy menejer', 'API va webhook'],
      cta: 'Bog‘lanish',
      popular: false,
      badge: 'Eng ommabop'
    }
  ]
}

export function defaultDatabase() {
  return {
    meta: {
      version: 1,
      freePlanTrialMonths: true,
      createdAt: now(),
      updatedAt: now()
    },
    owner: null,
    ownerTelegramAccount: null,
    settings: { ...DEFAULT_SETTINGS },
    companies: [],
    users: [],
    students: [],
    groups: [],
    waitlist: [],
    branches: [],
    attendance: [],
    homeworkChecks: [],
    lessonMaterials: [],
    grades: [],
    teacherPlans: [],
    teacherPlanCategories: [],
    staffTasks: [],
    leads: [],
    payments: [],
    contactMessages: [],
    reviews: [],
    activity: [],
    ownerReports: [],
    sessions: [],
    studentStoreProducts: [],
    studentCoinTransactions: [],
    studentPurchases: [],
    studentNotifications: [],
    parentNotifications: [],
    parentSmsNotifications: [],
    studentCoinAwards: [],
    studentAchievementAwards: [],
    studentMovements: [],
    testQuestions: [],
    testAssignments: [],
    testAttempts: [],
    testCategories: [],
    emailVerificationChallenges: [],
    passwordResetChallenges: [],
    twoFactorChallenges: [],
    certificateTemplates: [],
    certificates: [],
    aiChatHistory: [],
    aiUsage: [],
    aiActions: [],
    chatMessages: []
  }
}

let tail = Promise.resolve()

export async function initDatabase() {
  await fs.mkdir(RECEIPT_DIR, { recursive: true })
  await fs.mkdir(PROFILE_IMAGE_DIR, { recursive: true })
  await fs.mkdir(PRODUCT_IMAGE_DIR, { recursive: true })
  await fs.mkdir(HOMEWORK_IMAGE_DIR, { recursive: true })
  await fs.mkdir(HOMEWORK_SUBMISSION_DIR, { recursive: true })
  await fs.mkdir(MATERIAL_DIR, { recursive: true })
  await fs.mkdir(CERTIFICATE_TEMPLATE_DIR, { recursive: true })
  await fs.mkdir(CERTIFICATE_IMAGE_DIR, { recursive: true })
  let exists = true
  try {
    await fs.access(DATABASE_PATH)
  } catch {
    exists = false
  }
  if (!exists) {
    const db = defaultDatabase()
    await writeDatabase(db)
    return
  }
  const db = await readDatabase()
  let changed = false
  const base = defaultDatabase()
  for (const key of Object.keys(base)) {
    if (db[key] === undefined) {
      db[key] = base[key]
      changed = true
    }
  }
  if (!db.settings || typeof db.settings !== 'object') {
    db.settings = { ...DEFAULT_SETTINGS }
    changed = true
  } else {
    if (db.settings.brandName === 'EduMarkaz') {
      db.settings.brandName = 'EduNur'
      changed = true
    }
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (db.settings[key] === undefined) {
        db.settings[key] = DEFAULT_SETTINGS[key]
        changed = true
      }
    }
    if (!Array.isArray(db.settings.pricingPlans)) {
      db.settings.pricingPlans = DEFAULT_SETTINGS.pricingPlans.map((plan) => ({ ...plan }))
      changed = true
    } else {
      const defaultPlans = new Map(DEFAULT_SETTINGS.pricingPlans.map((plan) => [plan.id, plan]))
      db.settings.pricingPlans = db.settings.pricingPlans.map((originalPlan) => {
        const plan = replaceLegacyCoinName(originalPlan)
        const defaults = defaultPlans.get(plan.id)
        const migrated = {
          ...plan,
          maxStudents: Number.isSafeInteger(Number(plan.maxStudents)) && Number(plan.maxStudents) >= 0
            ? Number(plan.maxStudents)
            : defaults?.maxStudents ?? 0,
          maxTeachers: Number.isSafeInteger(Number(plan.maxTeachers)) && Number(plan.maxTeachers) >= 0
            ? Number(plan.maxTeachers)
            : defaults?.maxTeachers ?? 0,
          maxBranches: Number.isSafeInteger(Number(plan.maxBranches)) && Number(plan.maxBranches) >= 0
            ? Number(plan.maxBranches)
            : defaults?.maxBranches ?? 0,
          faceAttendance: typeof plan.faceAttendance === 'boolean'
            ? plan.faceAttendance
            : Boolean(defaults?.faceAttendance),
          studentPortal: typeof plan.studentPortal === 'boolean'
            ? plan.studentPortal
            : Boolean(defaults?.studentPortal),
          educoin: typeof plan.educoin === 'boolean'
            ? plan.educoin
            : Boolean(defaults?.educoin),
          modules: {
            ...(defaults?.modules || {}),
            ...(plan.modules && typeof plan.modules === 'object' ? plan.modules : {}),
            telegramGroups: typeof plan.modules?.telegramGroups === 'boolean'
              ? plan.modules.telegramGroups
              : defaults?.modules?.telegramGroups ?? true,
            ...(typeof plan.faceAttendance === 'boolean' ? { faceAttendance: plan.faceAttendance } : {}),
            ...(typeof plan.studentPortal === 'boolean' ? { studentPortal: plan.studentPortal } : {}),
            ...(typeof plan.educoin === 'boolean' ? { educoin: plan.educoin } : {})
          }
        }
        if (JSON.stringify(migrated) !== JSON.stringify(originalPlan)) changed = true
        return migrated
      })
    }
    const freePlan = DEFAULT_SETTINGS.pricingPlans.find((plan) => plan.id === 'free')
    if (freePlan && !db.settings.pricingPlans.some((plan) => plan.id === 'free')) {
      db.settings.pricingPlans.unshift({ ...freePlan, modules: { ...freePlan.modules } })
      changed = true
    }
    if (!db.meta.freePlanTrialMonths) {
      const currentFree = db.settings.pricingPlans.find((plan) => plan.id === 'free')
      if (currentFree && freePlan) {
        currentFree.description = freePlan.description
        currentFree.maxStudents = freePlan.maxStudents
        currentFree.maxTeachers = freePlan.maxTeachers
        currentFree.maxBranches = freePlan.maxBranches
        currentFree.features = [...freePlan.features]
      }
      const trialEnd = addMonths(todayISO(), 3)
      for (const company of db.companies) {
        if (company.subscription?.planId !== 'free') continue
        if (currentFree) {
          company.subscription.maxStudents = currentFree.maxStudents
          company.subscription.maxTeachers = currentFree.maxTeachers
          company.subscription.maxBranches = currentFree.maxBranches
        }
        if (!company.subscription.paidThrough) company.subscription.paidThrough = trialEnd
      }
      db.meta.freePlanTrialMonths = true
      changed = true
    }
  }
  const activePlans = new Map((db.settings.pricingPlans || []).map((plan) => [plan.id, plan]))
  const assignedTenantSlugs = new Set()
  const assignedTenantCompanies = []
  for (const company of db.companies) {
    const slug = String(company.tenantSlug || '').trim().toLowerCase()
    if (!isValidTenantSlug(slug) || assignedTenantSlugs.has(slug)) {
      company.tenantSlug = uniqueTenantSlug(assignedTenantCompanies, company.name)
      changed = true
    }
    assignedTenantSlugs.add(company.tenantSlug)
    assignedTenantCompanies.push({ tenantSlug: company.tenantSlug })
    if (!company.subscription) continue
    const plan = activePlans.get(company.subscription.planId)
    const free = company.subscription.planId === 'free'
    if (company.subscription.free !== free) {
      company.subscription.free = free
      changed = true
    }
    if (company.subscription.maxStudents === undefined) {
      company.subscription.maxStudents = Number(plan?.maxStudents ?? 0)
      changed = true
    }
    if (company.subscription.maxTeachers === undefined) {
      company.subscription.maxTeachers = Number(plan?.maxTeachers ?? 0)
      changed = true
    }
    if (company.subscription.maxBranches === undefined) {
      company.subscription.maxBranches = Number(plan?.maxBranches ?? 0)
      changed = true
    }
    const modules = plan ? planModules(plan) : subscriptionModules(company.subscription)
    if (JSON.stringify(company.subscription.modules) !== JSON.stringify(modules)) {
      company.subscription.modules = { ...modules }
      changed = true
    }
    for (const key of ['faceAttendance', 'studentPortal', 'educoin']) {
      if (company.subscription[key] !== Boolean(modules[key])) {
        company.subscription[key] = Boolean(modules[key])
        changed = true
      }
    }
  }
  if (changed) await writeDatabase(db)
}

export async function readDatabase() {
  const raw = await fs.readFile(DATABASE_PATH, 'utf8')
  return JSON.parse(raw)
}

export async function writeDatabase(db) {
  db.meta = { ...(db.meta || {}), updatedAt: now() }
  const tmp = `${DATABASE_PATH}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8')
  await fs.rename(tmp, DATABASE_PATH)
}

export function mutateDatabase(mutator) {
  const run = tail.then(async () => {
    const db = await readDatabase()
    const result = await mutator(db)
    await writeDatabase(db)
    return result
  })
  tail = run.then(() => undefined, () => undefined)
  return run
}

export function newId() {
  return crypto.randomUUID()
}

export function publicUser(user) {
  if (!user) return null
  return {
    id: user.id,
    role: user.role,
    fullName: user.fullName,
    login: user.login,
    phone: user.phone || '',
    telegramPhone: user.telegramPhone || '',
    profilePhoto: user.profilePhoto || '',
    companyId: user.companyId || null,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt || null,
    twoFactorEnabled: Boolean(user.twoFactor?.enabled)
  }
}

export function companySummary(db, company) {
  if (!company) return null
  const users = db.users.filter((u) => u.companyId === company.id && !u.deletedAt)
  const boss = users.find((u) => u.role === 'boshliq' && !u.deletedAt)
  const today = new Date().toISOString().slice(0, 10)
  const paidThrough = company.subscription?.paidThrough || null
  const free = Boolean(company.subscription?.free || company.subscription?.planId === 'free')
  const active = Boolean(paidThrough && paidThrough >= today)
  return {
    id: company.id,
    name: company.name,
    tenantSlug: company.tenantSlug || '',
    label: company.label || 'markaz',
    phone: company.phone || '',
    email: company.email || '',
    address: company.address || '',
    status: company.status || 'active',
    createdAt: company.createdAt,
    subscription: {
      monthlyFee: Number(company.subscription?.monthlyFee || 0),
      billingAmount: Number(company.subscription?.billingAmount ?? company.subscription?.monthlyFee ?? 0),
      billingPeriod: company.subscription?.billingPeriod || 'monthly',
      trial: Boolean(company.subscription?.trial),
      free,
      planId: company.subscription?.planId || '',
      planName: company.subscription?.planName || '',
      maxStudents: Number(company.subscription?.maxStudents ?? 0),
      maxTeachers: Number(company.subscription?.maxTeachers ?? 0),
      maxBranches: Number(company.subscription?.maxBranches ?? 0),
      faceAttendance: Boolean(company.subscription?.faceAttendance),
      studentPortal: Boolean(company.subscription?.studentPortal),
      educoin: Boolean(company.subscription?.educoin),
      modules: subscriptionModules(company.subscription),
      paidThrough,
      active,
      paymentDetails: company.subscription?.paymentDetails || {},
      lastPaymentAt: company.subscription?.lastPaymentAt || null
    },
    boss: boss ? publicUser(boss) : null,
    userCount: users.length,
    studentCount: db.students.filter((s) => s.companyId === company.id && !s.deletedAt).length,
    groupCount: db.groups.filter((g) => g.companyId === company.id && !g.deletedAt).length,
    branchCount: (db.branches || []).filter((branch) => branch.companyId === company.id && !branch.deletedAt).length
  }
}
