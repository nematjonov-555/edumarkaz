import XLSX from 'xlsx'

const HEADERS = {
  uz: {
    sheets: ['Oquvchilar', 'Guruhlar', 'To‘lovlar', 'Davomat', 'Baholar', 'Uy vazifalari', 'Lidlar'],
    students: ['Ism-familiya', 'Telefon', 'Ota-ona', 'Ota-ona telefoni', 'Guruhlar', 'Holat', 'Qabul sanasi', 'Oylik to‘lov', 'Balans', 'Izoh'],
    groups: ['Guruh', 'Kurs', 'O‘qituvchi', 'Kunlar', 'Vaqt', 'Xona', 'Sig‘im', 'Oylik to‘lov', 'Holat'],
    payments: ['Sana', 'O‘quvchi', 'Guruh', 'Summa', 'Usul', 'Turi', 'Hisob-kitob oyi', 'Izoh'],
    attendance: ['Sana', 'O‘quvchi', 'Guruh', 'Holat'],
    grades: ['Sana', 'O‘quvchi', 'Guruh', 'Baho', 'Izoh'],
    homework: ['Sana', 'O‘quvchi', 'Guruh', 'Vazifa', 'Holat', 'Izoh'],
    leads: ['Ism', 'Telefon', 'Manba', 'Bosqich', 'Mas’ul', 'Izoh', 'Yaratilgan sana']
  },
  ru: {
    sheets: ['Ученики', 'Группы', 'Платежи', 'Посещаемость', 'Оценки', 'Домашние задания', 'Лиды'],
    students: ['Имя и фамилия', 'Телефон', 'Родитель', 'Телефон родителя', 'Группы', 'Статус', 'Дата зачисления', 'Ежемесячная оплата', 'Баланс', 'Примечание'],
    groups: ['Группа', 'Курс', 'Преподаватель', 'Дни', 'Время', 'Аудитория', 'Вместимость', 'Ежемесячная оплата', 'Статус'],
    payments: ['Дата', 'Ученик', 'Группа', 'Сумма', 'Способ', 'Тип', 'Расчётный месяц', 'Примечание'],
    attendance: ['Дата', 'Ученик', 'Группа', 'Статус'],
    grades: ['Дата', 'Ученик', 'Группа', 'Оценка', 'Примечание'],
    homework: ['Дата', 'Ученик', 'Группа', 'Задание', 'Статус', 'Примечание'],
    leads: ['Имя', 'Телефон', 'Источник', 'Этап', 'Ответственный', 'Примечание', 'Дата создания']
  },
  en: {
    sheets: ['Students', 'Groups', 'Payments', 'Attendance', 'Grades', 'Homework', 'Leads'],
    students: ['Full name', 'Phone', 'Parent', 'Parent phone', 'Groups', 'Status', 'Enrollment date', 'Monthly fee', 'Balance', 'Notes'],
    groups: ['Group', 'Course', 'Teacher', 'Days', 'Time', 'Room', 'Capacity', 'Monthly fee', 'Status'],
    payments: ['Date', 'Student', 'Group', 'Amount', 'Method', 'Type', 'Billing month', 'Notes'],
    attendance: ['Date', 'Student', 'Group', 'Status'],
    grades: ['Date', 'Student', 'Group', 'Grade', 'Notes'],
    homework: ['Date', 'Student', 'Group', 'Assignment', 'Status', 'Notes'],
    leads: ['Name', 'Phone', 'Source', 'Stage', 'Assignee', 'Notes', 'Created at']
  }
}

function rowsFor(db, companyId, language) {
  const headers = HEADERS[language] || HEADERS.uz
  const students = db.students.filter((item) => item.companyId === companyId && !item.deletedAt)
  const groups = db.groups.filter((item) => item.companyId === companyId && !item.deletedAt)
  const studentMap = new Map(students.map((item) => [item.id, item]))
  const groupMap = new Map(groups.map((item) => [item.id, item]))
  const userMap = new Map(db.users.filter((item) => item.companyId === companyId && !item.deletedAt).map((item) => [item.id, item.fullName]))
  const groupIdsFor = (student) => [...new Set(Array.isArray(student.groupIds) ? student.groupIds : [student.groupId])].filter((id) => groupMap.has(id))

  const attendance = db.attendance
    .filter((entry) => entry.companyId === companyId && groupMap.has(entry.groupId))
    .flatMap((entry) => (entry.records || [])
      .filter((record) => studentMap.has(record.studentId))
      .map((record) => [entry.date, studentMap.get(record.studentId).fullName, groupMap.get(entry.groupId).name, record.status]))

  return [
    [
      headers.students,
      students.map((student) => [
        student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' '),
        student.phone || '',
        student.parentName || '',
        student.parentPhone || '',
        groupIdsFor(student).map((id) => groupMap.get(id).name).join(', '),
        student.status || '',
        student.joinedAt || '',
        Number(student.monthlyFee || 0),
        Number(student.balance || 0),
        student.notes || ''
      ])
    ],
    [
      headers.groups,
      groups.map((group) => [
        group.name || '',
        group.course || '',
        userMap.get(group.teacherId) || '',
        (group.days || []).join(', '),
        group.time || '',
        group.room || '',
        Number(group.capacity || 0),
        Number(group.monthlyFee || 0),
        group.status || ''
      ])
    ],
    [
      headers.payments,
      db.payments.filter((entry) => entry.companyId === companyId).map((payment) => [
        payment.paidAt || '',
        studentMap.get(payment.studentId)?.fullName || payment.studentName || '',
        groupMap.get(payment.groupId)?.name || '',
        Number(payment.amount || 0),
        payment.method || '',
        payment.paymentType || '',
        payment.monthKey || '',
        payment.note || ''
      ])
    ],
    [headers.attendance, attendance],
    [
      headers.grades,
      db.grades.filter((entry) => entry.companyId === companyId && studentMap.has(entry.studentId)).map((grade) => [
        grade.date || '',
        studentMap.get(grade.studentId).fullName,
        groupMap.get(grade.groupId)?.name || '',
        Number(grade.grade || 0),
        grade.note || ''
      ])
    ],
    [
      headers.homework,
      db.homeworkChecks.filter((entry) => entry.companyId === companyId && studentMap.has(entry.studentId)).map((homework) => [
        homework.date || '',
        studentMap.get(homework.studentId).fullName,
        groupMap.get(homework.groupId)?.name || '',
        homework.title || '',
        homework.status || '',
        homework.note || ''
      ])
    ],
    [
      headers.leads,
      db.leads.filter((entry) => entry.companyId === companyId && !entry.deletedAt).map((lead) => [
        lead.fullName || lead.name || '',
        lead.phone || '',
        lead.source || '',
        lead.status || '',
        userMap.get(lead.assignedTo) || '',
        lead.notes || '',
        lead.createdAt || ''
      ])
    ]
  ]
}

export function buildCompanyExportWorkbook(db, companyId, language = 'uz') {
  const workbook = XLSX.utils.book_new()
  for (const [index, [header, rows]] of rowsFor(db, companyId, language).entries()) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([header, ...rows]), HEADERS[language]?.sheets[index] || HEADERS.uz.sheets[index])
  }
  return XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' })
}
