import XLSX from 'xlsx'
import { buildCompanyExportWorkbook } from './company-export.js'

function sheetName(base, used) {
  let name = String(base || 'Sheet').slice(0, 31)
  let suffix = 1
  while (used.has(name)) {
    const tail = ` (${suffix})`
    name = `${String(base).slice(0, 31 - tail.length)}${tail}`
    suffix += 1
  }
  used.add(name)
  return name
}

function appendSheet(workbook, name, rows, used) {
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), sheetName(name, used))
}

function usedSheetNames(workbook) {
  return new Set(workbook.SheetNames || [])
}

function appendAiSheets(workbook, { reply, messages }) {
  const used = usedSheetNames(workbook)
  const summaryRows = [
    ['EduNur AI hisoboti'],
    ['Sana', new Date().toISOString()],
    [],
    ['AI xulosa'],
    ...String(reply || '').split('\n').map((line) => [line])
  ]
  appendSheet(workbook, 'AI xulosa', summaryRows, used)
  const chatMessages = [...(Array.isArray(messages) ? messages : [])]
  if (reply) chatMessages.push({ role: 'assistant', content: reply })
  const chatRows = [
    ['Rol', 'Matn'],
    ...chatMessages.map((message) => [
      message.role === 'user' ? 'Foydalanuvchi' : 'AI',
      String(message.content || '').slice(0, 4000)
    ])
  ]
  appendSheet(workbook, 'AI suhbat', chatRows, used)
  return workbook
}

function studentGroupIds(student) {
  const ids = Array.isArray(student?.groupIds) ? student.groupIds : [student?.groupId]
  return [...new Set(ids.filter(Boolean))]
}

function groupRows(db, company, groupList) {
  const teachers = new Map((db.users || []).filter((user) => user.companyId === company.id && !user.deletedAt).map((user) => [user.id, user.fullName || user.login || '']))
  const students = (db.students || []).filter((student) => student.companyId === company.id && !student.deletedAt)
  return [
    ['Guruh', 'Kurs', 'O‘qituvchi', 'Kunlar', 'Vaqt', 'Xona', 'Sig‘im', 'O‘quvchilar', 'Holat'],
    ...groupList.map((group) => [
      group.name || '',
      group.course || '',
      teachers.get(group.teacherId) || '',
      (group.days || []).join(', '),
      group.time || '',
      group.room || '',
      Number(group.capacity || 0),
      students.filter((student) => !student.deletedAt && studentGroupIds(student).includes(group.id)).length,
      group.status || ''
    ])
  ]
}

function studentRows(db, company, studentList, groupList) {
  const groupMap = new Map(groupList.map((group) => [group.id, group.name || '']))
  return [
    ['Ism-familiya', 'Telefon', 'Guruhlar', 'Holat', 'Oylik to‘lov', 'Balans', 'Qabul sanasi'],
    ...studentList.map((student) => [
      student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' ') || '',
      student.phone || '',
      studentGroupIds(student).map((id) => groupMap.get(id)).filter(Boolean).join(', '),
      student.status || '',
      Number(student.monthlyFee || 0),
      Number(student.balance || 0),
      student.joinedAt || ''
    ])
  ]
}

function paymentRows(db, company, studentList, groupList) {
  const studentIds = new Set(studentList.map((student) => student.id))
  const studentMap = new Map(studentList.map((student) => [student.id, student.fullName || '']))
  const groupMap = new Map(groupList.map((group) => [group.id, group.name || '']))
  return [
    ['Sana', 'O‘quvchi', 'Guruh', 'Summa', 'Usul', 'Turi', 'Oy', 'Izoh'],
    ...(db.payments || [])
      .filter((payment) => payment.companyId === company.id && studentIds.has(payment.studentId))
      .sort((a, b) => String(b.paidAt || '').localeCompare(String(a.paidAt || '')))
      .map((payment) => [
        payment.paidAt || '',
        studentMap.get(payment.studentId) || '',
        groupMap.get(payment.groupId) || '',
        Number(payment.amount || 0),
        payment.method || '',
        payment.paymentType || '',
        payment.monthKey || '',
        payment.note || ''
      ])
  ]
}

function teacherOrCompanyWorkbook({ role, db, company, user, language }) {
  const workbook = XLSX.utils.book_new()
  const used = usedSheetNames(workbook)
  const companyId = company?.id
  const allGroups = (db.groups || []).filter((group) => group.companyId === companyId && !group.deletedAt)
  const groups = role === 'teacher'
    ? allGroups.filter((group) => String(group.teacherId || '') === String(user?.id || ''))
    : allGroups
  const groupIds = new Set(groups.map((group) => group.id))
  const allStudents = (db.students || []).filter((student) => student.companyId === companyId && !student.deletedAt)
  const students = role === 'teacher'
    ? allStudents.filter((student) => studentGroupIds(student).some((id) => groupIds.has(id)))
    : allStudents
  appendSheet(workbook, "Guruhlar", groupRows(db, company, groups), used)
  appendSheet(workbook, "O'quvchilar", studentRows(db, company, students, groups), used)
  appendSheet(workbook, "To'lovlar", paymentRows(db, company, students, groups), used)
  void language
  return workbook
}

