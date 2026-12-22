import XLSX from 'xlsx'

const ALIASES = {
  students: {
    fullName: ['fullname', 'full name', 'ism familiya', 'ism-familiya', 'oquvchi', 'name', 'nomi'],
    firstName: ['ism', 'firstname', 'first name', 'birinchi ism'],
    lastName: ['familiya', 'lastname', 'last name', 'familya'],
    phone: ['tel', 'telefon', 'telraqam', 'tel raqam', 'telefon raqami', 'phone', 'mobile'],
    parentName: ['otaona', 'ota ona', 'ota-ona', 'vakil', 'parent', 'parentname', 'ota ismi'],
    parentPhone: ['otona tel', 'ota ona tel', 'ota-ona tel', 'vakil tel', 'parentphone', 'parent tel', 'ota ona telefon'],
    groups: ['guruh', 'group', 'groupname', 'guruhlar', 'sinf'],
    status: ['holat', 'status'],
    balance: ['balans', 'balance', 'qoldiq'],
    monthlyFee: ['oylik', 'oylik tolov', 'monthlyfee', 'fee'],
    joinedAt: ['qabul sanasi', 'qabul', 'joinedat', 'join date', 'boshlagan sana'],
    birthDate: ['tugilgan sana', 'tugilgan', 'birthdate', 'birth day', 'tug ilgan sana'],
    notes: ['izoh', 'notes', 'note', '_comment']
  },
  groups: {
    name: ['guruh', 'guruh nomi', 'name', 'group', 'groupname'],
    course: ['kurs', 'course', 'yonilish', 'yo nalish', 'fan'],
    teacherName: ['oqituvchi', "o'qituvchi", 'teacher', 'teachername', 'ustoz'],
    days: ['kunlar', 'days', 'dars kunlari', 'hafta kunlari'],
    time: ['vaqt', 'time', 'dars vaqti'],
    room: ['xona', 'room', 'auditoriya'],
    monthlyFee: ['oylik', 'oylik tolov', 'monthlyfee', 'fee'],
    telegramGroupLink: ['telegram', 'telegram guruh', 'link', 'havola', 'telegramgrouplink'],
    capacity: ['sigim', 'capacity', 'quvvat', 'ontalik'],
    startDate: ['boshlanish sanasi', 'boshlanish', 'startdate', 'start date'],
    endDate: ['tugash sanasi', 'tugash', 'enddate', 'end date'],
    status: ['holat', 'status']
  },
  users: {
    fullName: ['fullname', 'full name', 'ism familiya', 'ism-familiya', 'xodim', 'teacher', 'name'],
    firstName: ['ism', 'firstname', 'first name'],
    lastName: ['familiya', 'lastname', 'last name', 'familya'],
    login: ['login', 'foydalanuvchi', 'username'],
    password: ['parol', 'password'],
    phone: ['tel', 'telefon', 'tel raqam', 'telefon raqami', 'phone', 'mobile'],
    role: ['lavozim', 'role', 'vazifa', 'xodim turi']
  }
}

const TEMPLATE_HEADERS = {
  students: [
    'Ism', 'Familiya', 'Tel raqam', 'Ota-ona ismi', 'Ota-ona tel raqami',
    'Guruh', 'Tug\'ilgan sana', 'Qabul sanasi', 'Holat', 'Izoh'
  ],
  groups: [
    'Guruh nomi', 'Kurs', 'O\'qituvchi', 'Kunlar', 'Vaqt', 'Xona',
    'Oylik to\'lov', 'Telegram havolasi', 'Sig\'im', 'Boshlanish sanasi', 'Tugash sanasi', 'Holat'
  ],
  users: ['Ism', 'Familiya', 'Tel raqam', 'Login', 'Parol', 'Lavozim']
}

const DAY_ALIASES = {
  du: 'Du', dushanba: 'Du', se: 'Se', seshanba: 'Se', ch: 'Ch', chorshanba: 'Ch',
  pa: 'Pa', payshanba: 'Pa', ju: 'Ju', juma: 'Ju', sh: 'Sh', shanba: 'Sh', ya: 'Ya', yakshanba: 'Ya'
}

