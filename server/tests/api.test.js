import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import nodemailer from 'nodemailer'
import express from 'express'

const botToken = '123456:student-portal-test-token'
process.env.TELEGRAM_BOT_TOKEN = botToken
process.env.TELEGRAM_MINI_APP_URL = 'https://edunur.duckdns.org/uz'

const { createMiniAppMenuButton, phoneDigits, telegramInitDataValid } = await import('../telegram.js')
const { studentMiniAppUrl } = await import('../urls.js')
const { setSecurityHeaders } = await import('../security-headers.js')
const { isBirthdayOnDate, queueStudentNotification } = await import('../student-notifications.js')
const {
  debtReminderText,
  formatDebtMonth,
  formatDebtMonthName,
  monthlyDebtors,
  recordMonthlyDebtReminders,
  validPaymentMonth
} = await import('../payment-reminders.js')
const { adaptQuestionOptions, answerIsCorrect, canRetryAttempt, getTeacherTestData } = await import('../test-service.js')
const { parseImportWorkbook, buildImportTemplateBuffer } = await import('../excel-import.js')
const { buildCompanyExportWorkbook } = await import('../company-export.js')
const XLSX = (await import('xlsx')).default
const { applyPlanModules, companyFeatureForRequest, moduleEnabled, planModules, subscriptionModules } = await import('../features.js')
const {
  addDays,
  canAssignGradeForAttendance,
  findGroupScheduleConflict,
  freezeSubscription,
  isValidGroupScheduleTime,
  resumeSubscription,
  subscriptionState
} = await import('../utils.js')
const { findPasswordResetAccount, isValidEmail, maskResetEmail, normalizeEmail, passwordResetCodeHash, passwordResetCodeMatches } = await import('../password-reset.js')
const { attendanceRiskAlerts, retentionRiskAlerts } = await import('../student-insights.js')
const { studentHistoryForMonth } = await import('../student-history.js')
const { isValidSupportTelegramLink } = await import('../support-link.js')
const { isLearningCenterPhotoFilename, normalizeCenterProfile, validateCenterInquiry } = await import('../learning-centers.js')
const { billingPlanAmount, billingPlansForCompany } = await import('../billing-plans.js')
const { groupCapacityProblem, groupStudentCount } = await import('../group-capacity.js')
const { seedDemoCenter } = await import('../demo-center-seed.js')
const { teacherGroupRosterSummary } = await import('../teacher-group-roster.js')
const { revenueTrendSeries } = await import('../revenue-series.js')
const { teacherGroupClassStatus } = await import('../../src/lib/teacherSchedule.js')
const { waitlistCounts, waitlistDuplicate, waitlistStatus } = await import('../waitlist.js')
const { addStudentMovement, studentMovementsFor } = await import('../student-movements.js')
const { branchIdsForGroups, branchName, branchTransferProblem, selectedStudentBranch } = await import('../branch-transfer.js')
const { createTeacherPlanCategory, deleteTeacherPlanCategory, listTeacherPlanCategories, prepareTeacherPlanTopics } = await import('../teacher-plan-service.js')
const { queueParentNotification, queueParentSmsNotification } = await import('../notification-queue.js')
const { buildWeeklyScheduleIcs } = await import('../../src/lib/calendar.js')
const { sendEmail } = await import('../email.js')
const {
  buildSystemPrompt,
  buildAssistantContext,
  buildStudentAssistantContext,
  expandQuickCommand,
  normalizeAttachment,
  normalizeRole,
  ownerTelegramSystemPrompt,
  parseAssistantOutput,
  parseOwnerTelegramReply,
  requestGemini,
  studentHomeworkRefusal,
  validateAssistantAction
} = await import('../ai-assistant.js')
const { applyUndoChanges, diffSnapshots, snapshotScope } = await import('../ai-actions.js')
const { buildAiReportWorkbook } = await import('../ai-report.js')
const {
  canChat,
  chatContacts,
  chatThread,
  hasUnreadChatMessages,
  markChatRead,
  sendChatMessage
} = await import('../chat-service.js')
const authRouteModule = await import('../routes/auth.js')
const authRoutes = authRouteModule.default
const { canCompanyUserLogin } = authRouteModule
const { isOwnerTelegramQuietTime, OWNER_TELEGRAM_QUIET_REPLY } = await import('../owner-telegram-assistant.js')
const { publicOwnerTelegramAccount } = await import('../owner-telegram-account.js')
const {
  decryptTwoFactorSecret,
  encryptTwoFactorSecret,
  generateBase32Secret,
  generateRecoveryCodes,
  hashRecoveryCode,
  hashTwoFactorPassword,
  otpauthUrl,
  publicTwoFactorStatus,
  totpCode,
  twoFactorPasswordProblem,
  verifyTotp,
  verifyUserTwoFactor,
  verifyUserTwoFactorAsync
} = await import('../two-factor.js')
const { parentDashboard } = await import('../routes/parent.js')
const { buildOwnerReport, createDailyBackup } = await import('../daily-automation.js')
const { tashkentMonthKey } = await import('../student-coins.js')
const { createPaymentReceiptNo, monthlyPaymentReceiptText } = await import('../payment-receipts.js')
const { companySummary, publicUser } = await import('../db.js')
const { logActivity } = await import('../utils.js')
const {
  decryptTelegramSecret,
  encryptTelegramSecret,
  normalizeTelegramError,
  normalizeTelegramPhone,
  publicTelegramAccount,
  telegramGroupLinkMessage,
  telegramGroupSummary,
  telegramGroupTitle,
  telegramPhoneProblem,
  telegramTeacherContact
} = await import('../telegram-account.js')

test('revenue trends include seven days, leap-month days, and all twelve months', () => {
  const trends = revenueTrendSeries([
    { paidAt: '2024-02-06', amount: 100 },
    { paidAt: '2024-02-12T10:00:00.000Z', amount: 200 },
    { paidAt: '2024-01-31', amount: 500 }
  ], new Date('2024-02-12T12:00:00.000Z'))

  assert.equal(trends.weekly.length, 7)
  assert.equal(trends.weekly[0].key, '2024-02-06')
  assert.equal(trends.weekly.at(-1).total, 200)
  assert.equal(trends.monthly.length, 29)
  assert.equal(trends.monthly[5].total, 100)
  assert.equal(trends.monthly.at(-1).key, '2024-02-29')
  assert.equal(trends.yearly.length, 12)
  assert.equal(trends.yearly[0].total, 500)
  assert.equal(trends.yearly[1].total, 300)
})

test('demo subscriptions receive a 14-day date and are tracked as trials', () => {
  assert.equal(addDays('2026-12-02', 14), '2026-12-16')
  assert.equal(subscriptionState({ subscription: { trial: true, paidThrough: '2026-12-16' } }).trial, true)
})

test('free plan subscriptions follow their paid-through window', () => {
  const state = subscriptionState({ subscription: { planId: 'free', free: true, monthlyFee: 0 } })
  assert.equal(state.free, true)
  assert.equal(state.active, false)
  const today = new Date().toISOString().slice(0, 10)
  assert.equal(subscriptionState({ subscription: { planId: 'free', free: true, paidThrough: addDays(today, 90) } }).active, true)
})

test('demo center seed adds varied revenue history and one-to-one schedule data', () => {
  const db = { groups: [], students: [], payments: [], attendance: [], leads: [] }
  const company = { id: 'demo-company' }
  const boss = { id: 'demo-boss' }
  seedDemoCenter(db, company, boss, new Date().toISOString())

  assert.equal(db.groups.length, 3)
  assert.equal(db.students.length, 6)
  assert.equal(db.groups.find((group) => group.capacity === 1).name, 'Individual IELTS')
  assert.ok(db.groups.every((group) => group.companyId === company.id))
  assert.ok(db.students.every((student) => student.companyId === company.id))
  assert.ok(db.attendance.length > 3)
  assert.equal(db.leads.length, 3)
  assert.ok(db.payments.length >= 15)

  const weeklyRevenue = revenueTrendSeries(db.payments).weekly.map((entry) => entry.total)
  assert.equal(weeklyRevenue.length, 7)
  assert.ok(weeklyRevenue.some((total) => total > 0))
  assert.ok(new Set(weeklyRevenue).size > 1)

  const monthlyRevenue = new Map()
  for (const payment of db.payments) {
    const month = payment.paidAt.slice(0, 7)
    monthlyRevenue.set(month, (monthlyRevenue.get(month) || 0) + payment.amount)
  }
  assert.ok(monthlyRevenue.size >= 6)
  assert.ok(new Set(monthlyRevenue.values()).size > 1)
})

test('frozen subscriptions pause access and extend the paid-through date when resumed', () => {
  const today = new Date().toISOString().slice(0, 10)
  const subscription = { paidThrough: addDays(today, 10) }
  const originalPaidThrough = subscription.paidThrough
  const frozenAt = new Date().toISOString()

  assert.equal(freezeSubscription(subscription, frozenAt).error, undefined)
  const frozenState = subscriptionState({ subscription })
  assert.equal(frozenState.frozen, true)
  assert.equal(frozenState.frozenAt, frozenAt)
  assert.equal(frozenState.active, false)
  const summary = companySummary(
    { users: [], students: [], groups: [], branches: [] },
    { id: 'frozen-company', subscription }
  )
  assert.equal(summary.subscription.frozen, true)
  assert.equal(summary.subscription.active, false)
  assert.match(freezeSubscription(subscription, frozenAt).error, /allaqachon muzlatilgan/)

  const resumedAt = new Date(Date.parse(frozenAt) + 3 * 86400000).toISOString()
  const resumed = resumeSubscription(subscription, resumedAt)
  assert.equal(resumed.pausedDays, 3)
  assert.equal(subscription.paidThrough, addDays(originalPaidThrough, 3))
  assert.equal(subscription.frozenAt, null)
  assert.equal(subscriptionState({ subscription }).active, true)

  const expiredSubscription = { paidThrough: addDays(today, -1) }
  assert.match(freezeSubscription(expiredSubscription, frozenAt).error, /muddati amalda/)
  assert.equal(expiredSubscription.frozenAt, undefined)
})

test('frozen centers cannot log in while expired centers can still reach billing', () => {
  const today = new Date().toISOString().slice(0, 10)
  assert.equal(canCompanyUserLogin({
    subscription: {
      paidThrough: addDays(today, 10),
      frozenAt: new Date().toISOString()
    }
  }), false)
  assert.equal(canCompanyUserLogin({ subscription: { paidThrough: addDays(today, -1) } }), true)
})

test('billing plans calculate monthly and yearly subscription amounts from settings', () => {
  const plan = {
    id: 'standard',
    name: 'Standart',
    monthlyPrice: 899000,
    maxStudents: 200,
    maxTeachers: 10,
    maxBranches: 3,
    features: ['CRM', 'Davomat']
  }
  const db = {
    settings: {
      pricingYearlyDiscount: 15,
      pricingPlans: [plan]
    }
  }

  assert.equal(billingPlanAmount(db, plan, 'monthly'), 899000)
  assert.equal(billingPlanAmount(db, plan, 'yearly'), 9170000)
  assert.equal(billingPlanAmount(db, plan, 'anything'), 899000)

  const plans = billingPlansForCompany(db, { subscription: { planId: 'standard' } })
  assert.equal(plans.length, 1)
  assert.equal(plans[0].current, true)
  assert.equal(plans[0].monthlyPrice, 899000)
  assert.equal(plans[0].yearlyPrice, 9170000)
})

test('group capacity counts active students and allows excluding the student being moved', () => {
  const db = {
    groups: [
      { id: 'group-1', companyId: 'company-1', name: 'IELTS-1', capacity: 2 },
      { id: 'group-2', companyId: 'company-1', name: 'IELTS-2', capacity: 1 }
    ],
    students: [
      { id: 'student-1', companyId: 'company-1', status: 'faol', groupIds: ['group-1'] },
      { id: 'student-2', companyId: 'company-1', status: 'faol', groupId: 'group-1' },
      { id: 'student-3', companyId: 'company-1', status: 'muzlatilgan', groupIds: ['group-1'] },
      { id: 'student-4', companyId: 'company-2', status: 'faol', groupIds: ['group-1'] }
    ]
  }

  assert.equal(groupStudentCount(db, 'company-1', 'group-1'), 2)
  assert.equal(groupStudentCount(db, 'company-1', 'group-1', 'student-1'), 1)
  assert.match(groupCapacityProblem(db, 'company-1', 'group-1'), /to‘lgan \(2\/2\)/)
  assert.equal(groupCapacityProblem(db, 'company-1', 'group-1', 'student-1'), null)
  assert.equal(groupCapacityProblem(db, 'company-1', 'group-2'), null)
})

test('teacher group roster previews only three active students from the assigned company and group', () => {
  const students = [
    { id: 's1', companyId: 'c1', status: 'faol', groupIds: ['g1'], fullName: 'Ali Bir' },
    { id: 's2', companyId: 'c1', status: 'faol', groupIds: ['g1'], fullName: 'Vali Ikki' },
    { id: 's3', companyId: 'c1', status: 'faol', groupIds: ['g1'], fullName: 'Sami Uch' },
    { id: 's4', companyId: 'c1', status: 'faol', groupId: 'g1', fullName: 'Lola To‘rt' },
    { id: 'inactive', companyId: 'c1', status: 'muzlatilgan', groupIds: ['g1'], fullName: 'Frozen Student' },
    { id: 'deleted', companyId: 'c1', status: 'faol', groupIds: ['g1'], deletedAt: '2026-01-01', fullName: 'Deleted Student' },
    { id: 'other-group', companyId: 'c1', status: 'faol', groupIds: ['g2'], fullName: 'Other Group' },
    { id: 'other-company', companyId: 'c2', status: 'faol', groupIds: ['g1'], fullName: 'Other Company' }
  ]

  assert.deepEqual(teacherGroupRosterSummary(students, 'c1', 'g1'), {
    studentCount: 4,
    topStudents: [
      { id: 's1', fullName: 'Ali Bir' },
      { id: 's2', fullName: 'Vali Ikki' },
      { id: 's3', fullName: 'Sami Uch' }
    ]
  })
})

