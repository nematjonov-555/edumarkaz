import { newId } from './db.js'
import { todayISO } from './utils.js'

const DAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']

function monthOffsetDate(offset, day) {
  const now = new Date()
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1))
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  first.setUTCDate(Math.min(day, lastDay))
  return first.toISOString().slice(0, 10)
}

function dateDaysAgo(daysAgo) {
  const date = new Date(`${todayISO()}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() - daysAgo)
  return date.toISOString().slice(0, 10)
}

export function seedDemoCenter(db, company, boss, createdAt = new Date().toISOString()) {
  const companyId = company.id
  const today = todayISO()
  const startDate = monthOffsetDate(5, 1)
  const groups = [
    {
      id: newId(),
      companyId,
      name: 'Ingliz tili · A1',
      course: 'Ingliz tili',
      teacherId: '',
      days: ['Du', 'Ch', 'Ju'],
      time: '09:00 - 10:30',
      room: '101-xona',
      monthlyFee: 420000,
      telegramGroupLink: '',
      branchId: '',
      capacity: 10,
      startDate,
      endDate: '',
      status: 'faol',
      createdAt,
      createdBy: boss.id
    },
    {
      id: newId(),
      companyId,
      name: 'Matematika · 7-sinf',
      course: 'Matematika',
      teacherId: '',
      days: ['Se', 'Pa', 'Sh'],
      time: '14:00 - 15:30',
      room: '202-xona',
      monthlyFee: 350000,
      telegramGroupLink: '',
      branchId: '',
      capacity: 10,
      startDate,
      endDate: '',
      status: 'faol',
      createdAt,
      createdBy: boss.id
    },
    {
      id: newId(),
      companyId,
      name: 'Individual IELTS',
      course: 'IELTS tayyorgarlik',
      teacherId: '',
      days: ['Du', 'Pa'],
      time: '16:00 - 17:00',
      room: '303-xona',
      monthlyFee: 650000,
      telegramGroupLink: '',
      branchId: '',
      capacity: 1,
      startDate,
      endDate: '',
      status: 'faol',
      createdAt,
      createdBy: boss.id
    }
  ]

  const students = [
    { fullName: 'Dilnoza Karimova', groupIndex: 0 },
    { fullName: 'Azizbek Sobirov', groupIndex: 0 },
    { fullName: 'Madina Ergasheva', groupIndex: 0 },
    { fullName: 'Sardor Ibrohimov', groupIndex: 1 },
    { fullName: 'Mohira Tursunova', groupIndex: 1 },
    { fullName: 'Jasur Usmonov', groupIndex: 2 }
  ].map(({ fullName, groupIndex }, index) => {
    const group = groups[groupIndex]
    return {
      id: newId(),
      companyId,
      fullName,
      phone: '',
      parentName: '',
      parentPhone: '',
      groupId: group.id,
      groupIds: [group.id],
      branchId: '',
      status: 'faol',
      balance: group.monthlyFee,
      monthlyFee: 0,
      joinedAt: monthOffsetDate(5, 4 + index * 3),
      birthDate: '',
      notes: 'Demo o‘quvchi',
      createdAt,
      createdBy: boss.id
    }
  })

  db.groups.push(...groups)
  db.students.push(...students)

  const payments = []
  const paymentCounts = [4, 2, 3, 1, 4, 2]
  for (let monthOffset = 5; monthOffset >= 0; monthOffset -= 1) {
    const count = paymentCounts[monthOffset]
    for (let index = 0; index < count; index += 1) {
      const student = students[(monthOffset * 2 + index) % students.length]
      const group = groups.find((entry) => entry.id === student.groupId)
      const share = [0.62, 0.84, 1, 0.73][index % 4]
      const amount = Math.round((group.monthlyFee * share) / 1000) * 1000
      const day = monthOffset === 0
        ? Math.max(1, Number(today.slice(8, 10)) - index)
        : [4, 10, 17, 24][index]
      const paidAt = monthOffsetDate(monthOffset, day)
      payments.push({
        id: newId(),
        companyId,
        studentId: student.id,
        paymentType: 'monthly',
        groupId: group.id,
        monthKey: paidAt.slice(0, 7),
        amount,
        method: ['naqd', 'karta', 'bank'][index % 3],
        paidAt,
        note: 'Demo oylik to‘lovi',
        createdAt: `${paidAt}T10:00:00.000Z`,
        createdBy: boss.id
      })
      if (monthOffset === 0) student.balance = Math.max(0, student.balance - amount)
    }
  }

  for (let daysAgo = 6; daysAgo >= 0; daysAgo -= 1) {
    const paidAt = dateDaysAgo(daysAgo)
    const student = students[(daysAgo + 2) % students.length]
    payments.push({
      id: newId(),
      companyId,
      studentId: student.id,
      paymentType: 'other',
      amount: 85000 + ((daysAgo * 37000) % 145000),
      method: daysAgo % 2 ? 'karta' : 'naqd',
      paidAt,
      note: 'Demo qo‘shimcha xizmat',
      createdAt: `${paidAt}T15:00:00.000Z`,
      createdBy: boss.id
    })
  }
  db.payments.push(...payments)

  for (let daysAgo = 13; daysAgo >= 0; daysAgo -= 1) {
    const date = dateDaysAgo(daysAgo)
    const weekday = DAYS[(new Date(`${date}T00:00:00.000Z`).getUTCDay() + 6) % 7]
    for (const group of groups) {
      if (!group.days.includes(weekday)) continue
      const groupStudents = students.filter((student) => student.groupId === group.id)
      db.attendance.push({
        id: newId(),
        companyId,
        groupId: group.id,
        date,
        records: groupStudents.map((student, index) => ({
          studentId: student.id,
          status: ['present', 'present', 'late', 'absent'][(daysAgo + index * 2) % 4]
        })),
        createdAt: `${date}T17:00:00.000Z`,
        updatedAt: `${date}T17:00:00.000Z`,
        updatedBy: boss.id
      })
    }
  }

  db.leads.push(
    {
      id: newId(),
      companyId,
      fullName: 'Shahnoza Qodirova',
      phone: '',
      source: 'instagram',
      campaign: 'Demo so‘rovi',
      status: 'sinov',
      note: 'Sinov darsiga yozilgan demo lid',
      assignedTo: boss.id,
      createdAt,
      createdBy: boss.id
    },
    {
      id: newId(),
      companyId,
      fullName: 'Bekzod Rasulov',
      phone: '',
      source: 'tavsiya',
      campaign: '',
      status: 'yangi',
      note: 'Demo yangi lid',
      assignedTo: boss.id,
      createdAt,
      createdBy: boss.id
    },
    {
      id: newId(),
      companyId,
      fullName: 'Malika Asqarova',
      phone: '',
      source: 'telegram',
      campaign: '',
      status: 'yozildi',
      note: 'Demo o‘quvchiga aylangan lid',
      assignedTo: boss.id,
      createdAt,
      createdBy: boss.id
    }
  )
}