function norm(value) {
  return String(value ?? '')
    .replace(/[‘’`´']/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0400-\u04ff]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function cell(row, aliases) {
  for (const alias of aliases) {
    const key = norm(alias)
    if (Object.hasOwn(row, key)) return String(row[key] ?? '').trim()
  }
  for (const alias of aliases) {
    const key = norm(alias)
    const found = Object.keys(row).find((item) => item === key || item.startsWith(`${key} `))
    if (found) return String(row[found] ?? '').trim()
  }
  return ''
}

function numberValue(value, fallback = 0) {
  const parsed = Number(String(value ?? '').replace(/[^\d.,-]/g, '').replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : fallback
}

function isoDate(value) {
  if (!value) return ''
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10)
  if (typeof value === 'number') {
    const parts = XLSX.SSF.parse_date_code(value)
    if (!parts) return ''
    return `${parts.y}-${String(parts.m).padStart(2, '0')}-${String(parts.d).padStart(2, '0')}`
  }
  const text = String(value).trim().replace(/[./]/g, '-')
  const match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) || text.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/)
  if (!match) return ''
  const [year, month, day] = match[1].length === 4
    ? [match[1], match[2], match[3]]
    : [match[3], match[2], match[1]]
  const monthNumber = Number(month)
  const dayNumber = Number(day)
  if (monthNumber < 1 || monthNumber > 12 || dayNumber < 1 || dayNumber > 31) return ''
  return `${year}-${String(monthNumber).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`
}

function daysValue(value) {
  const parts = String(value ?? '').split(/[,;|\s]+/).filter(Boolean)
  return [...new Set(parts.map((part) => DAY_ALIASES[norm(part)]).filter(Boolean))]
}

function listValue(value) {
  return [...new Set(String(value ?? '').split(/[,;|]+/).map((part) => part.trim()).filter(Boolean))]
}

function statusValue(value, fallback) {
  const text = norm(value)
  if (!text) return fallback
  if (['faol', 'active', '1', 'ha', 'yes'].includes(text)) return 'faol'
  if (['muzlatilgan', 'muzlatilgan holat', 'paused', 'inactive', '0'].includes(text)) return 'muzlatilgan'
  if (['bitirgan', 'completed', 'done', 'graduated'].includes(text)) return 'bitirgan'
  if (['yakunlangan', 'closed', 'finished'].includes(text)) return 'yakunlangan'
  if (['kutilmoqda', 'pending', 'waiting'].includes(text)) return 'kutilmoqda'
  return fallback
}

function prepareRows(rows) {
  return rows.map((row) => Object.fromEntries(
    Object.entries(row || {}).map(([key, value]) => [norm(key), value])
  ))
}

function sheetRows(workbook, mode, sheetHint) {
  const names = workbook.SheetNames
  let sheetName = ''
  if (sheetHint) sheetName = names.find((name) => norm(name).includes(norm(sheetHint))) || ''
  if (!sheetName && mode !== 'all') {
    const hints = mode === 'students' ? ['oquvchi', 'student'] : mode === 'groups' ? ['guruh', 'group'] : ['xodim', 'teacher', 'user']
    sheetName = names.find((name) => hints.some((hint) => norm(name).includes(hint))) || names[0]
  }
  if (!sheetName && mode === 'all') sheetName = names[0]
  const sheet = workbook.Sheets[sheetName]
  if (!sheet) return []
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true })
  if (rows.length > 2000) throw new Error('Bitta faylda ko‘pi bilan 2000 qator bo‘lishi mumkin.')
  return prepareRows(rows)
}

function normalizedStudents(rows) {
  return rows.map((row, index) => {
    const firstName = cell(row, ALIASES.students.firstName)
    const lastName = cell(row, ALIASES.students.lastName)
    const fullName = cell(row, ALIASES.students.fullName) || [firstName, lastName].filter(Boolean).join(' ')
    return {
      row: index + 2,
      fullName,
      phone: cell(row, ALIASES.students.phone),
      parentName: cell(row, ALIASES.students.parentName),
      parentPhone: cell(row, ALIASES.students.parentPhone),
      groups: listValue(cell(row, ALIASES.students.groups)),
      status: statusValue(cell(row, ALIASES.students.status), 'faol'),
      balance: numberValue(cell(row, ALIASES.students.balance), 0),
      monthlyFee: numberValue(cell(row, ALIASES.students.monthlyFee), 0),
      joinedAt: isoDate(cell(row, ALIASES.students.joinedAt)) || new Date().toISOString().slice(0, 10),
      birthDate: isoDate(cell(row, ALIASES.students.birthDate)),
      notes: cell(row, ALIASES.students.notes)
    }
  }).filter((entry) => entry.fullName || entry.phone)
}

function normalizedGroups(rows) {
  return rows.map((row, index) => ({
    row: index + 2,
    name: cell(row, ALIASES.groups.name),
    course: cell(row, ALIASES.groups.course),
    teacherName: cell(row, ALIASES.groups.teacherName),
    days: daysValue(cell(row, ALIASES.groups.days)),
    time: cell(row, ALIASES.groups.time),
    room: cell(row, ALIASES.groups.room),
    monthlyFee: numberValue(cell(row, ALIASES.groups.monthlyFee), 0),
    telegramGroupLink: cell(row, ALIASES.groups.telegramGroupLink),
    capacity: Math.max(1, numberValue(cell(row, ALIASES.groups.capacity), 20)),
    startDate: isoDate(cell(row, ALIASES.groups.startDate)) || new Date().toISOString().slice(0, 10),
    endDate: isoDate(cell(row, ALIASES.groups.endDate)),
    status: statusValue(cell(row, ALIASES.groups.status), 'faol')
  })).filter((entry) => entry.name || entry.course)
}

function normalizedUsers(rows) {
  return rows.map((row, index) => {
    const firstName = cell(row, ALIASES.users.firstName)
    const lastName = cell(row, ALIASES.users.lastName)
    const roleText = norm(cell(row, ALIASES.users.role))
    return {
      row: index + 2,
      fullName: cell(row, ALIASES.users.fullName) || [firstName, lastName].filter(Boolean).join(' '),
      login: cell(row, ALIASES.users.login),
      password: cell(row, ALIASES.users.password),
      phone: cell(row, ALIASES.users.phone),
      role: ['menejer', 'manager', 'boshqaruvchi'].includes(roleText) ? 'menejer' : 'xodim'
    }
  }).filter((entry) => entry.fullName || entry.phone || entry.login)
}

export function parseImportWorkbook(buffer, mode = 'all', sheetHint = '') {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true })
  if (mode === 'all') {
    const studentsSheet = workbook.SheetNames.find((name) => /o.quvchi|student/i.test(norm(name)))
    const groupsSheet = workbook.SheetNames.find((name) => /guruh|group/i.test(norm(name)))
    const usersSheet = workbook.SheetNames.find((name) => /xodim|teacher|user/i.test(norm(name)))
    return {
      students: studentsSheet ? normalizedStudents(sheetRows(workbook, 'students', studentsSheet)) : [],
      groups: groupsSheet ? normalizedGroups(sheetRows(workbook, 'groups', groupsSheet)) : [],
      users: usersSheet ? normalizedUsers(sheetRows(workbook, 'users', usersSheet)) : []
    }
  }
  const rows = sheetRows(workbook, mode, sheetHint)
  return {
    students: mode === 'students' ? normalizedStudents(rows) : [],
    groups: mode === 'groups' ? normalizedGroups(rows) : [],
    users: mode === 'users' ? normalizedUsers(rows) : []
  }
}

export function buildImportTemplateBuffer(mode) {
  const headers = TEMPLATE_HEADERS[mode] || TEMPLATE_HEADERS.students
  const samples = {
    students: ['Ali', 'Valiyev', '+998901234567', 'Vali Valiyev', '+998901234568', 'Frontend-1', '2010-05-12', '2026-09-01', 'faol', ''],
    groups: ['Frontend-1', 'Frontend', 'Sardor Ahmedov', 'Du Ch Pa', '18:00 - 19:00', '201', '350000', 'https://t.me/example', '20', '2026-09-01', '', 'faol'],
    users: ['Sardor', 'Ahmedov', '+998901111111', 'sardor001', 'Temp1234', 'xodim']
  }
  const sheet = XLSX.utils.aoa_to_sheet([headers, samples[mode] || samples.students])
  sheet['!cols'] = headers.map(() => ({ wch: 20 }))
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, mode === 'students' ? 'Oquvchilar' : mode === 'groups' ? 'Guruhlar' : 'Xodimlar')
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })
}