test('teacher group class status highlights the 15-minute window and active class only', () => {
  const group = { days: ['Sh'], time: '09:00 - 11:00' }
  const at = (hour, minute) => new Date(2027, 0, 2, hour, minute)

  assert.equal(teacherGroupClassStatus(group, at(8, 44)), null)
  assert.equal(teacherGroupClassStatus(group, at(8, 45)), 'startingSoon')
  assert.equal(teacherGroupClassStatus(group, at(9, 0)), 'ongoing')
  assert.equal(teacherGroupClassStatus(group, at(10, 59)), 'ongoing')
  assert.equal(teacherGroupClassStatus(group, at(11, 0)), null)
  assert.equal(teacherGroupClassStatus(group, new Date(2027, 0, 3, 9, 0)), null)
})

test('student group selection cannot span multiple branches of the same center', () => {
  const db = {
    branches: [
      { id: 'b1', companyId: 'c1', name: 'Chilonzor' },
      { id: 'b2', companyId: 'c1', name: 'Yunusobod' }
    ],
    groups: [
      { id: 'g1', companyId: 'c1', branchId: 'b1' },
      { id: 'g2', companyId: 'c1', branchId: 'b1' },
      { id: 'g3', companyId: 'c1', branchId: 'b2' },
      { id: 'g4', companyId: 'c2', branchId: 'b2' }
    ]
  }

  assert.deepEqual(branchIdsForGroups(db, 'c1', ['g1', 'g2']), ['b1'])
  assert.equal(selectedStudentBranch(db, 'c1', ['g1', 'g2']), 'b1')
  assert.equal(selectedStudentBranch(db, 'c1', ['g1', 'g3']), '')
  assert.match(branchTransferProblem(db, 'c1', ['g1', 'g3']), /bitta filial/)
  assert.equal(branchTransferProblem(db, 'c1', ['g1', 'g2']), '')
  assert.equal(branchName(db, 'c1', 'b2'), 'Yunusobod')
})

test('student movements keep an audit trail scoped to the company and student', () => {
  const db = { studentMovements: [] }
  const created = addStudentMovement(db, {
    companyId: 'c1',
    studentId: 's1',
    type: 'groups',
    fromGroups: ['A1'],
    toGroups: ['A2'],
    createdBy: 'u1'
  })
  addStudentMovement(db, { companyId: 'c2', studentId: 's1', type: 'status', fromStatus: 'faol', toStatus: 'muzlatilgan' })
  addStudentMovement(db, { companyId: 'c1', studentId: 's2', type: 'created', toStatus: 'faol' })

  assert.equal(created.type, 'groups')
  assert.deepEqual(created.fromGroups, ['A1'])
  assert.deepEqual(created.toGroups, ['A2'])
  const movements = studentMovementsFor(db, 'c1', 's1')
  assert.equal(movements.length, 1)
  assert.equal(movements[0].id, created.id)
})

test('waitlist rejects duplicates and counts only pending entries per group', () => {
  const entries = [
    { id: 'w1', companyId: 'c1', phone: '998901112233', groupId: 'g1', status: 'kutmoqda' },
    { id: 'w2', companyId: 'c1', phone: '998901112233', groupId: 'g1', status: 'bekor' },
    { id: 'w3', companyId: 'c1', phone: '998901112233', groupId: 'g2', status: 'aloqada' },
    { id: 'w4', companyId: 'c2', phone: '998901112233', groupId: 'g1', status: 'kutmoqda' }
  ]

  assert.equal(waitlistDuplicate(entries, { companyId: 'c1', phone: '998901112233', groupId: 'g1' })?.id, 'w1')
  assert.equal(waitlistDuplicate(entries, { companyId: 'c1', phone: '998901112233', groupId: 'g1', excludeId: 'w1' }), null)
  assert.equal(waitlistDuplicate(entries, { companyId: 'c1', phone: '998901112233', groupId: 'g1', excludeId: 'w1' })?.id, undefined)
  const counts = waitlistCounts(entries, 'c1')
  assert.equal(counts.get('g1'), 1)
  assert.equal(counts.get('g2'), 1)
  assert.equal(waitlistStatus('noto‘g‘ri'), 'kutmoqda')
})

test('company feature map protects matching routes and respects plan modules', () => {
  assert.equal(companyFeatureForRequest('/reports/export', 'GET'), 'reports')
  assert.equal(companyFeatureForRequest('/teacher/groups/group-1/grades', 'POST'), 'grades')
  assert.equal(companyFeatureForRequest('/teacher/groups/group-1/homework', 'POST'), 'homework')
  assert.equal(companyFeatureForRequest('/teacher/plan-categories', 'POST'), 'lessonPlans')
  assert.equal(companyFeatureForRequest('/attendance', 'GET', { source: 'face' }), 'faceAttendance')
  assert.equal(companyFeatureForRequest('/teacher/students/student-1', 'GET'), 'students')
  assert.equal(companyFeatureForRequest('/telegram-account/send-code', 'POST'), 'telegramGroups')
  assert.equal(companyFeatureForRequest('/groups/group-1/telegram-sync', 'POST'), 'telegramGroups')
  assert.equal(companyFeatureForRequest('/groups/group-1/telegram-group', 'DELETE'), 'telegramGroups')
  assert.equal(companyFeatureForRequest('/teacher/groups/group-1/telegram-link', 'PATCH'), 'telegramGroups')
  assert.equal(companyFeatureForRequest('/groups/group-1', 'PATCH'), 'students')
  assert.equal(moduleEnabled({ modules: { grades: false } }, 'grades'), false)
  assert.equal(planModules({ modules: { grades: true }, educoin: false }).educoin, false)
})

test('Telegram group automation is an Owner-managed plan module with legacy preservation', () => {
  assert.equal(moduleEnabled({ modules: { students: true } }, 'telegramGroups'), true)
  assert.equal(planModules({ modules: { telegramGroups: true } }).telegramGroups, true)
  assert.equal(planModules({ modules: { telegramGroups: false } }).telegramGroups, false)
  const subscription = { modules: { telegramGroups: false } }
  applyPlanModules(subscription, { modules: { telegramGroups: true } })
  assert.equal(moduleEnabled(subscription, 'telegramGroups'), true)
  applyPlanModules(subscription, { modules: { telegramGroups: false } })
  assert.equal(moduleEnabled(subscription, 'telegramGroups'), false)
})

test('absent or excused students cannot receive grades while attended students remain gradeable', () => {
  assert.equal(canAssignGradeForAttendance('absent'), false)
  assert.equal(canAssignGradeForAttendance('excused'), false)
  assert.equal(canAssignGradeForAttendance('present'), true)
  assert.equal(canAssignGradeForAttendance('late'), true)
})

test('app downloads remain controlled by the subscription module', () => {
  assert.equal(moduleEnabled({ modules: { appDownloads: true } }, 'appDownloads'), true)
  assert.equal(moduleEnabled({ modules: { appDownloads: false } }, 'appDownloads'), false)
})

test('Ubuntu downloads are independent from existing app downloads and propagate with the plan', () => {
  const enabledPlan = { modules: { appDownloads: false, ubuntuDownloads: true } }
  const subscription = { modules: { appDownloads: true, ubuntuDownloads: false } }

  applyPlanModules(subscription, enabledPlan)
  assert.equal(moduleEnabled(subscription, 'ubuntuDownloads'), true)
  assert.equal(moduleEnabled(subscription, 'appDownloads'), false)

  applyPlanModules(subscription, { modules: { appDownloads: true, ubuntuDownloads: false } })
  assert.equal(moduleEnabled(subscription, 'ubuntuDownloads'), false)
  assert.equal(moduleEnabled(subscription, 'appDownloads'), true)
  assert.equal(subscriptionModules({ modules: { appDownloads: true } }).ubuntuDownloads, false)
  assert.equal(planModules({ modules: { ubuntuDownloads: true } }).ubuntuDownloads, true)
})

test('learning center map publication follows an Owner-managed plan module and is off for legacy subscriptions', () => {
  const subscription = { modules: { students: true } }
  assert.equal(moduleEnabled(subscription, 'learningCenterMap'), false)

  applyPlanModules(subscription, { modules: { learningCenterMap: true } })
  assert.equal(moduleEnabled(subscription, 'learningCenterMap'), true)

  applyPlanModules(subscription, { modules: { learningCenterMap: false } })
  assert.equal(moduleEnabled(subscription, 'learningCenterMap'), false)
  assert.equal(planModules({ modules: { learningCenterMap: true } }).learningCenterMap, true)
})

test('group schedule conflicts block overlapping teacher or room reservations', () => {
  const existing = [{
    id: 'group-1',
    name: 'IELTS A1',
    teacherId: 'teacher-1',
    room: '201-xona',
    days: ['Du', 'Ch'],
    time: '14:00 - 15:30',
    startDate: '2026-01-01',
    endDate: '',
    status: 'faol'
  }]
  const candidate = {
    teacherId: 'teacher-1',
    room: '202-xona',
    days: ['Du'],
    time: '15:00–16:00',
    startDate: '2026-02-01',
    endDate: ''
  }

  assert.equal(findGroupScheduleConflict(existing, candidate)?.id, 'group-1')
  assert.equal(findGroupScheduleConflict(existing, { ...candidate, teacherId: 'teacher-2', room: '201-XONA' })?.id, 'group-1')
  assert.equal(findGroupScheduleConflict(existing, { ...candidate, teacherId: 'teacher-2', room: '202-xona', time: '14:30 - 15:00' }), null)
  assert.equal(findGroupScheduleConflict(existing, { ...candidate, teacherId: 'teacher-2', days: ['Se'] }), null)
  assert.equal(findGroupScheduleConflict(existing, { ...candidate, teacherId: 'teacher-2', time: '15:30 - 16:00' }), null)
  assert.equal(findGroupScheduleConflict(existing, candidate, 'group-1'), null)

  const spaced = {
    id: 'group-2',
    name: 'IT',
    teacherId: 'teacher-3',
    room: '1',
    days: ['Du', 'Ch', 'Ju'],
    time: '19:00 20:30',
    startDate: '2026-01-01',
    endDate: '',
    status: 'faol'
  }
  const spacedCandidate = {
    teacherId: 'teacher-4',
    room: '1',
    days: ['Du', 'Ch', 'Ju'],
    time: '18:00 19:30',
    startDate: '2026-02-01',
    endDate: ''
  }
  assert.equal(findGroupScheduleConflict([spaced], spacedCandidate)?.id, 'group-2')
  assert.equal(findGroupScheduleConflict([spaced], { ...spacedCandidate, time: '20:30-21:00' }), null)
  assert.equal(findGroupScheduleConflict([{ ...spaced, time: '18:00 19:00' }], spacedCandidate)?.id, 'group-2')
  assert.equal(isValidGroupScheduleTime('18:00 19:00'), true)
  assert.equal(isValidGroupScheduleTime('18:00 - 19:00'), true)
  assert.equal(isValidGroupScheduleTime('18:00'), false)
  assert.equal(isValidGroupScheduleTime('kechqurun'), false)
  assert.equal(isValidGroupScheduleTime(''), true)
})

test('attendance risk alerts flag active students with repeated recent absences', () => {
  const students = [
    { id: 'student-1', fullName: 'Ali', status: 'faol' },
    { id: 'student-2', fullName: 'Vali', status: 'faol' },
    { id: 'student-3', fullName: 'Dilnoza', status: 'muzlatilgan' }
  ]
  const attendance = [
    { date: '2026-12-01', records: [{ studentId: 'student-1', status: 'absent' }, { studentId: 'student-3', status: 'absent' }] },
    { date: '2026-11-25', records: [{ studentId: 'student-1', status: 'absent' }] },
    { date: '2026-11-20', records: [{ studentId: 'student-1', status: 'absent' }] },
    { date: '2026-11-18', records: [{ studentId: 'student-2', status: 'absent' }] },
    { date: '2026-12-02', records: [{ studentId: 'student-1', status: 'present' }] }
  ]

  assert.deepEqual(attendanceRiskAlerts(students, attendance, '2026-12-02'), [
    { id: 'student-1', fullName: 'Ali', absenceCount: 3 }
  ])
})

test('retention alerts combine recent attendance, missed homework and outstanding balance', () => {
  const students = [
    { id: 'student-1', fullName: 'Ali', status: 'faol' },
    { id: 'student-2', fullName: 'Vali', status: 'faol', balance: 500000 },
    { id: 'student-3', fullName: 'Dilnoza', status: 'faol', balance: 100000 },
    { id: 'student-4', fullName: 'Zarina', status: 'muzlatilgan', balance: 500000 }
  ]
  const attendance = [
    { date: '2026-12-01', records: [{ studentId: 'student-1', status: 'absent' }] },
    { date: '2026-11-25', records: [{ studentId: 'student-1', status: 'absent' }] },
    { date: '2026-11-20', records: [{ studentId: 'student-1', status: 'absent' }] }
  ]
  const homework = [
    { date: '2026-11-20', studentId: 'student-2', status: 'topshirilmadi' },
    { date: '2026-11-27', studentId: 'student-2', status: 'topshirilmadi' },
    { date: '2026-10-20', studentId: 'student-2', status: 'topshirilmadi' }
  ]

  assert.deepEqual(retentionRiskAlerts(students, attendance, homework, '2026-12-02'), [
    {
      id: 'student-2',
      fullName: 'Vali',
      absenceCount: 0,
      missedHomeworkCount: 2,
      hasDebt: true,
      score: 3,
      risk: 'high',
      reasons: ['homework', 'debt']
    },
    {
      id: 'student-1',
      fullName: 'Ali',
      absenceCount: 3,
      missedHomeworkCount: 0,
      hasDebt: false,
      score: 2,
      risk: 'medium',
      reasons: ['davomat']
    }
  ])
})