function ownerWorkbook({ db }) {
  const workbook = XLSX.utils.book_new()
  const used = usedSheetNames(workbook)
  const companies = (db.companies || []).filter((company) => !company.deletedAt)
  const companyRows = [
    ['ID', 'Markaz', 'Holat', 'Tarif', 'Obuna oxiri', 'O‘quvchilar', 'Guruhlar'],
    ...companies.map((company) => [
      company.id,
      company.name || '',
      company.status || '',
      company.subscription?.planName || company.subscription?.planId || '',
      company.subscription?.paidThrough || '',
      (db.students || []).filter((student) => student.companyId === company.id && !student.deletedAt).length,
      (db.groups || []).filter((group) => group.companyId === company.id && !group.deletedAt).length
    ])
  ]
  appendSheet(workbook, 'Kompaniyalar', companyRows, used)
  const paymentRowsData = [['Markaz', 'To‘lov ID', 'Summa', 'Holat', 'Yuborilgan', 'Ko‘rilgan']]
  for (const company of companies) {
    for (const payment of company.payments || []) {
      paymentRowsData.push([
        company.name || '',
        payment.id || '',
        Number(payment.amount || 0),
        payment.status || '',
        payment.submittedAt || '',
        payment.reviewedAt || ''
      ])
    }
  }
  appendSheet(workbook, "To'lovlar", paymentRowsData, used)
  return workbook
}

function studentWorkbook({ db, company, student }) {
  const workbook = XLSX.utils.book_new()
  const used = usedSheetNames(workbook)
  const companyId = company?.id || student?.companyId
  const groupIds = studentGroupIds(student)
  const groups = (db.groups || []).filter((group) => group.companyId === companyId && !group.deletedAt && groupIds.includes(group.id))
  const groupName = new Map(groups.map((group) => [group.id, group.name || '']))
  appendSheet(workbook, "O'quvchi", [
    ['Ism-familiya', 'Holat', 'Balans', 'Oylik to‘lov', 'Markaz', 'Guruhlar'],
    [
      student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' ') || '',
      student.status || '',
      Number(student.balance || 0),
      Number(student.monthlyFee || 0),
      company?.name || '',
      groups.map((group) => group.name).filter(Boolean).join(', ')
    ]
  ], used)
  appendSheet(workbook, 'Guruhlar', groupRows(db, company || { id: companyId }, groups), used)
  appendSheet(workbook, 'Baholar', [
    ['Sana', 'Guruh', 'Baho', 'Izoh'],
    ...(db.grades || [])
      .filter((grade) => grade.companyId === companyId && grade.studentId === student.id)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 200)
      .map((grade) => [grade.date || '', groupName.get(grade.groupId) || '', Number(grade.grade || 0), grade.note || ''])
  ], used)
  const attendanceRows = [['Sana', 'Guruh', 'Holat']]
  for (const entry of db.attendance || []) {
    if (entry.companyId !== companyId || !groupIds.includes(entry.groupId)) continue
    for (const record of entry.records || []) {
      if (record.studentId === student.id) {
        attendanceRows.push([entry.date || '', groupName.get(entry.groupId) || '', record.status || ''])
      }
    }
  }
  appendSheet(workbook, 'Davomat', attendanceRows.sort((a, b) => String(b[0]).localeCompare(String(a[0]))).slice(0, 250), used)
  appendSheet(workbook, 'Uy vazifalari', [
    ['Sana', 'Guruh', 'Vazifa', 'Holat', 'Izoh'],
    ...(db.homeworkChecks || [])
      .filter((entry) => entry.companyId === companyId && entry.studentId === student.id)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 200)
      .map((entry) => [entry.date || '', groupName.get(entry.groupId) || '', entry.title || '', entry.status || '', entry.note || ''])
  ], used)
  appendSheet(workbook, 'Testlar', [
    ['Sana', 'Test', 'Holat', 'Baho', 'To‘g‘ri', 'Jami'],
    ...(db.testAttempts || [])
      .filter((attempt) => attempt.companyId === companyId && attempt.studentId === student.id)
      .slice(0, 100)
      .map((attempt) => {
        const assignment = (db.testAssignments || []).find((item) => item.id === attempt.assignmentId)
        return [
          String(attempt.submittedAt || attempt.createdAt || '').slice(0, 10),
          assignment?.title || '',
          attempt.status || '',
          attempt.grade ?? '',
          attempt.correctCount ?? '',
          attempt.total ?? ''
        ]
      })
  ], used)
  return workbook
}

export function buildAiReportWorkbook({
  role = 'company',
  actorRole = '',
  db,
  company = null,
  student = null,
  user = null,
  reply = '',
  messages = [],
  language = 'uz'
}) {
  let workbook
  const normalized = String(role || 'company')
  if (normalized === 'company' && company && ['boshliq', 'menejer'].includes(actorRole)) {
    workbook = XLSX.read(buildCompanyExportWorkbook(db, company.id, language), { type: 'buffer' })
  } else if (normalized === 'company' || normalized === 'teacher') {
    workbook = teacherOrCompanyWorkbook({ role: normalized, db, company, user, language })
  } else if (normalized === 'owner') {
    workbook = ownerWorkbook({ db })
  } else {
    workbook = studentWorkbook({ db, company, student })
  }
  appendAiSheets(workbook, { reply, messages })
  return XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' })
}
