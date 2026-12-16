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
  owner: 'platforma egasi'
}

const DO_MY_WORK = /(ishlab|bajarib|tayyorlab|yechib|hal\s*qilib|to[‘'’]?g[‘'’]?rilab)\s+ber|javobini\s+(yoz|aytib\s+ber)|vazifani\s+(qil|bajar)/i
const HOMEWORK_WORDS = /(vazifa|uy\s*vazifa|topshiriq|test|misol|masala|mashq|amaliy)/i

export function aiConfigured() {
  return Boolean(GEMINI_API_KEY)
}

export function normalizeRole(role, userRole = '') {
  if (role === 'student' || role === 'parent' || role === 'teacher' || role === 'company' || role === 'owner') return role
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

export function buildSystemPrompt(role) {
  const normalized = normalizeRole(role)
  const rules = [
    `Sen EduNur platformasining aqlli yordamchisisan. Foydalanuvchi roli: ${ROLE_LABELS[normalized] || normalized}.`,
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
  } else if (normalized === 'parent') {
    rules.push("Ota-onaga farzandining natijalari va saytdan foydalanishni sodda tilda tushuntir.")
  } else if (normalized === 'owner') {
    rules.push("Platforma egasiga markazlar, tariflar, to'lovlar va sayt sozlamalari bo'yicha yordam ber.")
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

export async function askAssistant({ role, messages, identityKey }) {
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
      systemInstruction: { parts: [{ text: buildSystemPrompt(normalized) }] },
      contents,
      generationConfig: { maxOutputTokens: 900 },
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

  const reply = (result.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || '')
    .join('')
    .trim()
  if (!reply) {
    const error = new Error('AI bo‘sh javob qaytardi. Savolni boshqacha yozib ko‘ring.')
    error.status = 502
    throw error
  }
  return { reply, refused: false }
}

export function expressAiHandler(roleResolver) {
  return async (req, res, next) => {
    try {
      const { role, identityKey } = roleResolver(req)
      const result = await askAssistant({
        role,
        messages: req.body?.messages,
        identityKey
      })
      res.json(result)
    } catch (error) {
      next(error)
    }
  }
}