test('student history returns all selected-month records without leaking other students or companies', () => {
  const db = {
    attendance: [
      { companyId: 'company-1', groupId: 'old-group', date: '2026-11-30', records: [{ studentId: 'student-1', status: 'present' }, { studentId: 'student-2', status: 'absent' }] },
      { companyId: 'company-1', groupId: 'group-1', date: '2026-10-30', records: [{ studentId: 'student-1', status: 'absent' }] },
      { companyId: 'company-2', groupId: 'group-2', date: '2026-11-29', records: [{ studentId: 'student-1', status: 'absent' }] }
    ],
    grades: [
      { companyId: 'company-1', studentId: 'student-1', date: '2026-11-20', grade: 9 },
      { companyId: 'company-1', studentId: 'student-1', date: '2026-10-20', grade: 6 },
      { companyId: 'company-1', studentId: 'student-2', date: '2026-11-10', grade: 7 }
    ],
    homeworkChecks: [
      { id: 'hw-1', companyId: 'company-1', studentId: 'student-1', groupId: 'old-group', date: '2026-11-15', title: 'Essay', status: 'topshirildi' },
      { id: 'hw-2', companyId: 'company-1', studentId: 'student-1', groupId: 'old-group', date: '2026-10-15', title: 'Other month', status: 'topshirilmadi' }
    ]
  }

  assert.deepEqual(studentHistoryForMonth(db, 'company-1', 'student-1', '2026-11'), {
    attendance: [{ date: '2026-11-30', groupId: 'old-group', status: 'present' }],
    grades: [{ companyId: 'company-1', studentId: 'student-1', date: '2026-11-20', grade: 9 }],
    homework: [{ id: 'hw-1', groupId: 'old-group', date: '2026-11-15', title: 'Essay', status: 'topshirildi', note: '', imageFile: '' }]
  })
})

test('support Telegram setting only accepts secure Telegram profile links', () => {
  assert.equal(isValidSupportTelegramLink('https://t.me/my_support'), true)
  assert.equal(isValidSupportTelegramLink('https://telegram.me/my_support'), true)
  assert.equal(isValidSupportTelegramLink('http://t.me/my_support'), false)
  assert.equal(isValidSupportTelegramLink('https://t.me.evil.example/my_support'), false)
  assert.equal(isValidSupportTelegramLink('https://attacker@t.me/my_support'), false)
  assert.equal(isValidSupportTelegramLink('https://t.me:8443/my_support'), false)
  assert.equal(isValidSupportTelegramLink('https://t.me/'), false)
})

test('learning center map profile validates coordinates and assigned teachers', () => {
  const teachers = [{ id: 'teacher-1', companyId: 'company-1' }]
  const course = { id: 'course-12345678', type: 'it', teacherId: 'teacher-1', qualification: 'Senior' }
  const valid = normalizeCenterProfile({
    address: 'Toshkent, Chilonzor',
    latitude: '41.28',
    longitude: '69.20',
    published: true,
    courses: [course]
  }, teachers)
  assert.equal(valid.error, undefined)
  assert.equal(valid.profile.latitude, 41.28)
  assert.equal(valid.profile.courses[0].qualification, 'Senior')

  assert.match(normalizeCenterProfile({
    address: 'Toshkent',
    latitude: 200,
    longitude: 69,
    published: true,
    courses: [course]
  }, teachers).error, /kenglik/)
  assert.match(normalizeCenterProfile({
    address: 'Toshkent',
    latitude: false,
    longitude: 69,
    published: true,
    courses: [course]
  }, teachers).error, /kenglik/)
  assert.match(normalizeCenterProfile({
    address: 'Toshkent',
    latitude: 41,
    longitude: 69,
    published: true,
    courses: [{ ...course, teacherId: 'outside-company-teacher' }]
  }, teachers).error, /o‘qituvchi/)
})

test('learning center map accepts manually entered course and qualification names', () => {
  const result = normalizeCenterProfile({
    address: 'Toshkent',
    latitude: 41,
    longitude: 69,
    published: true,
    courses: [{
      id: 'course-12345678',
      type: 'Koreys tili',
      teacherId: 'teacher-1',
      qualification: 'TOPIK 4'
    }]
  }, [{ id: 'teacher-1', companyId: 'company-1' }])

  assert.equal(result.error, undefined)
  assert.equal(result.profile.courses[0].type, 'Koreys tili')
  assert.equal(result.profile.courses[0].qualification, 'TOPIK 4')
  assert.match(normalizeCenterProfile({
    address: 'Toshkent',
    courses: [{ id: 'course-12345678', type: ' ', teacherId: 'teacher-1', qualification: '' }]
  }, [{ id: 'teacher-1' }]).error, /Yo‘nalish nomi/)
})

test('learning center photos accept only generated image filenames', () => {
  assert.equal(isLearningCenterPhotoFilename('123e4567-e89b-42d3-a456-426614174000.jpg'), true)
  assert.equal(isLearningCenterPhotoFilename('123e4567-e89b-42d3-a456-426614174000.webp'), true)
  assert.equal(isLearningCenterPhotoFilename('../../profile.jpg'), false)
  assert.equal(isLearningCenterPhotoFilename('123e4567-e89b-42d3-a456-426614174000.svg'), false)
})

test('learning center enrollment requests require valid days, phone and increasing time range', () => {
  const center = {
    company: { id: 'company-1', name: 'Edu Center' },
    profile: {
      courses: [{
        id: 'course-12345678',
        type: 'ielts',
        teacherId: 'teacher-1',
        teacherName: 'Teacher',
        qualification: '7.5'
      }]
    }
  }
  const input = {
    fullName: 'Ali Valiyev',
    phone: '+998 90 123 45 67',
    courseId: 'course-12345678',
    trialDate: '2026-12-05',
    days: ['Du', 'Ch'],
    startTime: '16:00',
    endTime: '18:00'
  }
  const result = validateCenterInquiry(input, center, () => 'inquiry-1', '2026-12-03T10:00:00.000Z')
  assert.equal(result.error, undefined)
  assert.equal(result.inquiry.companyId, 'company-1')
  assert.equal(result.inquiry.trialDate, '2026-12-05')
  assert.deepEqual(result.inquiry.days, ['Du', 'Ch'])
  assert.notEqual(validateCenterInquiry({ ...input, trialDate: '' }, center, () => 'inquiry-missing-date').error, undefined)
  const scheduledCenter = {
    ...center,
    groups: [{ id: 'group-1', teacherId: 'teacher-1', name: 'IELTS evening', days: ['Du', 'Ch'], time: '16:00-17:00', status: 'faol' }]
  }
  assert.equal(validateCenterInquiry({ ...input, groupId: 'group-1', trialDate: '2026-12-07' }, scheduledCenter, () => 'inquiry-monday', '2026-12-03T10:00:00.000Z').error, undefined)
  assert.notEqual(validateCenterInquiry({ ...input, groupId: 'group-1', trialDate: '2026-12-06' }, scheduledCenter, () => 'inquiry-sunday', '2026-12-03T10:00:00.000Z').error, undefined)
  const sameDayCenter = {
    ...center,
    groups: [{ id: 'group-1', teacherId: 'teacher-1', name: 'IELTS evening', days: ['Pa'], time: '09:00-10:00', status: 'faol' }]
  }
  assert.match(
    validateCenterInquiry({ ...input, groupId: 'group-1', trialDate: '2026-12-03' }, sameDayCenter, () => 'inquiry-past-time', '2026-12-03T10:00:00.000Z').error,
    /vaqti o‘tib ketgan/
  )
  assert.equal(validateCenterInquiry({ ...input, trialDate: '2026-12-02' }, center, () => 'inquiry-2', '2026-12-03T10:00:00.000Z').error !== undefined, true)
  assert.equal(validateCenterInquiry({ ...input, startTime: '19:00' }, center, () => 'inquiry-2').error !== undefined, true)
  assert.equal(validateCenterInquiry({ ...input, days: [] }, center, () => 'inquiry-3').error !== undefined, true)
  assert.equal(validateCenterInquiry({ ...input, phone: 'bad' }, center, () => 'inquiry-4').error !== undefined, true)
})

function signedInitData(authDate, user) {
  const params = new URLSearchParams({
    auth_date: String(authDate),
    query_id: 'test-query',
    user: JSON.stringify(user)
  })
  const checkString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')
  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest()
  params.set('hash', crypto.createHmac('sha256', secret).update(checkString).digest('hex'))
  return params.toString()
}

test('Telegram contact matching treats Uzbekistan phone numbers with or without +998 as equal', () => {
  assert.equal(phoneDigits('+998 77 786 20 09'), phoneDigits('77 786 20 09'))
  assert.notEqual(phoneDigits('+998 77 786 20 09'), phoneDigits('77 786 20 10'))
})

test('password recovery matches normalized logins and masks normalized email addresses', () => {
  const owner = { login: 'Admin', id: 'owner-1', email: 'Admin@Example.com' }
  const db = { owner, users: [{ login: 'manager', id: 'user-1' }] }

  assert.equal(findPasswordResetAccount(db, 'ADMIN'), owner)
  assert.equal(findPasswordResetAccount(db, 'missing'), null)
  assert.equal(normalizeEmail(' Admin@Example.com '), 'admin@example.com')
  assert.equal(isValidEmail('admin@example.com'), true)
  assert.equal(isValidEmail('not-an-email'), false)
  assert.equal(maskResetEmail('admin@example.com'), 'a***@example.com')
})

test('password recovery code hashes are bound to their challenge and secret', () => {
  const secret = 'test-password-reset-secret-123456'
  const challenge = { id: 'challenge-1' }
  challenge.codeHash = passwordResetCodeHash(challenge.id, '123456', secret)

  assert.equal(passwordResetCodeMatches(challenge, '123456', secret), true)
  assert.equal(passwordResetCodeMatches(challenge, '123457', secret), false)
  assert.equal(passwordResetCodeMatches(challenge, '123456', 'another-secret-123456789'), false)
  assert.equal(passwordResetCodeMatches(challenge, '12', secret), false)
})

test('email delivery uses configured SMTP credentials and sender details', async () => {
  const originalCreateTransport = nodemailer.createTransport
  const previousEnv = Object.fromEntries(['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM', 'SMTP_FROM_NAME']
    .map((key) => [key, process.env[key]]))
  const deliveries = []
  process.env.SMTP_HOST = 'smtp.example.test'
  process.env.SMTP_PORT = '465'
  process.env.SMTP_USER = 'account@example.test'
  process.env.SMTP_PASS = 'test-app-password'
  process.env.SMTP_FROM = 'verified@example.test'
  process.env.SMTP_FROM_NAME = 'EduNur'
  nodemailer.createTransport = (config) => ({
    sendMail: async (message) => deliveries.push({ config, message })
  })

  try {
    await sendEmail('user@example.test', 'Recovery code', 'Your code is 123456.')
    assert.equal(deliveries.length, 1)
    assert.equal(deliveries[0].config.host, 'smtp.example.test')
    assert.equal(deliveries[0].config.secure, true)
    assert.deepEqual(deliveries[0].config.auth, { user: 'account@example.test', pass: 'test-app-password' })
    assert.deepEqual(deliveries[0].message.from, { name: 'EduNur', address: 'verified@example.test' })
    assert.equal(deliveries[0].message.to, 'user@example.test')
    assert.equal(deliveries[0].message.text, 'Your code is 123456.')
    process.env.SMTP_FROM = 'Storage <verified@example.test>'
    await sendEmail('user@example.test', 'Recovery code', 'Your code is 123456.')
    assert.equal(deliveries[1].message.from, 'Storage <verified@example.test>')
  } finally {
    nodemailer.createTransport = originalCreateTransport
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})

test('free signup cannot create a center before email verification', async () => {
  const app = express()
  app.use(express.json())
  app.use('/auth', authRoutes)
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/auth/register-free`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyName: 'Test Center',
        fullName: 'Test Owner',
        login: 'test-owner',
        password: 'Password123',
        phone: '+998 90 123 45 67',
        email: 'owner@example.test',
        legalConsentAccepted: true
      })
    })
    assert.equal(response.status, 400)
    assert.match((await response.json()).error, /email manzilingizni tasdiqlang/i)
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
})

test('free signup requires explicit acceptance of the public offer and privacy policy', async () => {
  const app = express()
  app.use(express.json())
  app.use('/auth', authRoutes)
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/auth/register-free`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyName: 'Test Center',
        fullName: 'Test Owner',
        login: 'test-owner',
        password: 'Password123',
        phone: '+998 90 123 45 67',
        email: 'owner@example.test',
        emailChallengeId: '0123456789abcdefghjkmnpqrsuvwxyz'
      })
    })
    assert.equal(response.status, 400)
    assert.match((await response.json()).error, /rozilik bering/i)
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
})

test('parent payment SMS reminders require a parent phone and deduplicate by month', () => {
  const db = { parentSmsNotifications: [] }
  const student = { id: 'student-1', companyId: 'company-1', parentPhone: '+998 90 123 45 67' }
  const reminder = {
    text: 'To‘lov muddati o‘tdi.',
    dedupeKey: 'parent-payment-sms:company-1:student-1:2026-12'
  }

  assert.equal(queueParentSmsNotification(db, student, reminder).status, 'queued')
  assert.equal(queueParentSmsNotification(db, student, reminder), null)
  assert.equal(queueParentSmsNotification(db, { ...student, parentPhone: '' }, reminder), null)
  assert.equal(db.parentSmsNotifications.length, 1)
})

function chatTestDb() {
  return {
    users: [
      { id: 't1', role: 'xodim', companyId: 'c1', fullName: 'Ustoz Bir', profilePhoto: '11111111-1111-1111-1111-111111111111.jpg' },
      { id: 't2', role: 'xodim', companyId: 'c1', fullName: 'Ustoz Ikki', profilePhoto: '22222222-2222-2222-2222-222222222222.png' },
      { id: 't3', role: 'xodim', companyId: 'c1', fullName: 'Ustoz Uch' },
      { id: 't4', role: 'xodim', companyId: 'c1', fullName: 'O‘chirilgan ustoz', deletedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'other-teacher', role: 'xodim', companyId: 'c2', fullName: 'Boshqa ustoz' }
    ],
    students: [
      { id: 's1', companyId: 'c1', fullName: 'Oquvchi Bir', groupIds: ['g1', 'g2', 'g4'], status: 'faol', profilePhoto: 'aaaa.jpg' },
      { id: 's2', companyId: 'c1', fullName: 'Oquvchi Ikki', groupIds: ['g1'], status: 'faol' },
      { id: 's3', companyId: 'c1', fullName: 'Oquvchi Uch', groupIds: ['g2'], status: 'faol' },
      { id: 's4', companyId: 'c1', fullName: 'Oquvchi Tort', groupIds: ['g3'], status: 'faol' },
      { id: 's5', companyId: 'c1', fullName: 'Oquvchi Besh', groupIds: ['g4'], status: 'faol' },
      { id: 's6', companyId: 'c1', fullName: 'Muzlatilgan', groupIds: ['g1'], status: 'muzlatilgan' },
      { id: 's7', companyId: 'c1', fullName: 'O‘chirilgan', groupIds: ['g1'], status: 'faol', deletedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'other-student', companyId: 'c2', fullName: 'Boshqa oquvchi', groupIds: ['other-group'], status: 'faol' }
    ],
    groups: [
      { id: 'g1', companyId: 'c1', name: 'Matematika A', teacherId: 't1' },
      { id: 'g2', companyId: 'c1', name: 'Matematika B', teacherId: 't2' },
      { id: 'g3', companyId: 'c1', name: 'Fizika', teacherId: 't3' },
      { id: 'g4', companyId: 'c1', name: 'O‘chirilgan guruh', teacherId: 't4', deletedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'other-group', companyId: 'c2', name: 'Boshqa guruh', teacherId: 'other-teacher' }
    ],
    chatMessages: []
  }
}

