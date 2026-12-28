import { mutateDatabase, newId } from './db.js'
import { cleanString, todayISO } from './utils.js'
import { queueStudentNotification } from './notification-queue.js'
import { studentMiniAppUrl, testInlineButton } from './urls.js'

export const TEST_TOPICS = []
export const TEST_TOPIC_IDS = []
export const EXAM_PASS_RATIO = 26 / 30
export const MAX_TEST_VIOLATIONS = 4

const fail = (message, status = 400) => {
  const error = new Error(message)
  error.status = status
  throw error
}

const f = (q, a, ...w) => ({ q, a, w })

const AI_FACTS = {
  html: [
    f('HTML nima?', 'Hyper Text Markup Language', 'High Text Markup Language', 'Home Tool Markup Language', 'Hyperlinks and Text Markup Language'),
    f('HTML documentining asosiy ildiz elementi qaysi?', '<html>', '<body>', '<head>', '<doctype>'),
    f('Sahifa sarlavhasi qaysi elementda yoziladi?', '<title>', '<h1>', '<header>', '<meta>'),
    f('Ko‘rinadigan kontent qaysi element ichiga yoziladi?', '<body>', '<head>', '<html>', '<footer>'),
    f('Eng katta sarlavha elementi qaysi?', '<h1>', '<h6>', '<p>', '<strong>'),
    f('Havola yaratish uchun qaysi element ishlatiladi?', '<a>', '<link>', '<href>', '<nav>'),
    f('Havolaning manzili qaysi atribut bilan beriladi?', 'href', 'src', 'url', 'target'),
    f('Rasm kiritish uchun qaysi element ishlatiladi?', '<img>', '<image>', '<picture>', '<figure>'),
    f('Rasm manbasi qaysi atribut bilan ko‘rsatiladi?', 'src', 'href', 'alt', 'data'),
    f('Rasm yuklanmasa ko‘rsatiladigan matn qaysi atribut?', 'alt', 'title', 'src', 'name'),
    f('Yangi oynada ochish uchun target qiymati qaysi?', '_blank', '_self', '_parent', '_top'),
    f('Tartibli ro‘yxat qaysi element bilan boshlanadi?', '<ol>', '<ul>', '<li>', '<dl>'),
    f('Tartibsiz ro‘yxat elementi qaysi?', '<ul>', '<ol>', '<table>', '<form>'),
    f('Ro‘yxat elementi qaysi?', '<li>', '<ul>', '<ol>', '<tr>'),
    f('Jadval yaratish uchun qaysi element ishlatiladi?', '<table>', '<list>', '<grid>', '<tbody>'),
    f('Jadval satri qaysi element?', '<tr>', '<td>', '<th>', '<thead>'),
    f('Jadval katagi qaysi element?', '<td>', '<tr>', '<th>', '<table>'),
    f('Forma yaratish uchun qaysi element ishlatiladi?', '<form>', '<input>', '<fieldset>', '<label>'),
    f('Matn kiritish maydoni qaysi element?', '<input>', '<textarea>', '<select>', '<button>'),
    f('Ko‘p qatorli matn uchun qaysi element?', '<textarea>', '<input>', '<text>', '<p>'),
    f('Tugma yaratish uchun qaysi element?', '<button>', '<input type="button">', '<a>', '<submit>'),
    f('HTML izohi qanday yoziladi?', '<!-- izoh -->', '// izoh', '/* izoh */', '# izoh'),
    f('Sahifa kodlashni ko‘rsatadigan meta atribut qaysi?', 'charset', 'author', 'viewport', 'description'),
    f('Mobil ko‘rinishni boshqaradigan meta nomi qaysi?', 'viewport', 'charset', 'keywords', 'robots'),
    f('Semantik bo‘lim elementi qaysi?', '<section>', '<div>', '<span>', '<br>')
  ],
  css: [
    f('CSS nima?', 'Cascading Style Sheets', 'Creative Style System', 'Computer Style Sheets', 'Colorful Style Sheets'),
    f('CSS qoidasi qaysi belgi bilan tugaydi?', ';', ':', ',', '.'),
    f('Selektor va xususiyat orasida qaysi belgi ishlatiladi?', '{ }', '( )', '[ ]', '< >'),
    f('Matn rangini o‘zgartiradigan xususiyat qaysi?', 'color', 'background', 'font', 'text-color'),
    f('Orqa fon rangini beradigan xususiyat qaysi?', 'background-color', 'color', 'fill', 'bgcolor'),
    f('Matn o‘lchamini beradigan xususiyat qaysi?', 'font-size', 'text-size', 'size', 'font-weight'),
    f('Qalin matn uchun font-weight qiymati qaysi?', 'bold', 'strong', 'heavy', 'black'),
    f('Elementlar orasidagi tashqi bo‘shliq qaysi xususiyat?', 'margin', 'padding', 'gap', 'spacing'),
    f('Element ichidagi bo‘shliq qaysi xususiyat?', 'padding', 'margin', 'border', 'gap'),
    f('Chegara chiziq qaysi xususiyat bilan beriladi?', 'border', 'outline', 'stroke', 'edge'),
    f('display: flex bilan nima qilinadi?', 'Moslashuvchan joylashuv yaratiladi', 'Matn qalinlashadi', 'Rasm yuklanadi', 'Jadval yaratiladi'),
    f('Flex ichidagi elementlar yo‘nalishini qaysi xususiyat belgilaydi?', 'flex-direction', 'flex-flow', 'direction', 'align-items'),
    f('Flex elementlarini gorizontal markazlashtiradigan xususiyat qaysi?', 'justify-content', 'align-items', 'text-align', 'vertical-align'),
    f('Flex elementlarini vertikal markazlashtiradigan xususiyat qaysi?', 'align-items', 'justify-content', 'float', 'clear'),
    f('CSS Grid qanday joylashuv yaratadi?', 'Ikki o‘lchamli tarmoq', 'Faqat bir qator', 'Faqat matn', 'Rasm maskasi'),
    f('Grid ustunlarini belgilaydigan xususiyat qaysi?', 'grid-template-columns', 'grid-columns', 'columns', 'grid-rows'),
    f('position: fixed elementi nisbatan nima joylashadi?', 'Ko‘rish maydoniga', 'Ota elementga', 'Sahifa boshiga', 'Boshqa elementga'),
    f('Elementni ustma-ust qaysi xususiyat boshqaradi?', 'z-index', 'opacity', 'order', 'position'),
    f('Shaffoflik qaysi xususiyat bilan beriladi?', 'opacity', 'transparent', 'visibility', 'filter'),
    f('Elementni yashirish va joy egallamaslik qaysi qiymat?', 'display: none', 'visibility: hidden', 'opacity: 0', 'overflow: hidden'),
    f('Element joyni egallab, ko‘rinmas bo‘lsa qaysi qiymat?', 'visibility: hidden', 'display: none', 'opacity: 0', 'display: block'),
    f('Hover holati qanday yoziladi?', ':hover', '::hover', '.hover', '#hover'),
    f('ID selektori qaysi belgi bilan yoziladi?', '#', '.', ':', '*'),
    f('Class selektori qaysi belgi bilan yoziladi?', '.', '#', '>', '+'),
    f('Barcha elementlarga ta‘sir qiladigan universal selektor qaysi?', '*', '#', '.', '!')
  ],
  js: [
    f('JavaScript nima?', 'Dasturlash tili', 'Stil tili', 'Belgilar tili', 'Ma’lumotlar bazasi'),
    f('O‘zgaruvchi e’lon qilish uchun qaysi kalit so‘z ishlatiladi?', 'let', 'var', 'const', 'variable'),
    f('O‘zgarmas qiymat uchun qaysi kalit so‘z?', 'const', 'let', 'var', 'static'),
    f('Funksiya e’lon qilish uchun qaysi kalit so‘z?', 'function', 'fun', 'def', 'method'),
    f('Konsolga chiqarish metodi qaysi?', 'console.log', 'console.print', 'print', 'document.write'),
    f('Massiv yaratish qanday yoziladi?', '[]', '{}', '()', '""'),
    f('Ob’ekt yaratish qanday yoziladi?', '{}', '[]', '()', '<>'),
    f('Massiv uzunligi qaysi xususiyat?', 'length', 'size', 'count', 'len'),
    f('Massiv oxiriga element qo‘shadigan metod qaysi?', 'push', 'pop', 'shift', 'unshift'),
    f('Massiv oxirgi elementini oladigan metod qaysi?', 'pop', 'push', 'shift', 'slice'),
    f('if sharti qaysi belgi ichiga yoziladi?', '( )', '{ }', '[ ]', '< >'),
    f('Qiymat va tip bo‘yicha taqqoslash operatori qaysi?', '===', '=', '==', '=>'),
    f('for sikli necha marta ishlashini belgilaydigan qism qaysi?', 'shart', 'nom', 'tip', 'taxmin'),
    f('while sikli qachon to‘xtaydi?', 'shart false bo‘lganda', 'shart true bo‘lganda', 'hech qachon', '1 marta keyin'),
    f('DOM nima?', 'Hujjat ob’ektlar modeli', 'Dastor ob’ekt metodi', 'Dinamik ob’ekt massivi', 'Ma’lumot uzatish mexanizmi'),
    f('Elementni ID bo‘yicha topadigan metod qaysi?', 'document.getElementById', 'document.querySelectorId', 'document.getElement', 'document.findId'),
    f('Elementga tinglovchi qo‘shadigan metod qaysi?', 'addEventListener', 'addListener', 'onEvent', 'attachEvent'),
    f('Tugma bosilishi qaysi hodisa?', 'click', 'hover', 'change', 'load'),
    f('Matn qiymatini oladigan xususiyat qaysi?', 'value', 'text', 'content', 'data'),
    f('JSON nima?', 'Ma’lumot almashish formati', 'Dasturlash tili', 'Stil fayli', 'Ma’lumotlar bazasi tili'),
    f('JSON ob’ektini JavaScript ob’ektiga aylantiradigan metod?', 'JSON.parse', 'JSON.stringify', 'parseJSON', 'toObject'),
    f('JavaScript ob’ektini JSON satriga aylantiradigan metod?', 'JSON.stringify', 'JSON.parse', 'toJSONString', 'stringify'),
    f('Promise qanday holatga ega bo‘lishi mumkin?', 'pending, fulfilled, rejected', 'start, stop, end', 'open, close, wait', 'yes, no, maybe'),
    f('async funksiya qanday qiymat qaytaradi?', 'Promise', 'Massiv', 'Funksiya', 'Ob’ekt'),
    f('let bilan e’lon qilingan o‘zgaruvchi qaysi soha ichida ishlaydi?', 'Blok ichida', 'Faqat global', 'Faqat funksiya ichida', 'Butun faylda')
  ],
  react: [
    f('React nima?', 'Foydalanuvchi interfeysi kutubxonasi', 'Dasturlash tili', 'CSS freymvorki', 'Ma’lumotlar bazasi'),
    f('React komponenti nima?', 'Qayta ishlatiladigan UI bo‘lagi', 'Faqat CSS klassi', 'Ma’lumotlar jadvali', 'Server sozlamasi'),
    f('Funksional komponent qanday yoziladi?', 'function App() { return ... }', 'class App extends React', 'create App {}', 'component App {}'),
    f('JSX nima?', 'JavaScript ichidagi HTMLga o‘xshash sintaksis', 'Yangi dasturlash tili', 'CSS variantsi', 'Ma’lumot formati'),
    f('Komponent qanday qaytaradi?', 'JSX elementi', 'Faqat satr', 'Faqat son', 'Hech narsa'),
    f('Props nima?', 'Komponentga beriladigan ma’lumot', 'Komponent ichidagi o‘zgaruvchi', 'CSS xususiyati', 'Server javobi'),
    f('Props qanday o‘qiladi?', 'props.title', 'this.props.title', 'state.title', 'props[title]'),
    f('State nima?', 'Komponentning o‘zgaruvchi holati', 'Global o‘zgaruvchi', 'CSS holati', 'Faqat props'),
    f('State yaratish uchun qaysi hook ishlatiladi?', 'useState', 'useEffect', 'useRef', 'useMemo'),
    f('useState nima qaytaradi?', 'Qiymat va uni o‘zgartiruvchi funksiya', 'Faqat qiymat', 'Faqat funksiya', 'Ob’ekt va massiv'),
    f('Yon ta’sirlar uchun qaysi hook?', 'useEffect', 'useState', 'useContext', 'useReducer'),
    f('useEffect ikkinchi argumenti nima?', 'Bog‘liqliklar massivi', 'Funksiya', 'Komponent nomi', 'Vaqt'),
    f('Ro‘yxatni render qilishda qaysi atribut kerak?', 'key', 'id', 'index', 'ref'),
    f('key atributi nima uchun kerak?', 'Elementlarni aniqlash uchun', 'Stil uchun', 'Tinglovchi uchun', 'Ma’lumot olish uchun'),
    f('Shartli render qanday amalga oshiriladi?', '&& yoki ternary', 'if ichida return', 'switch faqat', 'CSS display'),
    f('Komponentni import qilish qanday yoziladi?', 'import App from "./App"', 'include App', 'require App from "./App"', 'load App'),
    f('Komponent eksport qilish qanday yoziladi?', 'export default App', 'module.exports = App', 'export App {}', 'default App'),
    f('useContext nima uchun ishlatiladi?', 'Kontekst ma’lumotini olish', 'State yaratish', 'Effekt yaratish', 'DOM topish'),
    f('useRef nima uchun ishlatiladi?', 'DOM yoki qiymatga havola saqlash', 'Yangi state yaratish', 'Komponent yaratish', 'So‘rov yuborish'),
    f('React’da forma qiymatini olish usuli qaysi?', 'event.target.value', 'this.value', 'input.get()', 'form.data'),
    f('Virtual DOM nima?', 'Haqqiy DOM’ning engil nusxasi', 'Faqat CSS ob’ekti', 'Ma’lumotlar bazasi', 'Server fayli'),
    f('Komponent qachon qayta render bo‘ladi?', 'Props yoki state o‘zgarganda', 'Faqat sahifa yangilanganda', 'Har sekundda', 'CSS o‘zgarganda'),
    f('Funksiyani komponentga props sifatida berish mumkinmi?', 'Ha', 'Yo‘q', 'Faqat class komponentga', 'Faqat React 18 da'),
    f('useMemo nima uchun ishlatiladi?', 'Hisoblash natijasini keshlaşhtirish', 'Effekt yaratish', 'DOM o‘zgartirish', 'Props yuborish'),
    f('StrictMode nima qiladi?', 'Muammolarni aniqlashga yordam beradi', 'Kodni tezlashtiradi', 'Stil qo‘shadi', 'Ma’lumot saqlaydi')
  ]
}

