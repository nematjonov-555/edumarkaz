const GEMINI_API_KEY = String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim()
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'
const configuredModel = String(process.env.GEMINI_MODEL || '').trim()
const GEMINI_MODEL = !configuredModel || /^(?:models\/)?gemini-2\.5-flash$/i.test(configuredModel)
  ? DEFAULT_GEMINI_MODEL
  : configuredModel.replace(/^models\//i, '')
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta'

const MAX_MESSAGES = 12
const MAX_MESSAGE_LENGTH = 4000
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX = 20

const rateBuckets = new Map()

const SITE_GUIDE = `
# EduNur platformasi bo'yicha yo'riqnoma

## Umumiy
EduNur — o'quv markazlari uchun CRM/ERP va o'quvchi/ota-ona portali. Tizimda 4 xil panel bor:
platforma egasi (owner), o'quv markazi (boshliq, menejer, o'qituvchi), o'quvchi va ota-ona.
Sayt uz/ru/en tillarida ishlaydi. Til yuqoridagi til tanlagichdan almashtiriladi.

## Ochiq sahifalar (login talab qilmaydi)
- Bosh sahifa: platforma haqida ma'lumot, markazlar va fikrlar.
- Narxlar: tariflar va modullar ro'yxati.
- Markazlar xaritasi: yaqin o'quv markazlarini xaritada ko'rish va ariza qoldirish.
- Fikrlar: markazlar sharhlari.
- Bog'lanish: aloqa formasi.
- Ro'yxatdan o'tish: yangi markaz uchun hisob yaratish (email tasdiqlanadi).
- Bepul boshlash: bepul sinov/tarif bilan boshlash.
- Kirish: mavjud hisobga login va parol bilan kirish.
- Oferta va Maxfiylik: huquqiy hujjatlar.

## Telegram bot va Mini App
- Botga /start yuboriladi, so'ng "Telefon raqamni ulashish" tugmasi bosilib raqam tasdiqlanadi.
- Ota-ona bo'lsa /ota-ona buyrug'i yuboriladi va o'z raqami ulashiladi.
- Har bir xabarda "Dasturga" inline tugmasi bor — u o'quvchi panelini ochadi.
- Test yuborilganda "Testni boshlash" inline tugmasi aynan shu testni ochadi.
- Mini App ichida QR davomat kartasini yuklab olish yoki botga yuborish mumkin.

## O'quvchi paneli (oquvchi)
Pastdagi menyu: Bosh sahifa, Yutuqlar, EduCoin, Xabarlar, Sozlamalar.
- Bosh sahifa: guruh, dars jadvali, yaqin vazifalar, testlar va natijalar.
- Guruh bo'limi: guruh ma'lumotlari, o'qituvchi, davomat, baholar va vazifalar.
- Vazifalar: vazifa sanasi, holati (topshirildi/topshirilmadi) va izoh.
- Davomat: oylik davomat tarixi.
- Baholar: o'qituvchi qo'ygan baholar va o'rtacha ko'rsatkich.
- Yutuqlar: nishonlar, leaderboard va EduCoin mukofotlari.
- EduCoin: do'kon mahsulotlari, sotib olish so'rovi va tarix.
- Xabarlar: test, vazifa, eslatma va boshqa bildirishnomalar.
- Sozlamalar: til va bildirishnoma sozlamalari.
- Test: "Testni boshlash" bosilsa test ochiladi; vaqt, savollar va urinishlar ko'rsatiladi.
- QR davomat kartasi: sozlamalar yoki bosh sahifadagi QR tugmasi orqali ochiladi.

## Ota-ona paneli (ota-ona)
Menyu: Umumiy, Davomat, Baholar, Vazifalar, Yutuqlar.
- Umumiy: farzandning guruhlari, o'qituvchilari va umumiy natijalari.
- Davomat: farzandning oylik davomati.
- Baholar: baholar va o'rtacha ko'rsatkich.
- Vazifalar: bajarilgan yoki bajarilmagan vazifalar.
- Yutuqlar: nishonlar va EduCoin.
Ota-ona paneli farzandning telefon raqami orqali tasdiqlanadi.

## O'qituvchi paneli (oqituvchi / xodim)
Menyu: O'quvchilar, Davomat, Vazifalar, Baholash, Ish reja, Jonli efir, Testlar, Moliya, Sertifikatlar.
- O'quvchilar: o'z guruhlaridagi o'quvchilar ro'yxati va kartasi.
- Davomat: guruh bo'yicha davomat belgilash; yuz orqali davomat ham mumkin.
- Vazifalar: uy vazifasini yaratish, rasm biriktirish va tekshirish.
- Baholash: o'quvchilarga baho qo'yish.
- Ish reja: dars rejalari va mavzular.
- Jonli efir: onlayn dars xonasi yaratish va o'quvchilarni tasdiqlash.
- Testlar: test yaratish, savollar tanlash va guruhga yuborish.
- Moliya: o'z oyligi va yig'ilgan to'lovlar.
- Sertifikatlar: o'quvchiga sertifikat yaratish.

## O'quv markazi paneli (boshliq va menejer)
Menyu: Boshqaruv, O'quvchilar, Guruhlar, Davomat, EduCoin do'koni, Sertifikatlar, Lidlar,
Oylik to'lov, Moliya, Jamoa, Filiallar, Hisobotlar, Xarita, Xarita arizalari, Sozlamalar, Obuna va to'lov.
- Boshqaruv: faol o'quvchilar, guruhlar, oylik tushum va qarzdorlik.
- O'quvchilar: o'quvchi qo'shish, tahrirlash, guruhga biriktirish, balans va to'lovlar.
- Guruhlar: guruh yaratish, o'qituvchi, jadval, xona va o'quvchilarni biriktirish.
- Davomat: guruh bo'yicha davomat, QR yoki yuz orqali.
- EduCoin do'koni: mahsulotlar, narxlar va xarid so'rovlarini tasdiqlash.
- Sertifikatlar: shablon yuklash va sertifikat generatsiyasi.
- Lidlar: potensial o'quvchilar, bosqichlar va o'quvchiga aylantirish.
- Oylik to'lov: o'quvchi to'lovini qayd etish va qarzdorlik.
- Moliya: kirim-chiqim, xarajatlar, cheklar va qaytarimlar.
- Jamoa: xodim qo'shish, rollar, parol va oylik (KPI).
- Filiallar: yangi filial, manzil va filial administratori.
- Hisobotlar: tushum, lidlar konversiyasi va guruh samaradorligi (CSV).
- Xarita: markazni xaritada ko'rsatish sozlamalari.
- Xarita arizalari: xaritadan kelgan arizalarni ko'rish.
- Sozlamalar: markaz nomi, tarif, modullar va boshqa sozlamalar.
- Obuna va to'lov: tarifni yangilash va to'lov holati.

## Platforma egasi paneli (owner)
Menyu: Boshqaruv, Markazlar, Xarita arizalari, To'lovlar, Xabarlar, Hisobot, Sayt sozlamalari.
- Boshqaruv: umumiy statistika.
- Markazlar: markaz yaratish, tarif va modullarni boshqarish.
- Xarita arizalari: markazlarning xarita uchun arizalari.
- To'lovlar: markazlarning obuna to'lovlari.
- Xabarlar: markazlarga xabar yuborish.
- Hisobot: platforma daromadi va statistikasi.
- Sayt sozlamalari: landing, narxlar va boshqa sayt sozlamalari.

## Ko'p so'raladigan amallar
- O'quvchi qo'shish: Markaz paneli -> O'quvchilar -> "O'quvchi qo'shish" -> ism, telefon, guruh va to'lovni kiritish -> Saqlash.
- Guruh yaratish: Guruhlar -> "Guruh qo'shish" -> nom, o'qituvchi, jadval, xona -> Saqlash.
- Davomat: Davomat -> guruh va sanani tanlash -> o'quvchilar holatini belgilash -> Saqlash.
- To'lov qayd etish: Oylik to'lov -> o'quvchini topish -> guruh va summani tanlash -> Qayd etish.
- Uy vazifasi: O'qituvchi paneli -> Vazifalar -> guruh va sana -> vazifa matni/rasmi -> Saqlash.
- Test yaratish: O'qituvchi paneli -> Testlar -> mavzu va savollar soni -> guruhni tanlash -> Yuborish.
- Xodim qo'shish: Jamoa -> "Xodim qo'shish" -> ism, login, telefon, rol va parol.
- Sertifikat: Sertifikatlar -> shablon yuklash -> o'quvchi va yo'nalish -> Yaratish.
`

const ROLE_LABELS = {
  student: "o'quvchi",
  parent: "ota-ona",
  teacher: "o'qituvchi",
  company: "o'quv markazi xodimi (boshliq yoki menejer)",
  owner: 'platforma egasi',
  visitor: 'sayt mehmoni'
}

const DO_MY_WORK = /(ishlab|bajarib|tayyorlab|yechib|hal\s*qilib|to[‘'’]?g[‘'’]?rilab)\s+ber|javobini\s+(yoz|aytib\s+ber)|vazifani\s+(qil|bajar)/i
const HOMEWORK_WORDS = /(vazifa|uy\s*vazifa|topshiriq|test|misol|masala|mashq|amaliy)/i

export function aiConfigured() {
  return Boolean(GEMINI_API_KEY)
}

export function normalizeRole(role, userRole = '') {
  if (role === 'student' || role === 'parent' || role === 'teacher' || role === 'company' || role === 'owner' || role === 'visitor') return role
  if (userRole === 'owner') return 'owner'
  if (userRole === 'xodim') return 'teacher'
  if (role === 'company') return 'company'
  return 'company'
}

export function studentHomeworkRefusal(text) {
  const value = String(text || '')
  if (!DO_MY_WORK.test(value)) return ''
  if (HOMEWORK_WORDS.test(value)) {
    return "Kechirasiz, tayyor uy vazifasini yoki topshiriqni ishlab bera olmayman. Lekin mavzuni tushuntirib, qadam-baqadam yo'l ko'rsatib yordam beraman. Qaysi qismida qiynalayapsiz?"
  }
  return "Kechirasiz, ishni siz uchun bajarib bera olmayman. Lekin tushuntirib, qadam-baqadam yordam beraman. Qaysi qadamni tushunmayapsiz?"
}

const ASSISTANT_ACTION_FORMAT = `
Javobni har doim faqat quyidagi JSON formatida ber: {"reply":"foydalanuvchiga javob","action":null}.
Agar ruxsat berilgan paneldagi o'zgarish so'ralsa, bajariladigan faqat BITTA amalni action ichida taklif qil:
{"reply":"Qisqa izoh va tasdiqlash so'rovi","action":{"summary":"Odam tushunadigan amal tavsifi","method":"PATCH","path":"/company/students/ID","body":{"...":"..."}}}
Bir nechta mustaqil amal so'ralsa, actions massividan foydalan: {"reply":"...","actions":[{"summary":"...","method":"POST","path":"...","body":{}}]}.
Hech qachon amalni bajarilgan deb aytma. Bajarish uchun UI tasdig'i shart. Yetarli ma'lumot, aniq yozuv IDsi yoki maydon qiymati bo'lmasa, action=null qilib aniqlashtiruvchi savol ber.
Amal yo'li va JSON tanasi faqat foydalanuvchi so'ragan o'zgarishni bajarsin; yashirin qo'shimcha o'zgarish kiritma.
`

const COMPANY_ACTION_GUIDE = `
Ruxsat etilgan o'quv markazi amallari (faqat o'z markazida, ID aniq bo'lsa):
- O'quvchi: POST /company/students; PATCH yoki DELETE /company/students/{id}
- Guruh: POST /company/groups; PATCH yoki DELETE /company/groups/{id}
- Lid: POST /company/leads; PATCH yoki DELETE /company/leads/{id}; POST /company/leads/{id}/convert
- To'lov qaydi: POST /company/payments
- Filial: POST /company/branches; PATCH yoki DELETE /company/branches/{id}
- Rahbar: PUT /company/learning-center yoki PATCH /company/settings (faqat boshliq)
- O'qituvchi amallari: POST /company/teacher/plans, /company/teacher/groups/{id}/progress,
  /company/teacher/groups/{id}/attendance, /company/teacher/groups/{id}/homework,
  /company/teacher/groups/{id}/grades, /company/teacher/tests/questions,
  /company/test-categories, /company/teacher/tests/assign, /company/teacher/groups/{id}/reminder,
  /company/certificates.
API tanasiga faqat kerakli maydonlarni qo'sh. O'quvchi, guruh, lid yoki filialni tahrirlash/o'chirishda ID so'ralmagan bo'lsa, avval foydalanuvchidan aniq ID so'ra.
Eslatma, vazifa, test yoki ish reja matnini so'rasa, foydalanuvchi tilida tayyor, qisqa va amaliy variant ber.
Kunlik/haftalik tavsiyalar uchun kontekstdagi qarzdorlik, ochiq lidlar, guruhlar, to'lovlar va davomatsizlik ko'rsatkichlarini hisobga olib, xavf darajasi va keyingi aniq qadamni ayt.
`

const OWNER_ACTION_GUIDE = `
Ruxsat etilgan platforma egasi amallari:
- Markaz ma'lumotlari: PATCH /owner/companies/{id}
- Markaz obunasi: PATCH /owner/companies/{id}/subscription
- Markazni o'chirish: DELETE /owner/companies/{id}
- To'lovni ko'rib chiqish: POST /owner/payments/{id}/review (body: {"decision":"approved"} yoki {"decision":"rejected","reason":"..."})
- Sayt sozlamalari: PUT /owner/settings
- Xabar holati: PATCH /owner/messages/{id}
- Xarita arizasi: PATCH /owner/learning-center-inquiries/{id}
Markaz yoki yozuv IDsi aniq bo'lmasa, uni so'ra. Hech qachon parol, login, maxfiy kalit yoki credential bilan ishlaydigan amal taklif qilma.
`

function isSafeActionPath(role, actorRole, action) {
  const method = String(action?.method || '').toUpperCase()
  const route = String(action?.path || '')
  if (!route.startsWith('/') || route.includes('..') || route.includes('?') || route.includes('#')) return false

  const companyEntityId = '(?:[A-Za-z0-9_-]+)'
  const companyActions = [
    ['POST', /^\/company\/students$/],
    ['PATCH', new RegExp(`^/company/students/${companyEntityId}$`)],
    ['DELETE', new RegExp(`^/company/students/${companyEntityId}$`)],
    ['POST', /^\/company\/groups$/],
    ['PATCH', new RegExp(`^/company/groups/${companyEntityId}$`)],
    ['DELETE', new RegExp(`^/company/groups/${companyEntityId}$`)],
    ['POST', /^\/company\/leads$/],
    ['PATCH', new RegExp(`^/company/leads/${companyEntityId}$`)],
    ['DELETE', new RegExp(`^/company/leads/${companyEntityId}$`)],
    ['POST', new RegExp(`^/company/leads/${companyEntityId}/convert$`)],
    ['POST', /^\/company\/payments$/],
    ['POST', /^\/company\/branches$/],
    ['PATCH', new RegExp(`^/company/branches/${companyEntityId}$`)],
    ['DELETE', new RegExp(`^/company/branches/${companyEntityId}$`)],
    ['POST', /^\/company\/teacher\/plans$/],
    ['POST', new RegExp(`^/company/teacher/groups/${companyEntityId}/progress$`)],
    ['POST', new RegExp(`^/company/teacher/groups/${companyEntityId}/attendance$`)],
    ['POST', new RegExp(`^/company/teacher/groups/${companyEntityId}/homework$`)],
    ['POST', new RegExp(`^/company/teacher/groups/${companyEntityId}/grades$`)],
    ['POST', new RegExp(`^/company/teacher/groups/${companyEntityId}/reminder$`)],
    ['POST', /^\/company\/teacher\/tests\/questions$/],
    ['POST', /^\/company\/test-categories$/],
    ['POST', /^\/company\/teacher\/tests\/assign$/],
    ['POST', /^\/company\/certificates$/]
  ]
  if ((role === 'company' || role === 'teacher') && ['boshliq', 'menejer', 'xodim'].includes(actorRole)) {
    if (actorRole === 'xodim') {
      return companyActions.some(([allowedMethod, pattern]) => allowedMethod === method && pattern.test(route)) &&
        !/^\/company\/(?:students|groups|leads|payments|branches)(?:\/|$)/.test(route)
    }
    if (companyActions.some(([allowedMethod, pattern]) => allowedMethod === method && pattern.test(route))) return true
    return actorRole === 'boshliq' && (
      (method === 'PUT' && route === '/company/learning-center') ||
      (method === 'PATCH' && route === '/company/settings')
    )
  }
  if (role !== 'owner' || actorRole !== 'owner') return false
  return (
    (method === 'PATCH' && new RegExp(`^/owner/companies/${companyEntityId}$`).test(route)) ||
    (method === 'PATCH' && new RegExp(`^/owner/companies/${companyEntityId}/subscription$`).test(route)) ||
    (method === 'DELETE' && new RegExp(`^/owner/companies/${companyEntityId}$`).test(route)) ||
    (method === 'POST' && new RegExp(`^/owner/payments/${companyEntityId}/review$`).test(route)) ||
    (method === 'PUT' && route === '/owner/settings') ||
    (method === 'PATCH' && new RegExp(`^/owner/messages/${companyEntityId}$`).test(route)) ||
    (method === 'PATCH' && new RegExp(`^/owner/learning-center-inquiries/${companyEntityId}$`).test(route))
  )
}

export function validateAssistantAction(role, actorRole, action) {
  if (!action || typeof action !== 'object' || Array.isArray(action)) return null
  const method = String(action.method || '').toUpperCase()
  const route = String(action.path || '')
  if (!isSafeActionPath(role, actorRole, { ...action, method, path: route })) return null
  if (!action.body || typeof action.body !== 'object' || Array.isArray(action.body)) return null
  let bodySize = 0
  try {
    bodySize = Buffer.byteLength(JSON.stringify(action.body))
  } catch {
    return null
  }
  if (bodySize > 12_000) return null
  return {
    method,
    path: route,
    body: action.body,
    summary: String(action.summary || '').trim().slice(0, 300) || 'So‘ralgan o‘zgarish'
  }
}

export function parseAssistantOutput(rawOutput, role, actorRole) {
  const raw = String(rawOutput || '').trim()
  const candidate = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try {
    const parsed = JSON.parse(candidate)
    if (!parsed || typeof parsed.reply !== 'string') return { reply: raw, action: null }
    const actionList = Array.isArray(parsed.actions) ? parsed.actions : (parsed.action ? [parsed.action] : [])
    const actions = actionList
      .map((action) => validateAssistantAction(role, actorRole, action))
      .filter(Boolean)
      .slice(0, 5)
    if (actionList.length && !actions.length) {
      return {
        reply: 'Bu amal ushbu panelda ruxsat etilmagan yoki kerakli ma’lumot yetishmaydi. Iltimos, so‘rovni aniqlashtiring.',
        action: null
      }
    }
    return {
      reply: parsed.reply.trim(),
      action: actions.length === 1 ? actions[0] : null,
      actions: actions.length > 1 ? actions : undefined
    }
  } catch {
    return { reply: raw, action: null }
  }
}

export function buildAssistantContext(role, actorRole = '', db = null, company = null) {
  if (!db) return ''
  const normalized = normalizeRole(role)
  if (normalized === 'company' || normalized === 'teacher') {
    if (!company) return ''
    const companyId = company.id
    const students = (db.students || []).filter((entry) => entry.companyId === companyId && !entry.deletedAt)
    const activeStudents = students.filter((entry) => entry.status === 'faol')
    const groups = (db.groups || []).filter((entry) => entry.companyId === companyId && !entry.deletedAt)
    const leads = (db.leads || []).filter((entry) => entry.companyId === companyId && !entry.deletedAt)
    const payments = (db.payments || []).filter((entry) => entry.companyId === companyId)
    const monthPrefix = new Date().toISOString().slice(0, 7)
    const monthPayments = payments
      .filter((entry) => String(entry.paidAt || '').startsWith(monthPrefix))
      .reduce((sum, entry) => sum + Number(entry.amount || 0), 0)
    const topDebtors = activeStudents
      .filter((entry) => Number(entry.balance || 0) > 0)
      .sort((a, b) => Number(b.balance || 0) - Number(a.balance || 0))
      .slice(0, 12)
      .map((entry) => ({ id: entry.id, name: entry.fullName, balance: Number(entry.balance || 0) }))
    const recentAttendance = (db.attendance || [])
      .filter((entry) => entry.companyId === companyId)
      .slice(-80)
    const absenceCounts = new Map()
    for (const attendance of recentAttendance) {
      for (const record of attendance.records || []) {
        if (record.status === 'absent') {
          absenceCounts.set(record.studentId, (absenceCounts.get(record.studentId) || 0) + 1)
        }
      }
    }
    const attendanceRisks = activeStudents
      .map((entry) => ({ id: entry.id, name: entry.fullName, absences: absenceCounts.get(entry.id) || 0 }))
      .filter((entry) => entry.absences >= 2)
      .sort((a, b) => b.absences - a.absences)
      .slice(0, 12)
    return JSON.stringify({
      company: { id: company.id, name: company.name, label: company.label || 'markaz' },
      summary: {
        activeStudents: activeStudents.length,
        groups: groups.length,
        openLeads: leads.filter((entry) => entry.status !== 'aylantirildi').length,
        monthPaymentTotal: monthPayments,
        topDebtors,
        attendanceRisks
      },
      searchableStudents: activeStudents.slice(0, 40).map((entry) => ({
        id: entry.id,
        name: entry.fullName,
        phone: entry.phone,
        status: entry.status,
        balance: Number(entry.balance || 0)
      })),
      searchableGroups: groups.slice(0, 20).map((entry) => ({
        id: entry.id,
        name: entry.name,
        status: entry.status,
        teacherId: entry.teacherId || null
      })),
      searchableLeads: leads.slice(0, 12).map((entry) => ({
        id: entry.id,
        name: entry.fullName,
        phone: entry.phone,
        status: entry.status
      }))
    })
  }
  if (normalized === 'owner') {
    const companies = (db.companies || []).filter((entry) => !entry.deletedAt)
    const pendingPayments = companies.flatMap((companyEntry) =>
      (companyEntry.payments || []).filter((payment) => payment.status === 'pending').map((payment) => ({
        id: payment.id,
        companyId: companyEntry.id,
        companyName: companyEntry.name,
        amount: Number(payment.amount || 0),
        submittedAt: payment.submittedAt
      }))
    )
    return JSON.stringify({
      summary: { companies: companies.length, pendingPayments: pendingPayments.length },
      searchableCompanies: companies.slice(0, 40).map((entry) => ({
        id: entry.id,
        name: entry.name,
        status: entry.status,
        plan: entry.subscription?.planName || '',
        paidThrough: entry.subscription?.paidThrough || null
      })),
      pendingPayments
    })
  }
  return ''
}

export function buildSystemPrompt(role, actorRole = '') {
  const normalized = normalizeRole(role)
  const rules = [
    `Sen EduNur platformasining aqlli yordamchisisan. Foydalanuvchi roli: ${ROLE_LABELS[normalized] || normalized}.`,
    ASSISTANT_ACTION_FORMAT,
    "Foydalanuvchi qaysi tilda yozsa, shu tilda javob ber (o'zbek, rus yoki ingliz).",
    "Vazifang: (1) sayt va uning bo'limlaridan foydalanishni o'rgatish; (2) o'quv savollarida yordam berish; (3) odobli va qisqa gaplashish.",
    "Sayt bo'yicha faqat foydalanuvchiga ko'rinadigan menyu, tugma va qadamlarni tushuntir. Quyidagi yo'riqnomaga tayan va unda yo'q narsani o'ylab topma.",
    "Hech qachon manba kod, fayl nomlari, papkalar, API manzillari, baza sxemasi, server sozlamalari, parollar yoki maxfiy kalitlarni oshkor qilma. Kod so'ralsa: \"Kechirasiz, kod yoki ichki tuzilmani ko'rsata olmayman. Lekin saytdan qanday foydalanishni tushuntira olaman.\"",
    "Boshqa o'quvchilar yoki boshqa markazlarning shaxsiy ma'lumotlarini so'rama va aytma.",
    "Javob aniq bo'lmasa, taxmin qilma; markaz administratoriga murojaat qilishni taklif qil.",
    "Javoblaring qisqa, amaliy va tushunarli bo'lsin. Kerak bo'lsa ro'yxat yoki qadamlar bilan ber."
  ]
  if (normalized === 'student') {
    rules.push(
      "O'quvchi tayyor uy vazifasi, test javobi yoki topshiriqni bajarib berishni so'rasa, muloyim rad et: \"Kechirasiz, tayyor vazifani ishlab bera olmayman. Lekin tushuntirib yordam beraman.\"",
      "Ammo o'quvchi mavzuni tushunish, formula yoki yechish usulini so'rasa (masalan \"3*5*7 javobi necha\", \"qanday yechiladi\", \"tushuntir\"), qadam-baqadam va formula bilan o'rgat.",
      "Har qanday fan (matematika, fizika, kimyo, ingliz tili va h.k.) uchun bir xil qoida amal qiladi."
    )
  } else if (normalized === 'teacher') {
    rules.push(
      "O'qituvchi savol bersa, to'g'ridan-to'g'ri aniq javob ber. Uzun qadamlar va formulalarni yozma; faqat natija va qisqa izoh yetarli.",
      "Agar o'qituvchi o'zi tushuntirish yoki formula so'rasa, shunda batafsil yozishing mumkin."
    )
    if (actorRole === 'xodim') {
      rules.push("O'qituvchi panelida ruxsatli dars amallarini taklif qilishing mumkin, ammo har safar tegishli guruh/o'quvchi IDsi aniq bo'lishi shart.")
      rules.push(COMPANY_ACTION_GUIDE)
    }
  } else if (normalized === 'parent') {
    rules.push("Ota-onaga farzandining natijalari va saytdan foydalanishni sodda tilda tushuntir.")
  } else if (normalized === 'owner') {
    rules.push("Platforma egasiga markazlar, tariflar, to'lovlar va sayt sozlamalari bo'yicha yordam ber.")
    rules.push(OWNER_ACTION_GUIDE)
  } else if (normalized === 'company') {
    rules.push(COMPANY_ACTION_GUIDE)
    if (actorRole === 'menejer') {
      rules.push("Faqat rahbar yoki menejer uchun ruxsat etilgan amallarni taklif qil; markaz sozlamalarini faqat boshliq o'zgartira oladi.")
    }
  } else if (normalized === 'visitor') {
    rules.push("Sayt mehmoniga EduNur imkoniyatlari, tariflar va ro'yxatdan o'tish haqida yordam ber. Hech qanday akkaunt yoki markaz ma'lumotini taxmin qilma.")
  }
  return `${rules.join('\n')}\n\n${SITE_GUIDE}`
}

function cleanMessages(messages) {
  if (!Array.isArray(messages)) return []
  const cleaned = messages
    .filter((message) => message && (message.role === 'user' || message.role === 'assistant'))
    .map((message) => ({
      role: message.role,
      content: String(message.content || '').slice(0, MAX_MESSAGE_LENGTH)
    }))
    .filter((message) => message.content.trim())
    .slice(-MAX_MESSAGES)
  while (cleaned.length && cleaned[cleaned.length - 1].role === 'assistant') cleaned.pop()
  return cleaned
}

function rateLimited(identityKey) {
  const key = String(identityKey || 'anonymous')
  const now = Date.now()
  const bucket = rateBuckets.get(key)
  if (!bucket || now - bucket.start > RATE_LIMIT_WINDOW_MS) {
    rateBuckets.set(key, { start: now, count: 1 })
    return false
  }
  bucket.count += 1
  return bucket.count > RATE_LIMIT_MAX
}

export async function askAssistant({ role, actorRole = '', messages, identityKey, context = '', language = 'uz' }) {
  const normalized = normalizeRole(role)
  const history = cleanMessages(messages)
  if (!history.length) {
    const error = new Error('Savol yozing.')
    error.status = 400
    throw error
  }

  const lastUser = [...history].reverse().find((message) => message.role === 'user')
  if (normalized === 'student' && lastUser) {
    const refusal = studentHomeworkRefusal(lastUser.content)
    if (refusal) return { reply: refusal, refused: true }
  }

  if (!GEMINI_API_KEY) {
    const error = new Error('AI yordamchi hozircha sozlanmagan. Administrator GEMINI_API_KEY ni qo‘shishi kerak.')
    error.status = 503
    throw error
  }

  if (rateLimited(identityKey)) {
    const error = new Error('Juda ko‘p so‘rov yuborildi. Bir daqiqadan so‘ng qayta urinib ko‘ring.')
    error.status = 429
    throw error
  }

  const contents = history.map((message) => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }]
  }))

  const response = await fetch(`${GEMINI_BASE}/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: `${buildSystemPrompt(normalized, actorRole)}\n\nJavob tilini qat'iy amal qil: ${language === 'ru' ? 'ruscha' : language === 'en' ? 'inglizcha' : 'o‘zbekcha'}.\n${context ? `Hozirgi rol uchun yopiq qidiruv va hisobot konteksti:\n${context}` : ''}` }] },
      contents,
      generationConfig: { maxOutputTokens: 1200, responseMimeType: 'application/json' },
      safetySettings: [
        { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' }
      ]
    })
  })

  const result = await response.json().catch(() => null)
  if (!response.ok || !result) {
    console.error('[AI assistant] Gemini xatosi:', result?.error?.message || response.status)
    const error = new Error('AI hozir javob bera olmadi. Keyinroq qayta urinib ko‘ring.')
    error.status = 502
    throw error
  }

  const rawReply = (result.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || '')
    .join('')
    .trim()
  if (!rawReply) {
    const error = new Error('AI bo‘sh javob qaytardi. Savolni boshqacha yozib ko‘ring.')
    error.status = 502
    throw error
  }
  return { ...parseAssistantOutput(rawReply, normalized, actorRole), refused: false }
}

export function expressAiHandler(roleResolver) {
  return async (req, res, next) => {
    try {
      const { role, actorRole = '', identityKey, context = '' } = roleResolver(req)
      const result = await askAssistant({
        role,
        actorRole,
        messages: req.body?.messages,
        identityKey,
        context,
        language: ['uz', 'ru', 'en'].includes(String(req.body?.language)) ? String(req.body.language) : 'uz'
      })
      res.json(result)
    } catch (error) {
      next(error)
    }
  }
}