test('student chat contacts include only their own teachers and same-group classmates', () => {
  const db = chatTestDb()
  const contacts = chatContacts(db, { companyId: 'c1', role: 'student', id: 's1' })
  assert.deepEqual(contacts.map((entry) => entry.id).sort(), ['s2', 's3', 't1', 't2'])
  const teacher = contacts.find((entry) => entry.id === 't1')
  assert.equal(teacher.role, 'teacher')
  assert.equal(teacher.relation, 'teacher')
  assert.equal(teacher.fullName, 'Ustoz Bir')
  assert.equal(teacher.profilePhoto, '11111111-1111-1111-1111-111111111111.jpg')
  assert.deepEqual(teacher.groupNames, ['Matematika A'])
  const classmate = contacts.find((entry) => entry.id === 's2')
  assert.equal(classmate.relation, 'classmate')
  assert.deepEqual(classmate.groupNames, ['Matematika A'])
  assert.equal(classmate.unreadCount, 0)
  assert.equal(classmate.lastMessage, null)
})

test('teacher chat contacts include only active students from their own groups', () => {
  const db = chatTestDb()
  const contacts = chatContacts(db, { companyId: 'c1', role: 'teacher', id: 't1' })
  assert.deepEqual(contacts.map((entry) => entry.id).sort(), ['s1', 's2'])
  assert.ok(contacts.every((entry) => entry.role === 'student' && entry.relation === 'student'))
  assert.deepEqual(chatContacts(db, { companyId: 'c1', role: 'teacher', id: 't3' }).map((entry) => entry.id), ['s4'])
  assert.deepEqual(chatContacts(db, { companyId: 'c1', role: 'teacher', id: 't4' }), [])
})

test('chat permissions enforce own-teacher and shared-group boundaries', () => {
  const db = chatTestDb()
  const allowed = (fromRole, fromId, toRole, toId) => canChat(db, {
    companyId: 'c1',
    fromRole,
    fromId,
    toRole,
    toId
  })
  assert.equal(allowed('student', 's1', 'teacher', 't1'), true)
  assert.equal(allowed('student', 's1', 'teacher', 't2'), true)
  assert.equal(allowed('student', 's1', 'teacher', 't3'), false)
  assert.equal(allowed('student', 's1', 'teacher', 't4'), false)
  assert.equal(allowed('student', 's1', 'teacher', 'other-teacher'), false)
  assert.equal(allowed('student', 's1', 'student', 's2'), true)
  assert.equal(allowed('student', 's1', 'student', 's3'), true)
  assert.equal(allowed('student', 's1', 'student', 's4'), false)
  assert.equal(allowed('student', 's1', 'student', 's5'), false)
  assert.equal(allowed('student', 's1', 'student', 's6'), false)
  assert.equal(allowed('student', 's1', 'student', 's7'), false)
  assert.equal(allowed('student', 's1', 'student', 's1'), false)
  assert.equal(allowed('student', 's1', 'student', 'other-student'), false)
  assert.equal(allowed('teacher', 't1', 'student', 's1'), true)
  assert.equal(allowed('teacher', 't1', 'student', 's2'), true)
  assert.equal(allowed('teacher', 't1', 'student', 's3'), false)
  assert.equal(allowed('teacher', 't1', 'student', 's4'), false)
  assert.equal(allowed('teacher', 't1', 'student', 's6'), false)
  assert.equal(allowed('teacher', 't1', 'teacher', 't2'), false)
  assert.equal(allowed('teacher', 't4', 'student', 's1'), false)
})

test('chat messages validate text, enforce permissions, and track unread state', () => {
  const db = chatTestDb()
  assert.throws(
    () => sendChatMessage(db, { companyId: 'c1', role: 'student', id: 's1', toRole: 'student', toId: 's2', text: '   \n  ' }),
    /Xabar matnini kiriting/
  )
  assert.throws(
    () => sendChatMessage(db, { companyId: 'c1', role: 'student', id: 's1', toRole: 'student', toId: 's2', text: 'a'.repeat(2001) }),
    /2000 belgidan oshmasligi kerak/
  )
  assert.throws(
    () => sendChatMessage(db, { companyId: 'c1', role: 'student', id: 's1', toRole: 'student', toId: 's4', text: 'Salom' }),
    /xabar yuborish mumkin emas/
  )
  assert.equal(db.chatMessages.length, 0)

  const first = sendChatMessage(db, {
    companyId: 'c1',
    role: 'student',
    id: 's2',
    toRole: 'student',
    toId: 's1',
    text: '  Salom\r\n\tqalaysan?  '
  })
  assert.equal(first.chatMessage.text, 'Salom\n\tqalaysan?')
  assert.equal(first.chatMessage.fromMe, true)
  assert.equal(first.chatMessage.sender.fullName, 'Oquvchi Ikki')
  assert.equal(first.chatMessage.readAt, null)

  sendChatMessage(db, { companyId: 'c1', role: 'teacher', id: 't1', toRole: 'student', toId: 's1', text: 'Darsga tayyorlaning.' })
  sendChatMessage(db, { companyId: 'c1', role: 'student', id: 's1', toRole: 'student', toId: 's2', text: 'Yaxshi, rahmat.' })

  const contacts = chatContacts(db, { companyId: 'c1', role: 'student', id: 's1' })
  assert.equal(contacts.find((entry) => entry.id === 't1').unreadCount, 1)
  assert.equal(contacts.find((entry) => entry.id === 's2').unreadCount, 1)
  assert.equal(contacts.find((entry) => entry.id === 's2').lastMessage.fromMe, true)
  assert.equal(hasUnreadChatMessages(db, { companyId: 'c1', role: 'student', id: 's1', peerRole: 'student', peerId: 's2' }), true)

  const thread = chatThread(db, { companyId: 'c1', role: 'student', id: 's1', peerRole: 'student', peerId: 's2' })
  assert.equal(thread.peer.fullName, 'Oquvchi Ikki')
  assert.equal(thread.peer.relation, 'classmate')
  assert.deepEqual(thread.peer.groupNames, ['Matematika A'])
  assert.deepEqual(thread.messages.map((entry) => entry.fromMe), [false, true])
  assert.equal(thread.messages[0].sender.fullName, 'Oquvchi Ikki')
  assert.equal(thread.messages[1].sender.fullName, 'Oquvchi Bir')

  markChatRead(db, { companyId: 'c1', role: 'student', id: 's1', peerRole: 'student', peerId: 's2' })
  assert.equal(hasUnreadChatMessages(db, { companyId: 'c1', role: 'student', id: 's1', peerRole: 'student', peerId: 's2' }), false)
  assert.equal(hasUnreadChatMessages(db, { companyId: 'c1', role: 'student', id: 's1', peerRole: 'teacher', peerId: 't1' }), true)
  const teacherThread = chatThread(db, { companyId: 'c1', role: 'teacher', id: 't1', peerRole: 'student', peerId: 's1' })
  assert.equal(teacherThread.peer.relation, 'student')
  assert.equal(teacherThread.messages[0].sender.fullName, 'Ustoz Bir')
  assert.equal(teacherThread.messages[0].sender.profilePhoto, '11111111-1111-1111-1111-111111111111.jpg')
  assert.equal(teacherThread.messages[0].fromMe, true)
  assert.equal(chatThread(db, { companyId: 'c1', role: 'student', id: 's1', peerRole: 'student', peerId: 's4' }), null)

  sendChatMessage(db, { companyId: 'c1', role: 'student', id: 's1', toRole: 'teacher', toId: 't1', text: 'Assalomu alaykum, ustoz.' })
  const teacherContacts = chatContacts(db, { companyId: 'c1', role: 'teacher', id: 't1' })
  assert.equal(teacherContacts.find((entry) => entry.id === 's1').unreadCount, 1)
})

test('Telegram menu button uses the HTTPS Mini App URL', () => {
  assert.deepEqual(createMiniAppMenuButton(process.env.TELEGRAM_MINI_APP_URL), {
    type: 'web_app',
    text: 'O‘quvchi paneli',
    web_app: { url: 'https://edunur.duckdns.org/uz/oquvchi' }
  })
  assert.equal(createMiniAppMenuButton('https://edunur.duckdns.org/uz/kirish').web_app.url, 'https://edunur.duckdns.org/uz/oquvchi')
  assert.equal(createMiniAppMenuButton('https://edunur.duckdns.org').web_app.url, 'https://edunur.duckdns.org/oquvchi')
  assert.throws(() => createMiniAppMenuButton('http://edunur.duckdns.org/oquvchi'), /HTTPS/)
  assert.equal(
    studentMiniAppUrl('student-1', 'test-1'),
    'https://edunur.duckdns.org/uz/oquvchi?student=student-1&test=test-1'
  )
})

test('Telegram Mini App route allows Telegram Web framing only', () => {
  const headers = new Map()
  const response = {
    setHeader: (name, value) => headers.set(name.toLowerCase(), value),
    removeHeader: (name) => headers.delete(name.toLowerCase())
  }
  let nextCalled = false

  setSecurityHeaders({ path: '/oquvchi/' }, response, () => { nextCalled = true })
  assert.equal(headers.has('x-frame-options'), false)
  assert.match(headers.get('content-security-policy'), /https:\/\/web\.telegram\.org/)
  assert.equal(nextCalled, true)

  for (const path of ['/uz/oquvchi', '/ru/oquvchi/', '/en/oquvchi']) {
    setSecurityHeaders({ path }, response, () => {})
    assert.equal(headers.has('x-frame-options'), false, `${path} should allow Telegram Web framing`)
    assert.match(headers.get('content-security-policy'), /frame-ancestors 'self' https:\/\/web\.telegram\.org/)
  }

  setSecurityHeaders({ path: '/uz/kirish' }, response, () => {})
  assert.match(headers.get('content-security-policy'), /frame-ancestors 'self' https:\/\/web\.telegram\.org/)

  setSecurityHeaders({ path: '/api/student/dashboard' }, response, () => {})
  assert.equal(headers.get('x-frame-options'), 'DENY')
})

test('Telegram Mini App initData accepts valid signatures and rejects tampering or stale data', () => {
  const authDate = Math.floor(Date.now() / 1000)
  const initData = signedInitData(authDate, { id: 98765, first_name: 'Student' })
  assert.equal(telegramInitDataValid(initData)?.user.id, 98765)
  assert.equal(telegramInitDataValid(initData.replace('Student', 'Attacker')), null)
  assert.equal(telegramInitDataValid(signedInitData(authDate - 86401, { id: 98765 })), null)
})

test('student schedule calendar export uses the next local class date and weekly recurrence', () => {
  const calendar = buildWeeklyScheduleIcs([{
    id: 'group-1',
    name: 'English A1, group',
    course: 'English',
    teacherName: 'Teacher',
    room: '201',
    days: ['Du', 'Pa'],
    time: '10:00-11:30'
  }], new Date('2026-12-17T10:00:00.000Z'))

  assert.match(calendar, /DTSTART;TZID=Asia\/Tashkent:20261221T100000/)
  assert.match(calendar, /DTEND;TZID=Asia\/Tashkent:20261221T113000/)
  assert.match(calendar, /RRULE:FREQ=WEEKLY;BYDAY=MO,TH/)
  assert.match(calendar, /SUMMARY:English A1\\, group/)
  assert.equal(buildWeeklyScheduleIcs([{ days: [], time: '' }]), '')
})

test('student AI answers homework and has no topic refusal', () => {
  assert.equal(studentHomeworkRefusal('Menga shu vazifani ishlab ber'), '')
  assert.equal(studentHomeworkRefusal('Uy vazifasini tayyorlab ber'), '')
  assert.equal(studentHomeworkRefusal('3*5*7 javobi necha?'), '')
  assert.match(buildSystemPrompt('student'), /mavzu cheklovisiz/i)
})

test('AI roles map to teacher and company modes with role-specific rules', () => {
  assert.equal(normalizeRole('teacher', 'xodim'), 'teacher')
  assert.equal(normalizeRole('company', 'boshliq'), 'company')
  assert.equal(normalizeRole('owner', 'owner'), 'owner')
  assert.equal(normalizeRole('visitor'), 'visitor')
  assert.match(buildSystemPrompt('student'), /har qanday mavzu/i)
  assert.match(buildSystemPrompt('teacher'), /formula/i)
  assert.match(buildSystemPrompt('visitor'), /sayt mehmoniga/i)
})

test('AI provider retries transient failures and returns a safe error after retry exhaustion', async () => {
  let attempts = 0
  const response = await requestGemini('https://example.invalid/generate', {}, async () => {
    attempts += 1
    return attempts === 1
      ? { ok: false, status: 503, headers: { get: () => null } }
      : { ok: true, status: 200 }
  })
  assert.equal(attempts, 2)
  assert.equal(response.status, 200)

  attempts = 0
  await assert.rejects(
    requestGemini('https://example.invalid/generate', {}, async () => {
      attempts += 1
      return { ok: false, status: 429, headers: { get: () => null } }
    }),
    (error) => error.status === 503 && error.safeForClient === true && error.code === 'AI_PROVIDER_RATE_LIMIT'
  )
  assert.equal(attempts, 3)
})