function seedFrom(value) {
  let hash = 2166136261
  for (const char of String(value)) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0 || 1
}

function makeRandom(seed) {
  let state = seed >>> 0 || 1
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
}

function shuffled(values, random) {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1))
    ;[result[index], result[target]] = [result[target], result[index]]
  }
  return result
}

function pickRandom(values, count, random) {
  return shuffled(values, random).slice(0, count)
}

export function normalizeTopic(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[’‘`']/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
}

export function topicLabel(topic, db, companyId) {
  const category = (db?.testCategories || []).find((entry) =>
    entry.companyId === companyId && entry.topic === topic
  )
  return category?.name || String(topic || '').replace(/-/g, ' ')
}

export function listTestCategories(db, companyId) {
  return (db.testCategories || [])
    .filter((category) => category.companyId === companyId)
    .map(({ id, name, topic, createdAt }) => ({ id, name, topic, createdAt }))
}

function categoryTopics(db, companyId) {
  return listTestCategories(db, companyId).map((category) => ({
    id: category.topic,
    label: category.name,
    topic: category.topic,
    categoryId: category.id
  }))
}

export async function createTestCategory({ companyId, name, createdBy }) {
  const label = cleanString(name, 60)
  if (label.length < 2) fail('Bo‘lim nomi kamida 2 belgi bo‘lishi kerak.')
  const topic = normalizeTopic(label)
  if (!topic) fail('Bo‘lim nomi noto‘g‘ri.')
  return mutateDatabase((db) => {
    db.testCategories = db.testCategories || []
    if (db.testCategories.some((category) => category.companyId === companyId && category.topic === topic)) {
      fail('Bunday nomli bo‘lim allaqachon mavjud.')
    }
    const category = { id: newId(), companyId, name: label, topic, createdBy, createdAt: new Date().toISOString() }
    db.testCategories.push(category)
    return { id: category.id, name: category.name, topic: category.topic }
  })
}

export async function deleteTestCategory({ companyId, topic, createdBy }) {
  return mutateDatabase((db) => {
    const categories = db.testCategories || []
    const category = categories.find((entry) => entry.companyId === companyId && entry.topic === topic)
    if (!category) fail('Bo‘lim topilmadi.', 404)
    db.testCategories = categories.filter((entry) => entry !== category)
    const before = (db.testQuestions || []).length
    db.testQuestions = (db.testQuestions || []).filter((question) =>
      !(question.companyId === companyId && question.topic === topic && question.source === 'manual')
    )
    return { removedQuestions: before - (db.testQuestions || []).length }
  })
}

export function generateAiQuestions(topic, limit, optionCount) {
  const facts = AI_FACTS[topic] || []
  if (!facts.length) fail('Bu mavzu uchun AI savollari mavjud emas.')
  const random = makeRandom(seedFrom(`${topic}:${optionCount}`))
  const prefixes = [
    (text) => text,
    (text) => `Test: ${text}`,
    (text) => `${text} To‘g‘ri javobni tanlang.`,
    (text) => `Quyidagi savolga javob bering: ${text.charAt(0).toLowerCase()}${text.slice(1)}`
  ]
  const generated = []
  const at = new Date().toISOString()
  for (let round = 0; generated.length < limit; round += 1) {
    for (const fact of facts) {
      const wrong = pickRandom(fact.w, optionCount - 1, random)
      const options = shuffled([fact.a, ...wrong], random)
      generated.push({
        id: newId(),
        topic,
        text: prefixes[round % prefixes.length](fact.q),
        options,
        correctIndex: options.indexOf(fact.a),
        optionCount,
        source: 'ai',
        createdAt: at
      })
      if (generated.length >= limit) break
    }
  }
  return generated
}

function normalizeQuestion(raw, topic) {
  const text = cleanString(raw?.text || raw?.question, 500)
  const options = (Array.isArray(raw?.options) ? raw.options : [])
    .map((option) => cleanString(typeof option === 'string' ? option : option?.text, 200))
    .filter(Boolean)
  const correctIndex = Number(raw?.correctIndex ?? raw?.correct)
  if (text.length < 5) fail('Savol matni juda qisqa.')
  if (options.length < 2 || options.length > 4) fail('Har bir savolda 2 dan 4 gacha variant bo‘lishi kerak.')
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
    fail('To‘g‘ri javob variantlari ichidan tanlanishi kerak.')
  }
  return {
    id: newId(),
    topic,
    text,
    options,
    correctIndex,
    optionCount: options.length,
    source: 'manual',
    createdAt: new Date().toISOString()
  }
}

export function parseTopics(value, allowed = []) {
  if (!Array.isArray(value)) fail('Bo‘limlar tanlanmagan.')
  const allowedSet = new Set(allowed)
  const counts = new Map()
  for (const entry of value) {
    const topic = normalizeTopic(entry?.topic)
    const count = Number(entry?.count)
    if (!allowedSet.has(topic)) fail('Bo‘lim topilmadi yoki o‘chirilgan.')
    if (!Number.isInteger(count) || count < 1 || count > 100) fail('Har bir bo‘lim uchun 1 dan 100 gacha savol sonini kiriting.')
    counts.set(topic, (counts.get(topic) || 0) + count)
  }
  if (!counts.size) fail('Kamida bitta bo‘lim tanlang.')
  return [...counts.entries()].map(([topic, count]) => ({ topic, count }))
}

export function validateOptionCount(value) {
  const optionCount = Number(value)
  if (![2, 3, 4].includes(optionCount)) fail('Variantlar soni 2, 3 yoki 4 bo‘lishi kerak.')
  return optionCount
}

function assignmentQuestionCount(topics) {
  return topics.reduce((sum, topic) => sum + topic.count, 0)
}

export function adaptQuestionOptions(question, optionCount, random = Math.random) {
  const correct = question.options[question.correctIndex]
  const distractors = shuffled(
    question.options.filter((_, index) => index !== question.correctIndex),
    random
  ).slice(0, optionCount - 1)
  const options = shuffled([correct, ...distractors], random)
  return {
    ...question,
    options,
    correctIndex: options.indexOf(correct),
    optionCount
  }
}

export function calculateGrade(correctCount, total) {
  const scaled = total ? Math.round((correctCount / total) * 30) : 0
  return Math.max(0, Math.min(10, Math.floor((scaled - 9) / 2)))
}

export function examPassed(correctCount, total) {
  return correctCount >= Math.ceil(total * EXAM_PASS_RATIO)
}

export function canRetryAttempt(assignment, attempt) {
  return assignment?.type === 'imtihon' &&
    attempt?.attemptNumber === 1 &&
    attempt.status === 'submitted' &&
    attempt.passed === false
}

export function answerIsCorrect(answer, correctIndex) {
  return Number.isInteger(answer) && answer === correctIndex
}

function studentGroupIds(student) {
  const ids = Array.isArray(student?.groupIds) ? student.groupIds : [student?.groupId]
  return [...new Set(ids.filter(Boolean))]
}

function assignmentForStudent(db, assignment, student) {
  const groups = new Set(studentGroupIds(student))
  return assignment && !assignment.deletedAt &&
    assignment.companyId === student.companyId &&
    (assignment.groupIds || []).some((id) => groups.has(id))
}

function publicAssignment(assignment) {
  const { questions, ...rest } = assignment
  return { ...rest, questionCount: Number(assignment.questionCount || questions?.length || 0) }
}

function pickAssignmentQuestions(db, companyId, teacherId, topics, source, optionCount) {
  const random = makeRandom(seedFrom(`${companyId}:${teacherId}:${topics.map((t) => `${t.topic}${t.count}`).join(':')}:${Date.now()}`))
  const pool = []
  for (const { topic, count } of topics) {
    const topicQuestions = db.testQuestions.filter((entry) =>
      entry.companyId === companyId &&
      entry.topic === topic &&
      entry.source === source &&
      Array.isArray(entry.options) &&
      entry.options.length >= optionCount &&
      entry.correctIndex >= 0 &&
      entry.correctIndex < entry.options.length &&
      (!entry.teacherId || entry.teacherId === teacherId)
    )
    if (topicQuestions.length < count) {
      fail(`${topicLabel(topic, db, companyId)} bo‘yicha saqlangan savollar yetarli emas (${topicQuestions.length}/${count}).`)
    }
    const selected = shuffled(topicQuestions, random).slice(0, count)
    pool.push(...selected.map((question) => adaptQuestionOptions(question, optionCount, random)))
  }
  return shuffled(pool, random).map((question) => ({
    id: question.id,
    topic: question.topic,
    text: question.text,
    options: question.options,
    correctIndex: question.correctIndex,
    optionCount: question.optionCount
  }))
}

export async function createAssignment({ companyId, teacherId, groups, payload }) {
  const optionCount = validateOptionCount(payload.optionCount)
  const type = payload.type === 'imtihon' ? 'imtihon' : 'raminka'
  const durationMinutes = Number(payload.durationMinutes)
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 300) {
    fail('Test vaqti 1 dan 300 daqiqa gacha bo‘lishi kerak.')
  }
  const delayMinutes = Number(payload.delayMinutes ?? 0)
  if (!Number.isInteger(delayMinutes) || delayMinutes < 0 || delayMinutes > 10080) {
    fail('Boshlanish vaqti noto‘g‘ri.')
  }
  const title = cleanString(payload.title, 120) || (type === 'imtihon' ? 'Imtihon testi' : 'Raminka testi')
  if (!groups.length) fail('Guruh tanlanmagan.')

  return mutateDatabase((db) => {
    const topics = parseTopics(payload.topics, categoryTopics(db, companyId).map(({ topic }) => topic))
    const questionCount = assignmentQuestionCount(topics)
    if (questionCount < 1 || questionCount > 100) fail('Jami savol soni 1 dan 100 gacha bo‘lishi kerak.')
    const questions = pickAssignmentQuestions(db, companyId, teacherId, topics, 'manual', optionCount)
    const startsAtMs = Date.now() + delayMinutes * 60_000
    const assignment = {
      id: newId(),
      companyId,
      teacherId,
      groupIds: groups.map((group) => group.id),
      groupNames: groups.map((group) => group.name),
      title,
      source: 'manual',
      type,
      topics,
      optionCount,
      questionCount,
      questions,
      durationMinutes,
      startsAt: new Date(startsAtMs).toISOString(),
      endsAt: new Date(startsAtMs + durationMinutes * 60_000).toISOString(),
      delayMinutes,
      createdAt: new Date().toISOString()
    }
    db.testAssignments = db.testAssignments || []
    db.testAssignments.push(assignment)

    const students = (db.students || []).filter((student) =>
      !student.deletedAt && student.status === 'faol' && student.companyId === companyId &&
      studentGroupIds(student).some((id) => assignment.groupIds.includes(id))
    )
    let queuedStudentCount = 0
    let unlinkedStudentCount = 0
    let skippedPreferenceCount = 0
    for (const student of students) {
      const button = testInlineButton(student.id, assignment.id)
      const notification = queueStudentNotification(db, student, {
        type: 'test',
        title: type === 'imtihon' ? 'Yangi imtihon testi' : 'Yangi raminka testi',
        text: [
          `Guruh: ${assignment.groupNames.join(', ')}`,
          `Test: ${title}`,
          `Savollar soni: ${questionCount} · Har biriga ${optionCount} ta variant`,
          `Boshlanishi: ${new Date(startsAtMs).toLocaleString('uz-UZ')}`,
          `Vaqt: ${durationMinutes} daqiqa`,
          type === 'imtihon' ? `O‘tish chegarasi: ${Math.ceil(questionCount * EXAM_PASS_RATIO)}/${questionCount} to‘g‘ri · 2 urinish` : 'Raminka: yakuniy baho qo‘yiladi.'
        ].join('\n'),
        replyMarkup: button ? { inline_keyboard: [[button]] } : null,
        dedupeKey: `test-assignment:${assignment.id}:${student.id}`
      })
      if (notification?.status === 'queued') queuedStudentCount += 1
      else if (notification?.status === 'unlinked') unlinkedStudentCount += 1
      else skippedPreferenceCount += 1
    }
    return {
      assignment: publicAssignment(assignment),
      studentCount: students.length,
      queuedStudentCount,
      unlinkedStudentCount,
      skippedPreferenceCount
    }
  })
}

export function getStudentTests(db, student) {
  const groups = new Set(studentGroupIds(student))
  const attempts = (db.testAttempts || []).filter((attempt) => attempt.studentId === student.id && attempt.companyId === student.companyId)
  return (db.testAssignments || [])
    .filter((assignment) => assignmentForStudent(db, assignment, student))
    .sort((a, b) => String(b.startsAt).localeCompare(String(a.startsAt)))
    .map((assignment) => {
      const ownAttempts = attempts
        .filter((attempt) => attempt.assignmentId === assignment.id)
        .sort((a, b) => a.attemptNumber - b.attemptNumber)
        .map(({ id, attemptNumber, status, correctCount, grade, passed, submittedAt, violations, disqualifiedAt, disqualificationReason }) =>
          ({ id, attemptNumber, status, correctCount, grade, passed, submittedAt, violations: Number(violations || 0), disqualifiedAt: disqualifiedAt || '', disqualificationReason: disqualificationReason || '' }))
      const failed = ownAttempts.find((attempt) => canRetryAttempt(assignment, attempt))
      return {
        ...publicAssignment(assignment),
        attempts: ownAttempts,
        canRetry: assignment.type === 'imtihon' && Boolean(failed) && !ownAttempts.some((attempt) => attempt.attemptNumber === 2)
      }
    })
}

export function testHistoryForStudent(db, student) {
  const assignments = new Map((db.testAssignments || [])
    .filter((assignment) => assignment.companyId === student.companyId && !assignment.deletedAt)
    .map((assignment) => [assignment.id, assignment]))
  return (db.testAttempts || [])
    .filter((attempt) =>
      attempt.companyId === student.companyId &&
      attempt.studentId === student.id &&
      (attempt.status === 'submitted' || attempt.status === 'disqualified' || attempt.submittedAt)
    )
    .sort((a, b) => String(b.submittedAt || b.updatedAt || b.createdAt || '').localeCompare(String(a.submittedAt || a.updatedAt || a.createdAt || '')))
    .slice(0, 100)
    .map((attempt) => {
      const assignment = assignments.get(attempt.assignmentId)
      const questionMap = new Map((assignment?.questions || []).map((question) => [question.id, question]))
      const questionIds = Array.isArray(attempt.questionIds) && attempt.questionIds.length
        ? attempt.questionIds
        : Object.keys(attempt.answers || {})
      const details = questionIds.map((questionId) => {
        const question = questionMap.get(questionId)
        if (!question) return null
        const chosen = attempt.answers?.[questionId]
        const correctIndex = Number(question.correctIndex)
        const chosenIndex = Number.isInteger(chosen) ? chosen : null
        return {
          id: question.id,
          topic: question.topic,
          text: question.text,
          options: question.options || [],
          correctIndex,
          chosenIndex,
          correct: answerIsCorrect(chosen, correctIndex)
        }
      }).filter(Boolean)
      const correctCount = Number.isInteger(attempt.correctCount)
        ? attempt.correctCount
        : details.filter((entry) => entry.correct).length
      const total = Number.isInteger(attempt.total) ? attempt.total : details.length
      return {
        id: attempt.id,
        assignmentId: attempt.assignmentId,
        title: assignment?.title || 'Test',
        type: assignment?.type === 'imtihon' ? 'imtihon' : 'raminka',
        attemptNumber: Number(attempt.attemptNumber || 1),
        status: attempt.status || 'submitted',
        correctCount,
        total,
        grade: Number(attempt.grade || 0),
        passed: attempt.passed ?? null,
        submittedAt: attempt.submittedAt || attempt.updatedAt || attempt.createdAt || '',
        disqualifiedAt: attempt.disqualifiedAt || '',
        disqualificationReason: attempt.disqualificationReason || '',
        details,
        wrongAnswers: details.filter((entry) => !entry.correct)
      }
    })
}

function getQuestionMap(assignment) {
  return new Map((assignment.questions || []).map((question) => [question.id, question]))
}

function attemptQuestions(assignment, questionIds) {
  const questionMap = getQuestionMap(assignment)
  return (questionIds || []).map((id) => questionMap.get(id)).filter(Boolean)
}

export async function startAssignment({ assignmentId, student, attemptId }) {
  return mutateDatabase((db) => {
    const assignment = (db.testAssignments || []).find((entry) => entry.id === assignmentId)
    if (!assignmentForStudent(db, assignment, student)) {
      const error = new Error('Test topilmadi yoki sizga yuborilmagan.')
      error.status = 404
      throw error
    }
    if (Date.now() > new Date(assignment.endsAt).getTime()) {
      const error = new Error('Test vaqti tugagan.')
      error.status = 409
      throw error
    }
    db.testAttempts = db.testAttempts || []
    let attempt = (db.testAttempts || []).find((entry) =>
      entry.assignmentId === assignmentId && entry.studentId === student.id && entry.companyId === student.companyId &&
      (attemptId ? entry.id === attemptId : true) && entry.status === 'active'
    )
    if (!attempt && !attemptId) {
      const random = makeRandom(seedFrom(`${assignmentId}:${student.id}:1`))
      attempt = {
        id: newId(),
        assignmentId,
        companyId: student.companyId,
        studentId: student.id,
        attemptNumber: 1,
        questionIds: pickRandom((assignment.questions || []).map((question) => question.id), assignment.questionCount, random),
        answers: {},
        status: 'active',
        createdAt: new Date().toISOString(),
        enteredAt: new Date().toISOString(),
        violations: 0
      }
      db.testAttempts.push(attempt)
    }
    if (!attempt) {
      const error = new Error('Urinish topilmadi.')
      error.status = 404
      throw error
    }
    attempt.enteredAt = attempt.enteredAt || attempt.createdAt
    attempt.violations = Number(attempt.violations || 0)
    return {
      test: {
        id: assignment.id,
        maxViolations: MAX_TEST_VIOLATIONS,
        title: assignment.title,
        type: assignment.type,
        source: assignment.source,
        startsAt: assignment.startsAt,
        endsAt: assignment.endsAt,
        durationMinutes: assignment.durationMinutes,
        questionCount: assignment.questionCount,
        optionCount: assignment.optionCount,
        violationCount: attempt.violations,
        attemptNumber: attempt.attemptNumber,
        questions: attemptQuestions(assignment, attempt.questionIds).map((question) => ({
          id: question.id,
          topic: question.topic,
          text: question.text,
          options: question.options
        }))
      }
    }
  })
}

function retryQuestionIds(assignment, previous, questionCount) {
  const random = makeRandom(seedFrom(`${assignment.id}:${previous.id}:retry`))
  const previousIds = previous.questionIds || []
  const allIds = (assignment.questions || []).map((question) => question.id)
  const overlapCount = Math.min(10, Math.floor(questionCount / 3), previousIds.length)
  const overlap = pickRandom(previousIds, overlapCount, random)
  const fresh = allIds.filter((id) => !previousIds.includes(id))
  const chosen = [...overlap, ...pickRandom(fresh, questionCount - overlap.length, random)]
  if (chosen.length < questionCount) {
    const used = new Set(chosen)
    chosen.push(...pickRandom(allIds.filter((id) => !used.has(id)), questionCount - chosen.length, random))
  }
  return shuffled(chosen, random)
}

function createRetryInDb(db, assignment, previous, student) {
  const existing = (db.testAttempts || []).find((attempt) =>
    attempt.assignmentId === assignment.id && attempt.studentId === student.id && attempt.attemptNumber === 2
  )
  if (existing) return existing
  const startsAtMs = Date.now()
  const attempt = {
    id: newId(),
    assignmentId: assignment.id,
    companyId: student.companyId,
    studentId: student.id,
    attemptNumber: 2,
    questionIds: retryQuestionIds(assignment, previous, assignment.questionCount),
    answers: {},
    status: 'active',
    createdAt: new Date(startsAtMs).toISOString(),
    startsAt: new Date(startsAtMs).toISOString(),
    endsAt: new Date(startsAtMs + assignment.durationMinutes * 60_000).toISOString(),
    retryOf: previous.id
  }
  db.testAttempts.push(attempt)
  queueStudentNotification(db, student, {
    type: 'test',
    title: 'Qayta sinov tayyor',
    text: `Imkoniyat 2/2. ${assignment.questionCount} savol: kamida 10 tasi oldingi testdan, qolgani yangilardan tanlandi. Vaqt: ${assignment.durationMinutes} daqiqa.`,
    replyMarkup: (() => {
      const button = testInlineButton(student.id, assignment.id)
      return button ? { inline_keyboard: [[{ ...button, text: 'Qayta sinovni ochish' }]] } : null
    })(),
    dedupeKey: `test-retry:${attempt.id}`
  })
  return attempt
}

export async function createRetryAttempt({ assignmentId, student, previousAttemptId }) {
  return mutateDatabase((db) => {
    const assignment = (db.testAssignments || []).find((entry) => entry.id === assignmentId)
    if (!assignmentForStudent(db, assignment, student)) {
      const error = new Error('Test topilmadi yoki sizga yuborilmagan.')
      error.status = 404
      throw error
    }
    const previous = (db.testAttempts || []).find((attempt) =>
      attempt.id === previousAttemptId && attempt.assignmentId === assignmentId &&
      attempt.studentId === student.id && canRetryAttempt(assignment, attempt)
    )
    if (!previous) {
      const error = new Error('Qayta sinov uchun asos topilmadi.')
      error.status = 409
      throw error
    }
    const attempt = createRetryInDb(db, assignment, previous, student)
    return { test: {
      id: assignment.id,
      title: assignment.title,
      type: assignment.type,
      startsAt: attempt.startsAt || assignment.startsAt,
      endsAt: attempt.endsAt || assignment.endsAt,
      durationMinutes: assignment.durationMinutes,
      questionCount: assignment.questionCount,
      optionCount: assignment.optionCount,
      attemptNumber: 2,
      questions: attemptQuestions(assignment, attempt.questionIds).map((question) => ({
        id: question.id, topic: question.topic, text: question.text, options: question.options
      }))
    } }
  })
}

function scoreAttempt(db, assignment, attempt, answers) {
  const questionMap = getQuestionMap(assignment)
  const details = attempt.questionIds.map((questionId) => {
    const question = questionMap.get(questionId)
    if (!question) return null
    const chosen = answers?.[questionId]
    const correctIndex = Number(question.correctIndex)
    const correct = answerIsCorrect(chosen, correctIndex)
    return {
      id: question.id,
      topic: question.topic,
      text: question.text,
      options: question.options,
      correctIndex,
      chosenIndex: Number.isInteger(chosen) ? chosen : null,
      correct
    }
  }).filter(Boolean)
  const correctCount = details.filter((entry) => entry.correct).length
  const total = details.length
  const grade = calculateGrade(correctCount, total)
  const passed = assignment.type === 'imtihon' ? examPassed(correctCount, total) : null
  const at = new Date().toISOString()
  attempt.answers = answers || {}
  attempt.correctCount = correctCount
  attempt.total = total
  attempt.grade = grade
  attempt.passed = passed
  attempt.submittedAt = at
  attempt.status = 'submitted'
  attempt.updatedAt = at

  db.grades = db.grades || []
  db.grades.push({
    id: newId(),
    companyId: assignment.companyId,
    groupId: assignment.groupIds?.[0] || '',
    studentId: attempt.studentId,
    date: todayISO(),
    grade,
    note: `${assignment.title} · ${correctCount}/${total} to‘g‘ri${passed === null ? '' : passed ? ' · o‘tdi' : ' · yiqildi'}${assignment.type === 'imtihon' ? ` (${attempt.attemptNumber}/2)` : ''}`,
    createdBy: assignment.teacherId,
    createdAt: at,
    updatedAt: at,
    testAttemptId: attempt.id
  })
  return { correctCount, total, grade, passed, details }
}

export async function submitAssignment({ assignmentId, student, answers }) {
  return mutateDatabase((db) => {
    const assignment = (db.testAssignments || []).find((entry) => entry.id === assignmentId)
    if (!assignmentForStudent(db, assignment, student)) {
      const error = new Error('Test topilmadi yoki sizga yuborilmagan.')
      error.status = 404
      throw error
    }
    const attempt = (db.testAttempts || []).find((entry) =>
      entry.assignmentId === assignmentId && entry.studentId === student.id &&
      entry.companyId === student.companyId && entry.status === 'active' &&
      (entry.attemptNumber === 2 ? Date.now() <= new Date(entry.endsAt).getTime() : true)
    )
    if (!attempt) {
      const error = new Error('Faol urinish topilmadi.')
      error.status = 409
      throw error
    }
    if (Date.now() < new Date(assignment.startsAt).getTime() && attempt.attemptNumber === 1) {
      const error = new Error('Test hali boshlanmadi.')
      error.status = 409
      throw error
    }
    if (Date.now() > new Date(assignment.endsAt).getTime() && attempt.attemptNumber === 1) {
      const error = new Error('Test vaqti tugagan.')
      error.status = 409
      throw error
    }
    const result = scoreAttempt(db, assignment, attempt, answers)
    const canRetry = assignment.type === 'imtihon' && !result.passed && attempt.attemptNumber === 1
    const lines = [
      `${assignment.title}: ${result.correctCount}/${result.total} to‘g‘ri, ${result.grade}/10 ball.`,
      ...(assignment.type === 'imtihon' ? [`Imkoniyat: ${attempt.attemptNumber}/2.`] : []),
      assignment.type === 'imtihon' ? (result.passed ? 'Imtihondan o‘tdingiz.' : 'Imtihondan yiqildingiz.') : 'Raminka yakunlandi.'
    ]
    const retryButton = canRetry
      ? { text: 'Qayta sinov', callback_data: `retry:${attempt.id}` }
      : testInlineButton(student.id, assignment.id)
    if (retryButton) {
      queueStudentNotification(db, student, {
        type: 'test-result',
        title: canRetry ? 'Imtihon natijasi' : 'Test natijasi',
        text: lines.join('\n'),
        replyMarkup: { inline_keyboard: [[retryButton]] },
        dedupeKey: `test-result:${attempt.id}`
      })
    }
    return {
      result: {
        attemptId: attempt.id,
        assignmentId: assignment.id,
        title: assignment.title,
        type: assignment.type,
        attemptNumber: attempt.attemptNumber,
        correctCount: result.correctCount,
        total: result.total,
        grade: result.grade,
        passed: result.passed,
        canRetry,
        wrongAnswers: result.details.filter((entry) => !entry.correct)
      }
    }
  })
}

export async function recordViolation({ assignmentId, student, reason }) {
  return mutateDatabase((db) => {
    const assignment = (db.testAssignments || []).find((entry) => entry.id === assignmentId)
    if (!assignmentForStudent(db, assignment, student)) {
      const error = new Error('Test topilmadi yoki sizga yuborilmagan.')
      error.status = 404
      throw error
    }
    const attempt = (db.testAttempts || []).find((entry) =>
      entry.assignmentId === assignmentId && entry.studentId === student.id &&
      entry.companyId === student.companyId && entry.status === 'active'
    )
    if (!attempt) {
      const error = new Error('Faol urinish topilmadi.')
      error.status = 409
      throw error
    }
    const at = new Date().toISOString()
    attempt.violations = Number(attempt.violations || 0) + 1
    attempt.lastViolationAt = at
    attempt.violationReason = cleanString(reason, 160) || 'Test oynasidan chiqish'
    if (attempt.violations < MAX_TEST_VIOLATIONS) {
      return { count: attempt.violations, limit: MAX_TEST_VIOLATIONS, disqualified: false }
    }
    attempt.status = 'disqualified'
    attempt.correctCount = 0
    attempt.total = assignment.questionCount || (attempt.questionIds || []).length
    attempt.grade = 0
    if (assignment.type === 'imtihon') attempt.passed = false
    attempt.submittedAt = at
    attempt.disqualifiedAt = at
    attempt.disqualificationReason = attempt.violationReason
    attempt.updatedAt = at
    db.grades = db.grades || []
    db.grades.push({
      id: newId(),
      companyId: assignment.companyId,
      groupId: assignment.groupIds?.[0] || '',
      studentId: attempt.studentId,
      date: todayISO(),
      grade: 0,
      note: `${assignment.title} · testdan chetlashtirildi (${attempt.violationReason})`,
      createdBy: assignment.teacherId,
      createdAt: at,
      updatedAt: at,
      testAttemptId: attempt.id
    })
    queueStudentNotification(db, student, {
      type: 'test-result',
      title: 'Testdan chetlashtirildi',
      text: `${assignment.title}: ${attempt.violationReason} sababli testdan chetlashtirildingiz. Baho: 0/10.`,
      dedupeKey: `test-disqualified:${attempt.id}`
    })
    return {
      count: attempt.violations,
      limit: MAX_TEST_VIOLATIONS,
      disqualified: true,
      attemptId: attempt.id,
      result: {
        attemptId: attempt.id,
        assignmentId: assignment.id,
        title: assignment.title,
        type: assignment.type,
        attemptNumber: attempt.attemptNumber,
        correctCount: 0,
        total: attempt.total,
        grade: 0,
        passed: assignment.type === 'imtihon' ? false : null,
        canRetry: false,
        disqualified: true,
        disqualificationReason: attempt.violationReason,
        wrongAnswers: []
      }
    }
  })
}

export async function prepareRetryFromCallback({ attemptId, telegramUserId }) {
  return mutateDatabase((db) => {
    const previous = (db.testAttempts || []).find((entry) => entry.id === attemptId && entry.status === 'submitted')
    if (!previous) return null
    const student = (db.students || []).find((entry) =>
      entry.id === previous.studentId && !entry.deletedAt && String(entry.telegramUserId) === String(telegramUserId)
    )
    if (!student) return null
    const assignment = (db.testAssignments || []).find((entry) => entry.id === previous.assignmentId)
    if (!assignment || !assignmentForStudent(db, assignment, student) || !canRetryAttempt(assignment, previous)) return null
    const attempt = createRetryInDb(db, assignment, previous, student)
    const button = testInlineButton(student.id, assignment.id)
    return {
      chatId: student.telegramChatId || '',
      text: `Qayta sinov tayyor: ${assignment.questionCount} savol (kamida 10 tasi oldingilardan, qolgani yangi). Imkoniyat 2/2. Vaqt: ${assignment.durationMinutes} daqiqa.`,
      replyMarkup: button ? { inline_keyboard: [[{ ...button, text: 'Qayta sinovni ochish' }]] } : null,
      attemptId: attempt.id
    }
  })
}

export async function saveManualQuestions({ companyId, teacherId, topic, questions }) {
  const value = normalizeTopic(topic)
  const list = Array.isArray(questions) ? questions : [questions]
  if (!list.length) fail('Savol qo‘shilmadi.')
  return mutateDatabase((db) => {
    if (!(db.testCategories || []).some((category) => category.companyId === companyId && category.topic === value)) {
      fail('Bo‘lim topilmadi yoki o‘chirilgan.')
    }
    const normalized = list.map((question) => normalizeQuestion(question, value))
    db.testQuestions = db.testQuestions || []
    db.testQuestions.push(...normalized.map((question) => ({ ...question, companyId, teacherId })))
    return normalized.length
  })
}

export async function deleteManualQuestion({ companyId, teacherId, questionId }) {
  return mutateDatabase((db) => {
    const before = (db.testQuestions || []).length
    db.testQuestions = (db.testQuestions || []).filter((question) =>
      !(question.id === questionId && question.companyId === companyId && question.source === 'manual' &&
        (!question.teacherId || question.teacherId === teacherId))
    )
    return before !== (db.testQuestions || []).length
  })
}

export async function deleteManualQuestionsByIds({ companyId, teacherId, topic, ids }) {
  const idSet = new Set((Array.isArray(ids) ? ids : []).map(String).filter(Boolean))
  if (!idSet.size) fail('Savollar tanlanmadi.')
  return mutateDatabase((db) => {
    const before = (db.testQuestions || []).length
    db.testQuestions = (db.testQuestions || []).filter((question) =>
      !(idSet.has(question.id) && question.companyId === companyId && question.source === 'manual' &&
        (!topic || question.topic === topic) && (!question.teacherId || question.teacherId === teacherId))
    )
    return before - (db.testQuestions || []).length
  })
}

export async function deleteManualQuestionsByTopic({ companyId, teacherId, topic }) {
  const value = normalizeTopic(topic)
  return mutateDatabase((db) => {
    if (!(db.testCategories || []).some((category) => category.companyId === companyId && category.topic === value)) {
      fail('Bo‘lim topilmadi yoki o‘chirilgan.')
    }
    const before = (db.testQuestions || []).length
    db.testQuestions = (db.testQuestions || []).filter((question) =>
      !(question.companyId === companyId && question.topic === value &&
        (question.source !== 'manual' || !question.teacherId || question.teacherId === teacherId))
    )
    return before - (db.testQuestions || []).length
  })
}

export function getTeacherTestData(db, { companyId, teacherId }) {
  const reviewWindowMs = 24 * 60 * 60 * 1000
  const nowMs = Date.now()
  const questions = (db.testQuestions || []).filter((question) => question.companyId === companyId)
  const manual = questions.filter((question) => question.source === 'manual' && (!question.teacherId || question.teacherId === teacherId))
  const assignments = (db.testAssignments || [])
    .filter((assignment) => assignment.companyId === companyId && assignment.teacherId === teacherId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((assignment) => {
      const attempts = (db.testAttempts || []).filter((attempt) => attempt.assignmentId === assignment.id)
      const targetStudents = (db.students || []).filter((student) =>
        !student.deletedAt && student.status === 'faol' && student.companyId === companyId &&
        studentGroupIds(student).some((id) => (assignment.groupIds || []).includes(id))
      )
      const questionMap = getQuestionMap(assignment)
      const students = targetStudents.map((student) => {
        const own = attempts
          .filter((attempt) => attempt.studentId === student.id)
          .sort((a, b) => b.attemptNumber - a.attemptNumber)
          .map((attempt) => {
            const answers = attempt.answers || {}
            const attemptEndsAtMs = new Date(attempt.endsAt || assignment.endsAt || '').getTime()
            const reviewUntilMs = attemptEndsAtMs + reviewWindowMs
            const reviewAvailable = attempt.status === 'submitted' &&
              Number.isFinite(attemptEndsAtMs) &&
              nowMs >= attemptEndsAtMs &&
              nowMs < reviewUntilMs
            const details = reviewAvailable
              ? (attempt.questionIds || []).map((questionId) => {
                const question = questionMap.get(questionId)
                if (!question) return null
                const chosenIndex = Number.isInteger(answers[questionId]) ? answers[questionId] : null
                return {
                  id: question.id,
                  text: question.text,
                  topic: question.topic,
                  options: question.options,
                  correctIndex: question.correctIndex,
                  chosenIndex,
                  correct: chosenIndex === question.correctIndex
                }
              }).filter(Boolean)
              : []
            return {
              id: attempt.id,
              attemptNumber: attempt.attemptNumber,
              status: attempt.status,
              enteredAt: attempt.enteredAt || attempt.createdAt || '',
              submittedAt: attempt.submittedAt || '',
              reviewAvailable,
              reviewUntil: reviewAvailable ? new Date(reviewUntilMs).toISOString() : '',
              correctCount: Number(attempt.correctCount || 0),
              total: Number(attempt.total || details.length || assignment.questionCount || 0),
              grade: Number(attempt.grade || 0),
              passed: attempt.passed ?? null,
              violations: Number(attempt.violations || 0),
              disqualificationReason: attempt.disqualificationReason || '',
              details
            }
          })
        const active = own.find((attempt) => attempt.status === 'active') || null
        const latest = own[0] || null
        return {
          id: student.id,
          fullName: student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'O‘quvchi',
          status: active ? 'active' : latest?.status || 'not_started',
          entered: Boolean(active || latest),
          enteredAt: active?.enteredAt || latest?.enteredAt || '',
          correctCount: latest?.correctCount ?? 0,
          total: latest?.total ?? 0,
          grade: latest?.grade ?? 0,
          passed: latest?.passed ?? null,
          violations: latest?.violations || 0,
          attempts: own
        }
      })
      return {
        ...publicAssignment(assignment),
        submittedCount: attempts.filter((attempt) => attempt.status === 'submitted').length,
        disqualifiedCount: attempts.filter((attempt) => attempt.status === 'disqualified').length,
        activeCount: attempts.filter((attempt) => attempt.status === 'active').length,
        studentCount: targetStudents.length,
        students
      }
    })
  return {
    topics: categoryTopics(db, companyId),
    manualCounts: Object.fromEntries(categoryTopics(db, companyId).map(({ topic }) => [topic, manual.filter((question) => question.topic === topic).length])),
    aiCounts: {},
    manualQuestions: manual.slice(-200).reverse().map(({ id, topic, text, options, correctIndex, source }) =>
      ({ id, topic, text, options, correctIndex, source })),
    assignments: assignments.slice(0, 50)
  }
}