test('AI mutation proposals are role-scoped and require explicit confirmation', () => {
  const studentEdit = {
    method: 'PATCH',
    path: '/company/students/student-123',
    body: { status: 'muzlatilgan' },
    summary: 'O‘quvchi holatini o‘zgartirish'
  }
  assert.equal(validateAssistantAction('student', 'student', studentEdit), null)
  assert.equal(validateAssistantAction('visitor', '', studentEdit), null)
  assert.equal(validateAssistantAction('company', 'menejer', {
    method: 'PATCH',
    path: '/company/settings',
    body: { name: 'Yangi nom' }
  }), null)
  assert.equal(validateAssistantAction('company', 'boshliq', studentEdit)?.path, studentEdit.path)
  assert.equal(validateAssistantAction('teacher', 'xodim', {
    method: 'POST',
    path: '/company/teacher/groups/group-1/homework',
    body: { title: 'Bugungi vazifa' }
  })?.method, 'POST')
  assert.equal(validateAssistantAction('teacher', 'xodim', {
    method: 'POST',
    path: '/company/teacher/groups/group-1/reminder',
    body: { title: 'Dars eslatmasi', text: 'Ertaga dars soat 10:00 da boshlanadi.' }
  })?.method, 'POST')
  assert.equal(validateAssistantAction('teacher', 'xodim', studentEdit), null)
  assert.equal(validateAssistantAction('company', 'boshliq', {
    method: 'PUT',
    path: '/company/learning-center',
    body: { name: 'Yangi markaz nomi' }
  })?.method, 'PUT')
  assert.equal(validateAssistantAction('owner', 'owner', {
    method: 'DELETE',
    path: '/owner/companies/company-1',
    body: {}
  })?.method, 'DELETE')
  assert.equal(validateAssistantAction('owner', 'owner', {
    method: 'POST',
    path: 'https://attacker.example/owner/companies/company-1',
    body: {}
  }), null)

  const parsed = parseAssistantOutput(JSON.stringify({ reply: 'Tasdiqlaysizmi?', action: studentEdit }), 'company', 'boshliq')
  assert.equal(parsed.reply, 'Tasdiqlaysizmi?')
  assert.equal(parsed.action.path, studentEdit.path)
  const rejected = parseAssistantOutput(JSON.stringify({ reply: 'Bajarildi', action: studentEdit }), 'student', 'student')
  assert.equal(rejected.action, null)
  assert.match(rejected.reply, /ruxsat etilmagan/i)
  const multiple = parseAssistantOutput(JSON.stringify({
    reply: 'Ikkala amalni tasdiqlaysizmi?',
    actions: [studentEdit, {
      method: 'PATCH',
      path: '/company/groups/group-123',
      body: { status: 'yakunlangan' },
      summary: 'Guruh holatini yakunlash'
    }]
  }), 'company', 'boshliq')
  assert.equal(multiple.actions.length, 2)
})

test('AI context includes work signals and role-safe searchable records', () => {
  const db = {
    students: [
      { id: 's1', companyId: 'c1', fullName: 'Ali', phone: '+998901111111', status: 'faol', balance: 500000, deletedAt: '' },
      { id: 's2', companyId: 'c1', fullName: 'Vali', phone: '+998902222222', status: 'faol', balance: 0, deletedAt: '' }
    ],
    groups: [{ id: 'g1', companyId: 'c1', name: 'IELTS 8', status: 'faol', teacherId: 'u1', deletedAt: '' }],
    leads: [{ id: 'l1', companyId: 'c1', fullName: 'Laylo', phone: '+998903333333', status: 'yangi', deletedAt: '' }],
    payments: [],
    attendance: [{ companyId: 'c1', records: [{ studentId: 's1', status: 'absent' }, { studentId: 's1', status: 'absent' }] }]
  }
  const context = JSON.parse(buildAssistantContext('company', 'boshliq', db, { id: 'c1', name: 'Test Center', label: 'markaz' }))
  assert.equal(context.summary.activeStudents, 2)
  assert.equal(context.summary.topDebtors[0].name, 'Ali')
  assert.equal(context.summary.attendanceRisks[0].absences, 2)
  assert.equal(context.searchableStudents.length, 2)
  assert.equal(context.searchableGroups[0].name, 'IELTS 8')
})

test('AI attachments and quick commands validate content and role scope', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]).toString('base64')
  const file = normalizeAttachment({ name: 'receipt.png', mimeType: 'image/png', data: png })
  assert.equal(file.mimeType, 'image/png')
  assert.equal(file.data, png)
  assert.throws(() => normalizeAttachment({ name: 'fake.png', mimeType: 'image/png', data: Buffer.from('hello').toString('base64') }), /mos emas/)
  assert.throws(() => normalizeAttachment({ name: 'file.txt', mimeType: 'text/plain', data: png }), /Faqat JPG/)
  assert.match(expandQuickCommand('/qarzdorlar', 'company', 'boshliq').text, /QARZDORLAR/)
  assert.match(expandQuickCommand('/yangi test Present Perfect', 'teacher', 'xodim').text, /YANGI TEST/)
  assert.match(expandQuickCommand('/brifing', 'student', 'student').text, /KUNLIK BRIFING/)
  assert.match(expandQuickCommand('/yordam', 'visitor', 'visitor').text, /tezkor buyruqlar/i)
  assert.match(expandQuickCommand('/nomalum', 'company', 'boshliq').text, /mavjud emas/)
  assert.match(expandQuickCommand('/qarzdorlar', 'student', 'student').text, /faqat markaz/)
})

test('teacher and student AI contexts never include another user records', () => {
  const db = {
    students: [
      { id: 's1', companyId: 'c1', fullName: 'Ali', status: 'faol', groupIds: ['g1'], deletedAt: '' },
      { id: 's2', companyId: 'c1', fullName: 'Vali', status: 'faol', groupIds: ['g2'], deletedAt: '' }
    ],
    groups: [
      { id: 'g1', companyId: 'c1', name: 'IELTS 8', teacherId: 'u1', status: 'faol', deletedAt: '' },
      { id: 'g2', companyId: 'c1', name: 'Beginner', teacherId: 'u2', status: 'faol', deletedAt: '' }
    ],
    users: [{ id: 'u1', companyId: 'c1', fullName: 'Teacher One' }, { id: 'u2', companyId: 'c1', fullName: 'Teacher Two' }],
    payments: [],
    attendance: [],
    homeworkChecks: [],
    grades: [{ id: 'gr1', companyId: 'c1', studentId: 's2', groupId: 'g2', grade: 10 }]
  }
  const company = { id: 'c1', name: 'Test Center' }
  const teacher = JSON.parse(buildAssistantContext('teacher', 'xodim', db, company, { teacherId: 'u1' }))
  assert.equal(teacher.searchableGroups.length, 1)
  assert.equal(teacher.searchableGroups[0].name, 'IELTS 8')
  assert.equal(teacher.searchableStudents.length, 1)
  assert.equal(teacher.searchableStudents[0].name, 'Ali')
  assert.equal(teacher.searchableLeads.length, 0)
  const student = JSON.parse(buildStudentAssistantContext(db.students[1], db, company))
  assert.equal(student.student.id, 's2')
  assert.equal(student.groups.length, 1)
  assert.equal(student.groups[0].name, 'Beginner')
  assert.equal(student.grades.length, 1)
  assert.equal(student.grades[0].studentId, undefined)
})

test('AI action journal snapshots scope, diff and undo changes', () => {
  const db = {
    companies: [{ id: 'c1', name: 'Center' }, { id: 'c2', name: 'Other' }],
    students: [
      { id: 's1', companyId: 'c1', fullName: 'Ali' },
      { id: 's2', companyId: 'c2', fullName: 'Other' }
    ],
    settings: { brandName: 'Old' }
  }
  const before = snapshotScope(db, { kind: 'company', companyId: 'c1' })
  db.students[0].fullName = 'Vali'
  db.students.push({ id: 's3', companyId: 'c1', fullName: 'Yangi' })
  const after = snapshotScope(db, { kind: 'company', companyId: 'c1' })
  const changes = diffSnapshots(before, after)
  assert.equal(changes.length, 2)
  applyUndoChanges(db, changes)
  assert.equal(db.students.find((student) => student.id === 's1').fullName, 'Ali')
  assert.equal(db.students.some((student) => student.id === 's3'), false)
  assert.equal(db.students.find((student) => student.id === 's2').fullName, 'Other')

  const ownerBefore = snapshotScope(db, { kind: 'owner' })
  db.settings = { brandName: 'New' }
  const ownerAfter = snapshotScope(db, { kind: 'owner' })
  applyUndoChanges(db, diffSnapshots(ownerBefore, ownerAfter))
  assert.equal(db.settings.brandName, 'Old')
})

test('AI report workbook appends role-safe summary and chat sheets', () => {
  const db = {
    companies: [{ id: 'c1', name: 'Center', subscription: {} }],
    students: [{ id: 's1', companyId: 'c1', fullName: 'Ali', groupIds: ['g1'], status: 'faol', deletedAt: '' }],
    groups: [{ id: 'g1', companyId: 'c1', name: 'English A1', teacherId: 'u1', status: 'faol', deletedAt: '' }],
    users: [{ id: 'u1', companyId: 'c1', fullName: 'Teacher' }],
    payments: [],
    attendance: [],
    grades: [],
    homeworkChecks: [],
    leads: []
  }
  const company = db.companies[0]
  const workbook = XLSX.read(buildAiReportWorkbook({
    role: 'company',
    actorRole: 'boshliq',
    db,
    company,
    user: db.users[0],
    reply: 'Bugungi xulosa: barchasi joyida.',
    messages: [{ role: 'user', content: 'Hisobot tayyorla' }],
    language: 'uz'
  }), { type: 'buffer' })
  assert.equal(workbook.SheetNames.includes('AI xulosa'), true)
  assert.equal(workbook.SheetNames.includes('AI suhbat'), true)
  const summary = XLSX.utils.sheet_to_json(workbook.Sheets['AI xulosa'], { header: 1 })
  assert.equal(summary.some((row) => row[0] === 'Bugungi xulosa: barchasi joyida.'), true)
  const teacherWorkbook = XLSX.read(buildAiReportWorkbook({
    role: 'teacher',
    actorRole: 'xodim',
    db,
    company,
    user: db.users[0],
    reply: 'O‘qituvchi xulosasi.',
    messages: [],
    language: 'uz'
  }), { type: 'buffer' })
  assert.equal(teacherWorkbook.SheetNames.includes('AI xulosa'), true)
  assert.equal(teacherWorkbook.SheetNames.includes('AI suhbat'), true)
})

test('monthly debt reminders include the child full name and requested group-month-year-amount order', () => {
  const db = {
    groups: [
      { id: 'g1', companyId: 'c1', name: 'IELTS', monthlyFee: 500000, deletedAt: '' },
      { id: 'g2', companyId: 'c1', name: 'Matematika', monthlyFee: 300000, deletedAt: '' }
    ],
    students: [
      { id: 's1', companyId: 'c1', fullName: 'Ali Karimov', status: 'faol', groupIds: ['g1', 'g2'], phone: '+998901112233', telegramChatId: '100' },
      { id: 's2', companyId: 'c1', fullName: 'Vali Rahimov', status: 'faol', groupId: 'g1', phone: '+998902223344', parentPhone: '+998903334455' },
      { id: 's3', companyId: 'c1', fullName: 'Dilnoza', status: 'faol', groupId: 'g1' },
      { id: 's4', companyId: 'c1', fullName: 'Payd', status: 'faol', groupId: 'g1', telegramChatId: '400' },
      { id: 's5', companyId: 'c1', fullName: 'Muzlatilgan', status: 'muzlatilgan', groupId: 'g1', telegramChatId: '500' }
    ],
    payments: [
      { companyId: 'c1', studentId: 's1', groupId: 'g1', monthKey: '2026-12', paymentType: 'monthly', amount: 200000 },
      { companyId: 'c1', studentId: 's4', groupId: 'g1', monthKey: '2026-12', paymentType: 'monthly', amount: 500000 }
    ],
    studentNotifications: [],
    parentNotifications: []
  }

  assert.equal(validPaymentMonth('2026-12'), true)
  assert.equal(validPaymentMonth('2026-13'), false)
  assert.equal(formatDebtMonth('2026-12'), '2026-yil dekabr oyi')
  assert.equal(formatDebtMonthName('2026-12'), 'dekabr')
  const debtors = monthlyDebtors(db, 'c1', '2026-12')
  assert.equal(debtors.length, 3)
  const first = debtors.find((debtor) => debtor.studentId === 's1')
  assert.equal(first.total, 600000)
  assert.equal(first.phone, '+998901112233')
  assert.equal(debtors.find((debtor) => debtor.studentId === 's2').parentPhone, '+998903334455')
  assert.equal(debtors.find((debtor) => debtor.studentId === 's3').phone, '')
  assert.equal(debtReminderText(first, '2026-12'), [
    'Hurmatli Ali Karimov!',
    'Guruh nomi: IELTS',
    'Qarzdorlik oyi: dekabr',
    'Qarzdorlik yili: 2026',
    'Qarzdorlik summasi: 300 000 so‘m',
    '',
    'Guruh nomi: Matematika',
    'Qarzdorlik oyi: dekabr',
    'Qarzdorlik yili: 2026',
    'Qarzdorlik summasi: 300 000 so‘m',
    'Jami qarz: 600 000 so‘m.',
    'Iltimos, to‘lovni markaz administratoriga amalga oshiring.'
  ].join('\n'))
  assert.equal(debtReminderText(debtors.find((debtor) => debtor.studentId === 's2'), '2026-12'), [
    'Hurmatli Vali Rahimov!',
    'Guruh nomi: IELTS',
    'Qarzdorlik oyi: dekabr',
    'Qarzdorlik yili: 2026',
    'Qarzdorlik summasi: 500 000 so‘m',
    'Jami qarz: 500 000 so‘m.',
    'Iltimos, to‘lovni markaz administratoriga amalga oshiring.'
  ].join('\n'))

  const result = recordMonthlyDebtReminders(db, 'c1', '2026-12')
  assert.equal(result.totalDebtors, 3)
  assert.equal(result.totalAmount, 1600000)
  assert.equal(db.studentNotifications.length, 3)
  assert.equal(db.studentNotifications[0].type, 'payment-reminder')
  assert.equal(db.studentNotifications[0].status, 'delivered')
  assert.equal(db.studentNotifications[0].chatId, '')
  assert.equal(db.studentNotifications[0].text, debtReminderText(first, '2026-12'))
  assert.equal(db.parentNotifications.length, 0)
})

test('student notification queue respects preferences and deduplicates events', () => {
  const db = { studentNotifications: [] }
  const student = {
    id: 'student-1',
    companyId: 'company-1',
    telegramChatId: '98765',
    notificationPreferences: { homework: false }
  }
  assert.equal(queueStudentNotification(db, student, {
    type: 'homework',
    title: 'Vazifa',
    text: 'Yangi vazifa',
    dedupeKey: 'homework:1'
  }), null)
  const notification = queueStudentNotification(db, student, {
    type: 'lesson-reminder',
    title: 'Eslatma',
    text: 'Dars boshlanadi',
    dedupeKey: 'lesson:1'
  })
  assert.equal(notification.status, 'queued')
  assert.equal(queueStudentNotification(db, student, {
    type: 'lesson-reminder',
    title: 'Eslatma',
    text: 'Dars boshlanadi',
    dedupeKey: 'lesson:1'
  }), null)
  assert.equal(db.studentNotifications.length, 1)
})

test('live room keeps students waiting until the teacher approves them', async () => {
  const http = (await import('node:http')).default
  const { WebSocket } = await import('ws')
  const { attachLiveSignaling } = await import('../live-signaling.js')
  const server = http.createServer()
  const wss = attachLiveSignaling(server)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const room = 'WAITROOM1'

  const nextMessage = (ws, type) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', onMessage)
      reject(new Error(`${type} xabari kelmadi.`))
    }, 2000)
    const onMessage = (raw) => {
      let message
      try { message = JSON.parse(raw.toString()) } catch { return }
      if (message.type !== type) return
      clearTimeout(timer)
      ws.off('message', onMessage)
      resolve(message)
    }
    ws.on('message', onMessage)
  })

  let teacher
  let student
  try {
    teacher = new WebSocket(`ws://127.0.0.1:${port}/ws/live?room=${room}&name=Ustoz&role=teacher`)
    const teacherWelcome = nextMessage(teacher, 'welcome')
    await new Promise((resolve, reject) => {
      teacher.once('open', resolve)
      teacher.once('error', reject)
    })
    assert.equal((await teacherWelcome).approved, true)

    student = new WebSocket(`ws://127.0.0.1:${port}/ws/live?room=${room}&name=Oquvchi&role=student`)
    const studentWelcome = nextMessage(student, 'welcome')
    const teacherWaiting = nextMessage(teacher, 'waiting-list')
    await new Promise((resolve, reject) => {
      student.once('open', resolve)
      student.once('error', reject)
    })
    assert.equal((await studentWelcome).approved, false)
    const waiting = await teacherWaiting
    assert.equal(waiting.students.length, 1)

    const studentApproved = nextMessage(student, 'approved')
    teacher.send(JSON.stringify({ type: 'approve', id: waiting.students[0].id }))
    const approved = await studentApproved
    assert.equal(approved.id, waiting.students[0].id)

    const mediaUpdate = nextMessage(teacher, 'peer-media')
    student.send(JSON.stringify({
      type: 'media',
      cameraOn: false,
      micOn: true,
      screenOn: false,
      cameraStreamId: '',
      micStreamId: 'mic-audio-id',
      screenStreamId: ''
    }))
    const media = await mediaUpdate
    assert.equal(media.cameraOn, false)
    assert.equal(media.micOn, true)
    assert.equal(media.micStreamId, 'mic-audio-id')
  } finally {
    try { student?.close() } catch { /* ignore */ }
    try { teacher?.close() } catch { /* ignore */ }
    await new Promise((resolve) => wss.close(resolve))
    await new Promise((resolve) => server.close(resolve))
  }
})

test('live lesson notifications use reminder preferences and deduplicate per room', () => {
  const db = { studentNotifications: [] }
  const student = {
    id: 'student-1',
    companyId: 'company-1',
    telegramChatId: '98765',
    notificationPreferences: { reminders: false }
  }
  assert.equal(queueStudentNotification(db, student, {
    type: 'live-lesson',
    title: 'Onlayn dars',
    text: 'Dars boshlandi',
    dedupeKey: 'live:1'
  }), null)

  student.notificationPreferences.reminders = true
  const notification = queueStudentNotification(db, student, {
    type: 'live-lesson',
    title: 'Onlayn dars',
    text: 'Dars boshlandi',
    dedupeKey: 'live:1'
  })
  assert.equal(notification.status, 'queued')
  assert.equal(queueStudentNotification(db, student, {
    type: 'live-lesson',
    title: 'Onlayn dars',
    text: 'Dars boshlandi',
    dedupeKey: 'live:1'
  }), null)
  assert.equal(db.studentNotifications.length, 1)
})

test('test scoring does not count missing or malformed answers as option zero', () => {
  assert.equal(answerIsCorrect(0, 0), true)
  assert.equal(answerIsCorrect(undefined, 0), false)
  assert.equal(answerIsCorrect(null, 0), false)
  assert.equal(answerIsCorrect('0', 0), false)
})

test('only a failed first exam attempt can be retried', () => {
  const exam = { type: 'imtihon' }
  const failed = { attemptNumber: 1, status: 'submitted', passed: false }
  assert.equal(canRetryAttempt(exam, failed), true)
  assert.equal(canRetryAttempt(exam, { ...failed, passed: true }), false)
  assert.equal(canRetryAttempt({ type: 'raminka' }, failed), false)
})

test('teacher test monitoring opens full answers for 24 hours after each test attempt deadline', () => {
  const originalNow = Date.now
  const now = Date.parse('2026-12-17T12:00:00.000Z')
  Date.now = () => now
  try {
    const assignment = (id, endsAt) => ({
      id,
      companyId: 'c1',
      teacherId: 't1',
      groupIds: ['g1'],
      groupNames: ['A1'],
      title: 'Test',
      type: 'raminka',
      questionCount: 1,
      questions: [{ id: 'q1', text: '1 + 1?', topic: 'Math', options: ['1', '2'], correctIndex: 1 }],
      endsAt,
      createdAt: now
    })
    const assignments = [
      assignment('within-window', new Date(now - 60 * 60 * 1000).toISOString()),
      assignment('not-ended', new Date(now + 60 * 60 * 1000).toISOString()),
      assignment('window-expired', new Date(now - 25 * 60 * 60 * 1000).toISOString()),
      assignment('retry-window', new Date(now - 48 * 60 * 60 * 1000).toISOString())
    ]
    const db = {
      testQuestions: [],
      testAssignments: assignments,
      testAttempts: assignments.map((entry) => ({
        id: `attempt-${entry.id}`,
        assignmentId: entry.id,
        companyId: 'c1',
        studentId: 's1',
        attemptNumber: 1,
        status: 'submitted',
        submittedAt: new Date(now - 30 * 60 * 60 * 1000).toISOString(),
        ...(entry.id === 'retry-window' ? { endsAt: new Date(now - 60 * 60 * 1000).toISOString() } : {}),
        questionIds: ['q1'],
        answers: { q1: 1 },
        correctCount: 1,
        total: 1,
        grade: 10
      })),
      students: [{ id: 's1', companyId: 'c1', fullName: 'Ali', status: 'faol', groupIds: ['g1'] }]
    }

    const data = getTeacherTestData(db, { companyId: 'c1', teacherId: 't1' })
    const available = data.assignments.find((entry) => entry.id === 'within-window').students[0].attempts[0]
    assert.equal(available.reviewAvailable, true)
    assert.equal(available.details[0].correctIndex, 1)
    assert.equal(available.details[0].chosenIndex, 1)
    assert.equal(available.reviewUntil, new Date(now + 23 * 60 * 60 * 1000).toISOString())

    const retry = data.assignments.find((entry) => entry.id === 'retry-window').students[0].attempts[0]
    assert.equal(retry.reviewAvailable, true)
    assert.equal(retry.reviewUntil, new Date(now + 23 * 60 * 60 * 1000).toISOString())

    for (const id of ['not-ended', 'window-expired']) {
      const attempt = data.assignments.find((entry) => entry.id === id).students[0].attempts[0]
      assert.equal(attempt.reviewAvailable, false)
      assert.deepEqual(attempt.details, [])
    }
  } finally {
    Date.now = originalNow
  }
})

test('work plan sections keep topics scoped to their teacher and delete only their own topics', () => {
  const db = {
    teacherPlanCategories: [
      { id: 'cat1', companyId: 'c1', teacherId: 't1', name: 'Beginner HTML CSS', createdAt: '2026-01-01' },
      { id: 'cat2', companyId: 'c1', teacherId: 't2', name: 'Other teacher', createdAt: '2026-01-01' },
      { id: 'cat3', companyId: 'c2', teacherId: 't1', name: 'Other company', createdAt: '2026-01-01' }
    ],
    teacherPlans: [
      { id: 'plan1', companyId: 'c1', teacherId: 't1', categoryId: 'cat1', title: 'HTML basics', date: '2026-01-02' },
      { id: 'plan2', companyId: 'c1', teacherId: 't1', categoryId: 'cat1', title: 'CSS basics', date: '2026-01-03' },
      { id: 'plan3', companyId: 'c1', teacherId: 't2', categoryId: 'cat2', title: 'Other topic', date: '2026-01-03' },
      { id: 'plan4', companyId: 'c2', teacherId: 't1', categoryId: 'cat3', title: 'Private topic', date: '2026-01-03' }
    ],
    groups: [
      { id: 'g1', companyId: 'c1', currentPlanId: 'plan1' },
      { id: 'g2', companyId: 'c2', currentPlanId: 'plan4' }
    ]
  }

  const categories = listTeacherPlanCategories(db, 'c1', 't1')
  assert.equal(categories.length, 1)
  assert.equal(categories[0].name, 'Beginner HTML CSS')
  assert.deepEqual(categories[0].topics.map((plan) => plan.title), ['HTML basics', 'CSS basics'])
  assert.deepEqual(categories[0].topics.map((plan) => plan.lessonNo), [1, 2])

  const added = createTeacherPlanCategory(db, { companyId: 'c1', teacherId: 't1', name: 'Frontend course' })
  assert.equal(added.name, 'Frontend course')
  assert.throws(
    () => createTeacherPlanCategory(db, { companyId: 'c1', teacherId: 't1', name: ' frontend COURSE ' }),
    /allaqachon mavjud/
  )

  assert.deepEqual(deleteTeacherPlanCategory(db, { companyId: 'c1', teacherId: 't1', categoryId: 'cat1' }), { removedPlans: 2 })
  assert.equal(db.groups[0].currentPlanId, '')
  assert.equal(db.groups[1].currentPlanId, 'plan4')
  assert.deepEqual(db.teacherPlans.map((plan) => plan.id), ['plan3', 'plan4'])
})

test('work plan topic drafts are validated and saved as a batch', () => {
  const topics = prepareTeacherPlanTopics([
    { date: '2026-12-17', title: 'HTML basics', description: 'Elements and tags' },
    { date: '2026-12-18', title: 'CSS basics', description: 'Selectors and colors' }
  ])
  assert.deepEqual(topics, [
    { date: '2026-12-17', title: 'HTML basics', description: 'Elements and tags' },
    { date: '2026-12-18', title: 'CSS basics', description: 'Selectors and colors' }
  ])
  assert.throws(() => prepareTeacherPlanTopics([{ date: '2026-12-17', title: 'ok' }]), /kamida 3 belgi/)
  assert.throws(() => prepareTeacherPlanTopics([]), /1 tadan 50 tagacha/)
})

test('test assignments can use fewer answer options than saved questions without losing the correct answer', () => {
  const question = {
    text: 'Which tag defines a link?',
    options: ['<a>', '<div>', '<p>', '<h1>'],
    correctIndex: 0,
    optionCount: 4
  }
  const adapted = adaptQuestionOptions(question, 3, () => 0)
  assert.equal(adapted.options.length, 3)
  assert.equal(adapted.options[adapted.correctIndex], '<a>')
  assert.equal(adapted.optionCount, 3)
  assert.equal(question.options.length, 4)
})

test('Excel import reads student, group and employee templates', () => {
  const students = parseImportWorkbook(buildImportTemplateBuffer('students'), 'students').students
  assert.equal(students.length, 1)
  assert.equal(students[0].fullName, 'Ali Valiyev')
  assert.equal(students[0].phone, '+998901234567')
  assert.deepEqual(students[0].groups, ['Frontend-1'])
  assert.equal(students[0].birthDate, '2010-05-12')
  assert.equal(students[0].joinedAt, '2026-09-01')

  const groups = parseImportWorkbook(buildImportTemplateBuffer('groups'), 'groups').groups
  assert.deepEqual(groups[0].days, ['Du', 'Ch', 'Pa'])
  assert.equal(groups[0].time, '18:00 - 19:00')
  assert.equal(groups[0].capacity, 20)
  assert.equal(groups[0].monthlyFee, 350000)

  const users = parseImportWorkbook(buildImportTemplateBuffer('users'), 'users').users
  assert.equal(users[0].fullName, 'Sardor Ahmedov')
  assert.equal(users[0].login, 'sardor001')
  assert.equal(users[0].role, 'xodim')
})

test('company export workbook includes company records but never exports private credentials or tokens', () => {
  const db = {
    students: [
      { id: 's1', companyId: 'c1', fullName: 'Ali Valiyev', phone: '+998901234567', parentPhone: '+998901112233', groupIds: ['g1'], status: 'faol', qrToken: 'secret-qr', telegramUserId: '123' },
      { id: 's2', companyId: 'c2', fullName: 'Other student', phone: 'secret' }
    ],
    groups: [{ id: 'g1', companyId: 'c1', name: 'English A1', course: 'English', teacherId: 'u1', days: ['Du'], time: '10:00', room: '201', capacity: 10, monthlyFee: 200000, status: 'faol' }],
    users: [{ id: 'u1', companyId: 'c1', fullName: 'Teacher', passwordHash: 'secret-hash' }],
    payments: [{ companyId: 'c1', studentId: 's1', groupId: 'g1', amount: 200000, paidAt: '2026-12-01', receiptFile: 'secret.jpg' }],
    attendance: [{ companyId: 'c1', groupId: 'g1', date: '2026-12-01', records: [{ studentId: 's1', status: 'present' }, { studentId: 's2', status: 'absent' }] }],
    grades: [{ companyId: 'c1', studentId: 's1', groupId: 'g1', date: '2026-12-01', grade: 9 }],
    homeworkChecks: [{ companyId: 'c1', studentId: 's1', groupId: 'g1', date: '2026-12-01', title: 'Exercise 1', status: 'topshirildi', imageFile: 'secret.png' }],
    leads: [{ companyId: 'c1', name: 'Lead', phone: '+998901010101', status: 'yangi' }]
  }
  const workbook = XLSX.read(buildCompanyExportWorkbook(db, 'c1', 'en'), { type: 'buffer' })
  assert.deepEqual(workbook.SheetNames, ['Students', 'Groups', 'Payments', 'Attendance', 'Grades', 'Homework', 'Leads'])
  const students = XLSX.utils.sheet_to_json(workbook.Sheets.Students)
  assert.equal(students.length, 1)
  assert.equal(students[0]['Full name'], 'Ali Valiyev')
  assert.equal(Object.keys(students[0]).some((key) => /qr|telegram|password/i.test(key)), false)
  const attendance = XLSX.utils.sheet_to_json(workbook.Sheets.Attendance)
  assert.equal(attendance.length, 1)
  assert.equal(attendance[0].Student, 'Ali Valiyev')
  const payments = XLSX.utils.sheet_to_json(workbook.Sheets.Payments)
  assert.equal(payments.length, 1)
  assert.equal(Object.keys(payments[0]).some((key) => /receipt/i.test(key)), false)
})

test('monthly EduCoin rewards only grades 9 and 10', async () => {
  const { calculateMonthReward } = await import('../student-coins.js')
  const company = {
    id: 'company-coin',
    subscription: { educoin: true },
    educoinRules: { grade: 2, homework: 0, attendance: 0, rankFirst: 0, rankSecond: 0, rankThird: 0 }
  }
  const student = { id: 'student-coin', companyId: company.id, status: 'faol', groupIds: ['group-coin'], fullName: 'Test' }
  const grade = (value, day) => ({ companyId: company.id, groupId: 'group-coin', studentId: student.id, date: `2026-12-${day}`, grade: value })
  const db = {
    students: [student],
    groups: [{ id: 'group-coin', companyId: company.id }],
    grades: [grade(10, '01'), grade(9, '02'), grade(8, '03'), grade(7, '04'), grade(10, '05')],
    homeworkChecks: [],
    attendance: []
  }
  const reward = calculateMonthReward(db, company, student, '2026-12')
  assert.equal(reward.grades, 6)
  assert.equal(reward.amount, 6)
})

test('Telegram account helpers normalize phones, teacher contacts, titles and invite messages', () => {
  assert.equal(normalizeTelegramPhone('+998 (90) 123-45-67'), '+998901234567')
  assert.equal(normalizeTelegramPhone('123'), '')
  assert.equal(telegramPhoneProblem(''), 'Telegram telefon raqamini kiriting.')
  assert.match(telegramPhoneProblem('123'), /xalqaro formatda/)
  assert.equal(telegramPhoneProblem('+998 90 123 45 67'), '')

  assert.deepEqual(telegramTeacherContact('  Sardor   Ahmedov  '), { firstName: 'EduNur', lastName: 'Sardor Ahmedov' })
  assert.deepEqual(telegramTeacherContact(''), { firstName: 'EduNur', lastName: "O'qituvchi" })

  const title = telegramGroupTitle({ name: ' Ingliz   tili ', days: ['Du', 'Ch'], time: '14:00 - 15:30' })
  assert.equal(title, 'Ingliz tili — Du/Ch 14:00 - 15:30')
  const longTitle = telegramGroupTitle({ name: 'X'.repeat(180), days: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'], time: '09:00 - 18:00' })
  assert.ok(longTitle.length <= 128)
  assert.ok(longTitle.length > 80)

  const message = telegramGroupLinkMessage(
    { name: 'Matematika', days: ['Se', 'Pa'], time: '10:00' },
    'https://t.me/+invite-link'
  )
  assert.match(message, /Matematika/)
  assert.match(message, /https:\/\/t\.me\/\+invite-link/)
  assert.match(message, /Dars vaqti: Se\/Pa 10:00/)
})

test('Telegram send-code errors are translated into actionable messages', () => {
  const flood = normalizeTelegramError({ errorMessage: 'PHONE_NUMBER_FLOOD' })
  assert.equal(flood.status, 429)
  assert.match(flood.message, /kod yuborish vaqtincha cheklandi/)
  const restart = normalizeTelegramError({ errorMessage: 'AUTH_RESTART' })
  assert.equal(restart.code, 'AUTH_RESTART')
  assert.match(restart.message, /qaytadan boshlashni/)
  const network = normalizeTelegramError(new Error('Cannot send requests while disconnected.'))
  assert.equal(network.code, 'TELEGRAM_CONNECTION_ERROR')
  assert.equal(network.status, 502)
  const retries = normalizeTelegramError(new Error('Request was unsuccessful 5 time(s)'))
  assert.equal(retries.code, 'TELEGRAM_CONNECTION_ERROR')
  assert.equal(retries.status, 502)
  const restricted = normalizeTelegramError({ errorMessage: 'USER_RESTRICTED' })
  assert.equal(restricted.code, 'USER_RESTRICTED')
  assert.equal(restricted.status, 403)
  assert.match(restricted.message, /@SpamBot/)
  const tooMany = normalizeTelegramError({ errorMessage: 'CHANNELS_TOO_MUCH' })
  assert.equal(tooMany.code, 'CHANNELS_TOO_MUCH')
  assert.match(tooMany.message, /juda ko'p kanal/)
})

test('Telegram group summary reports active student delivery and ignores stale failures', () => {
  const link = 'https://t.me/+group-link'
  const group = {
    id: 'g1',
    telegramGroupLink: link,
    telegramSync: { status: 'synced', linkSource: 'auto', teacherStatus: 'admin', error: '', teacherError: '' },
    telegramLinkDelivery: {
      link,
      sentStudentIds: ['s1'],
      failures: [
        { studentId: 's1', error: 'old failure' },
        { studentId: 's2', error: 'privacy' }
      ],
      lastError: '',
      lastCompletedAt: '2026-12-01T10:00:00.000Z'
    }
  }
  const students = [
    { id: 's1', status: 'faol', groupIds: ['g1'] },
    { id: 's2', status: 'faol', groupId: 'g1' },
    { id: 's3', status: 'muzlatilgan', groupIds: ['g1'] },
    { id: 's4', status: 'faol', groupIds: ['g2'] },
    { id: 's5', status: 'faol', groupIds: ['g1'], deletedAt: '2026-12-01' }
  ]
  const summary = telegramGroupSummary(group, students)
  assert.equal(summary.status, 'synced')
  assert.equal(summary.studentCount, 2)
  assert.equal(summary.sentCount, 1)
  assert.equal(summary.pendingCount, 1)
  assert.equal(summary.failedCount, 1)
  assert.equal(summary.failures[0].studentId, 's2')
  assert.equal(summary.lastDeliveryAt, '2026-12-01T10:00:00.000Z')

  const mismatched = telegramGroupSummary({ ...group, telegramLinkDelivery: { ...group.telegramLinkDelivery, link: 'https://t.me/+other' } }, students)
  assert.equal(mismatched.sentCount, 0)
  assert.equal(mismatched.pendingCount, 2)
  assert.equal(mismatched.failedCount, 0)

  const manual = telegramGroupSummary({ id: 'g3', telegramGroupLink: link }, [])
  assert.equal(manual.status, 'manual')
  assert.equal(manual.linkSource, 'manual')
  assert.equal(manual.studentCount, 0)
})

test('Telegram account encryption round-trips and public status never exposes secrets', () => {
  const previousTelegramSecret = process.env.TELEGRAM_ACCOUNT_SECRET
  const previousResetSecret = process.env.PASSWORD_RESET_SECRET
  try {
    process.env.TELEGRAM_ACCOUNT_SECRET = 'test-telegram-account-secret-1234567890'
    const encrypted = encryptTelegramSecret({ apiHash: '0123456789abcdef0123456789abcdef', session: 'session-secret' })
    assert.notEqual(encrypted, JSON.stringify({ apiHash: '0123456789abcdef0123456789abcdef', session: 'session-secret' }))
    assert.deepEqual(decryptTelegramSecret(encrypted), {
      apiHash: '0123456789abcdef0123456789abcdef',
      session: 'session-secret'
    })
    assert.throws(() => decryptTelegramSecret('v1:bad'), /qaytadan ulang/)

    const connected = publicTelegramAccount({
      telegramAccount: {
        connected: true,
        apiHash: 'encrypted-api-hash',
        session: 'encrypted-session',
        phone: '+998901234567',
        displayName: 'Admin',
        username: 'admin_user',
        telegramUserId: '42',
        connectedAt: '2026-12-01T10:00:00.000Z'
      }
    })
    assert.equal(connected.connected, true)
    assert.equal(connected.encryptionReady, true)
    assert.equal(connected.apiHash, undefined)
    assert.equal(connected.session, undefined)
    assert.equal(connected.phoneMasked, '+998 *** ** 67')
    assert.equal(JSON.stringify(connected).includes('encrypted'), false)

    const pending = publicTelegramAccount({
      telegramAccount: {
        connected: false,
        pending: {
          data: 'encrypted-pending-secret',
          phoneMasked: '+998 *** ** 67',
          requiresPassword: true,
          createdAt: new Date().toISOString()
        }
      }
    })
    assert.equal(pending.connected, false)
    assert.equal(pending.pending.requiresPassword, true)
    assert.equal(JSON.stringify(pending).includes('encrypted-pending-secret'), false)

    delete process.env.TELEGRAM_ACCOUNT_SECRET
    delete process.env.PASSWORD_RESET_SECRET
    assert.throws(() => encryptTelegramSecret('x'), /sozlanishi kerak/)
  } finally {
    if (previousTelegramSecret === undefined) delete process.env.TELEGRAM_ACCOUNT_SECRET
    else process.env.TELEGRAM_ACCOUNT_SECRET = previousTelegramSecret
    if (previousResetSecret === undefined) delete process.env.PASSWORD_RESET_SECRET
    else process.env.PASSWORD_RESET_SECRET = previousResetSecret
  }
})

test('owner Telegram auto-reply sends the quiet-night message between 23:00 and 08:00', () => {
  assert.equal(isOwnerTelegramQuietTime(new Date('2026-12-22T17:59:00Z')), false)
  assert.equal(isOwnerTelegramQuietTime(new Date('2026-12-22T18:00:00Z')), true)
  assert.equal(isOwnerTelegramQuietTime(new Date('2026-12-23T02:59:00Z')), true)
  assert.equal(isOwnerTelegramQuietTime(new Date('2026-12-23T03:00:00Z')), false)
  assert.match(OWNER_TELEGRAM_QUIET_REPLY, /bandman yoki uxlayapman/i)
  assert.match(OWNER_TELEGRAM_QUIET_REPLY, /bezovta qilmang/i)
})

test('owner Telegram AI prompt answers general consultations on behalf of the owner', () => {
  const prompt = ownerTelegramSystemPrompt()
  assert.match(prompt, /platforma egasi nomidan/)
  assert.match(prompt, /har qanday shaxsiy xabarga/)
  assert.match(prompt, /EduNur/)
  assert.match(prompt, /reply/)
  assert.match(prompt, /boshqa mavzulardagi savol yoki konsultatsiyalar/i)
  assert.doesNotMatch(prompt, /aloqador bo'lmasa/)
  assert.equal(parseOwnerTelegramReply('{"reply":""}'), '')
  assert.equal(parseOwnerTelegramReply('```json\n{"reply":"Saytda 4 ta panel bor."}\n```'), 'Saytda 4 ta panel bor.')
  assert.equal(parseOwnerTelegramReply('{"reply":'), '')
})

test('owner Telegram status never exposes account secrets', () => {
  const publicStatus = publicOwnerTelegramAccount({
    ownerTelegramAccount: {
      connected: true,
      apiHash: 'encrypted-api-hash',
      session: 'encrypted-session',
      phone: '+998901234567',
      displayName: 'Owner',
      username: 'owner_user',
      telegramUserId: '7',
      connectedAt: '2026-12-01T10:00:00.000Z'
    }
  })
  assert.equal(publicStatus.connected, true)
  assert.equal(typeof publicStatus.aiConfigured, 'boolean')
  assert.equal(publicStatus.apiHash, undefined)
  assert.equal(publicStatus.session, undefined)
  assert.equal(JSON.stringify(publicStatus).includes('encrypted'), false)
})


test('TOTP codes verify inside the allowed time window and reject wrong codes', () => {
  const secret = generateBase32Secret()
  const now = 1793000000000
  const code = totpCode(secret, now)
  assert.match(code, /^\d{6}$/)
  assert.equal(verifyTotp(secret, code, now), true)
  assert.equal(verifyTotp(secret, code, now + 30000), true)
  assert.equal(verifyTotp(secret, code, now + 120000), false)
  assert.equal(verifyTotp(secret, '000000', now) && code !== '000000', false)
  assert.equal(verifyTotp(secret, 'abcdef', now), false)
  assert.match(otpauthUrl(secret, 'admin'), /^otpauth:\/\/totp\/EduNur:admin\?secret=/)
  assert.match(otpauthUrl(secret, 'admin'), /issuer=EduNur/)
})

test('2FA secrets are encrypted at rest and recovery codes are single-use', () => {
  const previousSecret = process.env.TELEGRAM_ACCOUNT_SECRET
  process.env.TELEGRAM_ACCOUNT_SECRET = 'test-two-factor-account-secret-1234567890'
  try {
    const secret = generateBase32Secret()
    const encrypted = encryptTwoFactorSecret(secret)
    assert.notEqual(encrypted, secret)
    assert.equal(decryptTwoFactorSecret(encrypted), secret)
    assert.throws(() => decryptTwoFactorSecret('v1:bad'), /qaytadan sozlang|qaytadan yoq/)

    const codes = generateRecoveryCodes()
    assert.equal(codes.length, 8)
    assert.ok(codes.every((entry) => /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(entry)))
    const user = {
      twoFactor: {
        enabled: true,
        secret: encrypted,
        recoveryCodeHashes: [hashRecoveryCode(codes[0])]
      }
    }
    const now = 1793000000000
    assert.deepEqual(verifyUserTwoFactor(user, totpCode(secret, now), now), { ok: true, method: 'totp' })
    assert.deepEqual(
      verifyUserTwoFactor(user, codes[0].toLowerCase(), now),
      { ok: true, method: 'recovery', recoveryIndex: 0 }
    )
    assert.equal(verifyUserTwoFactor(user, 'AAAA-BBBB', now).ok, false)
    assert.equal(verifyUserTwoFactor({ twoFactor: { enabled: false } }, '123456', now).ok, false)
    const status = publicTwoFactorStatus(user)
    assert.equal(status.enabled, true)
    assert.equal(status.recoveryCodesRemaining, 1)
    assert.equal(JSON.stringify(status).includes(secret), false)
    assert.equal(JSON.stringify(status).includes(encrypted), false)
  } finally {
    if (previousSecret === undefined) delete process.env.TELEGRAM_ACCOUNT_SECRET
    else process.env.TELEGRAM_ACCOUNT_SECRET = previousSecret
  }
})

test('public user payload exposes 2FA status without private factor data', () => {
  const user = {
    id: 'u1',
    role: 'boshliq',
    fullName: 'Rahbar',
    login: 'rahbar',
    createdAt: '2026-01-01T00:00:00.000Z',
    passwordHash: 'hash',
    twoFactor: { enabled: true, secret: 'secret', recoveryCodeHashes: ['hash'] }
  }
  const payload = publicUser(user)
  assert.equal(payload.twoFactorEnabled, true)
  assert.equal(payload.twoFactor, undefined)
  assert.equal(JSON.stringify(payload).includes('secret'), false)
  assert.equal(publicUser({ ...user, twoFactor: { enabled: false } }).twoFactorEnabled, false)
})

test('monthly payment receipts include receipt number, payer details and confirmation text', () => {
  const receiptNo = createPaymentReceiptNo(new Date('2026-12-24T10:00:00.000Z'))
  assert.match(receiptNo, /^CHK-20261224-[A-F0-9]{6}$/)
  const text = monthlyPaymentReceiptText({
    companyName: 'Online IT',
    receiptNo,
    studentName: 'Ali Valiyev',
    groupName: 'Ingliz tili A',
    month: '2026-12',
    amount: 450000,
    method: 'karta',
    paidAt: '2026-12-24',
    remaining: 0,
    note: 'Dekabr uchun'
  })
  assert.match(text, /OYLIK TO‘LOV KVITANSIYASI/)
  assert.match(text, new RegExp(receiptNo))
  assert.match(text, /Online IT/)
  assert.match(text, /Ali Valiyev/)
  assert.match(text, /Ingliz tili A/)
  assert.match(text, /2026-yil dekabr oyi/)
  assert.match(text, /450 000 so‘m/)
  assert.match(text, /Plastik karta/)
  assert.match(text, /Qolgan oylik qarz: 0 so‘m/)
  assert.match(text, /Oylik to‘lov tasdiqlandi\./)
})

test('activity log stores actor and company metadata for audit filtering', () => {
  const db = {
    owner: { id: 'owner-1', role: 'owner', fullName: 'Egasi', login: 'owner' },
    users: [{ id: 'u1', role: 'xodim', fullName: 'Ustoz Ali', login: 'ali', companyId: 'company-1' }],
    activity: []
  }
  logActivity(db, 'u1', 'xodim', 'student-updated', 'O‘quvchi ma’lumoti yangilandi')
  assert.equal(db.activity[0].companyId, 'company-1')
  assert.equal(db.activity[0].actorName, 'Ustoz Ali')
  assert.equal(db.activity[0].actorLogin, 'ali')
  logActivity(db, 'owner-1', 'owner', 'company-updated', 'Markaz yangilandi')
  assert.equal(db.activity[0].actorName, 'Egasi')
  assert.equal(db.activity[0].companyId, null)
})

test('2FA manual passwords reject simple values and verify hashed second factors', async () => {
  assert.match(twoFactorPasswordProblem('12345'), /kamida 6 belgi/)
  assert.ok(twoFactorPasswordProblem('123456'))
  assert.ok(twoFactorPasswordProblem('abcdef'))
  assert.ok(twoFactorPasswordProblem('abc123'))
  assert.ok(twoFactorPasswordProblem('parol2026'))
  assert.ok(twoFactorPasswordProblem('abcd9999'))
  assert.ok(twoFactorPasswordProblem('Admin123', 'admin123'))
  assert.equal(twoFactorPasswordProblem('Maktab2026', 'director'), null)

  const passwordHash = await hashTwoFactorPassword('Maktab2026')
  const recoveryCode = generateRecoveryCodes()[0]
  const user = {
    twoFactor: {
      enabled: true,
      method: 'password',
      passwordHash,
      recoveryCodeHashes: [hashRecoveryCode(recoveryCode)]
    }
  }
  assert.deepEqual(await verifyUserTwoFactorAsync(user, 'Maktab2026'), { ok: true, method: 'password' })
  assert.equal((await verifyUserTwoFactorAsync(user, 'Maktab2027')).ok, false)
  assert.deepEqual(await verifyUserTwoFactorAsync(user, recoveryCode.toLowerCase()), { ok: true, method: 'recovery', recoveryIndex: 0 })
  assert.equal(verifyUserTwoFactor(user, 'Maktab2026').ok, false)
  assert.equal(verifyUserTwoFactor(user, recoveryCode).ok, true)
  const status = publicTwoFactorStatus(user)
  assert.equal(status.method, 'password')
  assert.equal(JSON.stringify(status).includes(passwordHash), false)
})

test('parent dashboard exposes only own payments and notifications', () => {
  const month = tashkentMonthKey()
  const db = {
    companies: [],
    users: [],
    grades: [],
    attendance: [],
    homeworkChecks: [],
    testAssignments: [],
    testAttempts: [],
    studentAchievementAwards: [],
    groups: [
      {
        id: 'g1',
        companyId: 'c1',
        name: 'IELTS',
        teacherId: 't1',
        days: ['Du'],
        time: '10:00-11:30',
        room: 'A1',
        status: 'faol',
        monthlyFee: 500000
      }
    ],
    payments: [
      {
        id: 'p1',
        companyId: 'c1',
        studentId: 's1',
        groupId: 'g1',
        amount: 300000,
        method: 'karta',
        paidAt: `${month}-10`,
        monthKey: month,
        paymentType: 'monthly',
        receiptNo: 'CHK-1',
        note: 'Birinchi to‘lov'
      },
      {
        id: 'p2',
        companyId: 'c1',
        studentId: 's2',
        groupId: 'g1',
        amount: 500000,
        method: 'naqd',
        paidAt: `${month}-11`,
        monthKey: month,
        paymentType: 'monthly',
        receiptNo: 'CHK-2'
      }
    ],
    parentNotifications: [
      { id: 'n1', companyId: 'c1', studentId: 's1', type: 'parent-lesson-reminder', title: 'Eslatma', text: 'Dars', createdAt: '2026-12-24T10:00:00.000Z' },
      { id: 'n2', companyId: 'c1', studentId: 's2', type: 'birthday', title: 'Boshqa', text: 'Boshqa', createdAt: '2026-12-24T11:00:00.000Z' }
    ]
  }
  const company = {
    id: 'c1',
    name: 'Online IT',
    status: 'active',
    subscription: {
      modules: { finance: true, receipts: true, studentPortal: true, achievements: true }
    }
  }
  const student = {
    id: 's1',
    companyId: 'c1',
    fullName: 'Ali Valiyev',
    status: 'faol',
    groupIds: ['g1'],
    parentTelegramChatId: '100'
  }
  const dashboard = parentDashboard(db, company, student)
  assert.equal(dashboard.month, month)
  assert.equal(dashboard.payments.monthly.length, 1)
  assert.equal(dashboard.payments.monthly[0].groupName, 'IELTS')
  assert.equal(dashboard.payments.monthly[0].fee, 500000)
  assert.equal(dashboard.payments.monthly[0].paid, 300000)
  assert.equal(dashboard.payments.monthly[0].remaining, 200000)
  assert.equal(dashboard.payments.history.length, 1)
  assert.equal(dashboard.payments.history[0].receiptNo, 'CHK-1')
  assert.equal(dashboard.payments.history[0].studentId, undefined)
  assert.equal(dashboard.payments.totalPaid, 300000)
  assert.equal(dashboard.notifications.length, 1)
  assert.equal(dashboard.notifications[0].id, 'n1')
  assert.equal(JSON.stringify(dashboard).includes('s2'), false)
})

test('parent notifications fall back to linked Telegram user id and deduplicate', () => {
  const db = { parentNotifications: [] }
  const student = { id: 's1', companyId: 'c1', parentTelegramUserId: '777' }
  const notification = queueParentNotification(db, student, {
    type: 'parent-attendance-alert',
    title: 'Davomat',
    text: 'Kelmadi',
    dedupeKey: 'attendance:1'
  })
  assert.equal(notification.chatId, '777')
  assert.equal(notification.status, 'queued')
  assert.equal(queueParentNotification(db, student, {
    type: 'parent-attendance-alert',
    title: 'Davomat',
    text: 'Kelmadi',
    dedupeKey: 'attendance:1'
  }), null)
  assert.equal(db.parentNotifications.length, 1)
})

test('birthday greeting dates use Tashkent calendar month and day', () => {
  const date = new Date('2026-12-24T10:00:00.000Z')
  assert.equal(isBirthdayOnDate('2010-12-24', date), true)
  assert.equal(isBirthdayOnDate('2010-12-25', date), false)
  assert.equal(isBirthdayOnDate('', date), false)
})

test('daily database backups are idempotent and prune old copies', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'edunur-backup-'))
  try {
    const sourcePath = path.join(directory, 'database.json')
    const backupDir = path.join(directory, 'backups')
    await fs.writeFile(sourcePath, '{"ok":true}', 'utf8')
    await fs.mkdir(backupDir, { recursive: true })
    await fs.writeFile(path.join(backupDir, 'database-2026-01-01.json'), '{}', 'utf8')
    await fs.writeFile(path.join(backupDir, 'database-2026-12-01.json'), '{}', 'utf8')

    const first = await createDailyBackup({ sourcePath, backupDir, date: '2026-12-24', retentionDays: 30 })
    assert.equal(first.created, true)
    assert.equal(first.removed, 1)
    assert.equal(await fs.readFile(path.join(backupDir, 'database-2026-12-24.json'), 'utf8'), '{"ok":true}')
    assert.equal(await fs.readFile(path.join(backupDir, 'database-2026-12-01.json'), 'utf8'), '{}')
    await assert.rejects(fs.access(path.join(backupDir, 'database-2026-01-01.json')))

    const second = await createDailyBackup({ sourcePath, backupDir, date: '2026-12-24', retentionDays: 30 })
    assert.equal(second.created, false)
  } finally {
    await fs.rm(directory, { recursive: true, force: true })
  }
})

test('daily and weekly owner reports summarize platform activity', () => {
  const db = {
    companies: [
      {
        id: 'c1',
        status: 'active',
        payments: [{ status: 'approved', amount: 200000, reviewedAt: '2026-12-24T09:00:00.000Z' }]
      },
      { id: 'c2', status: 'disabled', payments: [] }
    ],
    students: [
      { id: 's1', companyId: 'c1', status: 'faol', balance: 150000, birthDate: '2010-12-24', createdAt: '2026-12-20T08:00:00.000Z' },
      { id: 's2', companyId: 'c1', status: 'faol', balance: 50000, birthDate: '2010-05-01', createdAt: '2026-11-01T08:00:00.000Z' },
      { id: 's3', companyId: 'c1', status: 'muzlatilgan', balance: 999999, createdAt: '2026-12-24T08:00:00.000Z' }
    ],
    payments: [
      { companyId: 'c1', amount: 450000, paidAt: '2026-12-24' },
      { companyId: 'c1', amount: 300000, paidAt: '2026-12-20' },
      { companyId: 'c2', amount: 999000, paidAt: '2026-12-24' }
    ],
    attendance: [
      {
        companyId: 'c1',
        date: '2026-12-24',
        records: [
          { studentId: 's1', status: 'present' },
          { studentId: 's2', status: 'late' }
        ]
      },
      {
        companyId: 'c1',
        date: '2026-12-20',
        records: [{ studentId: 's2', status: 'absent' }]
      }
    ],
    leads: [
      { companyId: 'c1', status: 'yangi', createdAt: '2026-12-24T08:00:00.000Z' },
      { companyId: 'c1', status: 'yangi', createdAt: '2026-11-01T08:00:00.000Z' }
    ]
  }
  const daily = buildOwnerReport(db, { type: 'daily', fromDate: '2026-12-24', toDate: '2026-12-24' })
  assert.equal(daily.stats.activeCompanies, 1)
  assert.equal(daily.stats.activeStudents, 2)
  assert.equal(daily.stats.newStudents, 1)
  assert.equal(daily.stats.paymentsCount, 1)
  assert.equal(daily.stats.revenue, 450000)
  assert.equal(daily.stats.debt, 200000)
  assert.equal(daily.stats.attendance.present, 1)
  assert.equal(daily.stats.attendance.late, 1)
  assert.equal(daily.stats.leads, 1)
  assert.equal(daily.stats.birthdaysToday, 1)
  assert.equal(daily.stats.billingRevenue, 200000)
  assert.match(daily.text, /Kunlik hisobot \(2026-12-24\)/)
  assert.match(daily.text, /Faol markazlar: 1/)

  const weekly = buildOwnerReport(db, { type: 'weekly', fromDate: '2026-12-18', toDate: '2026-12-24' })
  assert.equal(weekly.stats.paymentsCount, 2)
  assert.equal(weekly.stats.revenue, 750000)
  assert.equal(weekly.stats.attendance.absent, 1)
  assert.match(weekly.text, /Haftalik hisobot \(2026-12-18 — 2026-12-24\)/)
})
