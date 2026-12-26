export const MODULE_KEYS = [
  'students',
  'attendance',
  'faceAttendance',
  'grades',
  'homework',
  'lessonPlans',
  'certificates',
  'rooms',
  'studentPortal',
  'achievements',
  'educoin',
  'liveLessons',
  'finance',
  'receipts',
  'refunds',
  'expenses',
  'reports',
  'excel',
  'team',
  'payroll',
  'teacherEfficiency',
  'reminders',
  'leads',
  'messages',
  'telegramGroups',
  'sms',
  'branches',
  'reportsAdvanced',
  'support',
  'manager',
  'api',
  'learningCenterMap',
  'appDownloads',
  'ubuntuDownloads'
]

const LEGACY_KEYS = ['faceAttendance', 'studentPortal', 'educoin']
const LEGACY_COIN_NAME = /we[\s-]*coin/gi

export function replaceLegacyCoinName(value) {
  if (typeof value === 'string') return value.replace(LEGACY_COIN_NAME, 'EduCoin')
  if (Array.isArray(value)) return value.map((item) => replaceLegacyCoinName(item))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceLegacyCoinName(item)]))
  }
  return value
}

const ALL_MODULES = Object.fromEntries(MODULE_KEYS.map((key) => [key, true]))

export function cleanModuleMap(input) {
  const modules = {}
  if (!input || typeof input !== 'object') return modules
  for (const key of MODULE_KEYS) {
    if (typeof input[key] === 'boolean') modules[key] = input[key]
  }
  return modules
}

export function planModules(plan) {
  const modules = cleanModuleMap(plan?.modules)
  for (const key of LEGACY_KEYS) {
    if (typeof plan?.[key] === 'boolean') modules[key] = plan[key]
  }
  return modules
}

export function subscriptionModules(subscription) {
  const stored = cleanModuleMap(subscription?.modules)
  if (Object.keys(stored).length) {
    for (const key of LEGACY_KEYS) {
      if (typeof subscription?.[key] === 'boolean') stored[key] = subscription[key]
    }
    return {
      ...ALL_MODULES,
      ...stored,
      learningCenterMap: Boolean(stored.learningCenterMap),
      appDownloads: Boolean(stored.appDownloads),
      ubuntuDownloads: Boolean(stored.ubuntuDownloads)
    }
  }
  const modules = { ...ALL_MODULES }
  for (const key of LEGACY_KEYS) {
    modules[key] = Boolean(subscription?.[key])
  }
  modules.appDownloads = false
  modules.learningCenterMap = false
  modules.ubuntuDownloads = false
  return modules
}

export function applyPlanModules(subscription, plan) {
  if (!subscription || !plan) return subscription
  const modules = planModules(plan)
  subscription.modules = { ...modules }
  for (const key of LEGACY_KEYS) {
    subscription[key] = Boolean(modules[key])
  }
  return subscription
}

export function applyPlanToSubscription(subscription, plan) {
  if (!subscription || !plan) return subscription
  subscription.planId = plan.id
  subscription.planName = plan.name
  subscription.free = plan.id === 'free'
  subscription.monthlyFee = Number(plan.monthlyPrice || 0)
  subscription.maxStudents = Number(plan.maxStudents ?? 0)
  subscription.maxTeachers = Number(plan.maxTeachers ?? 0)
  subscription.maxBranches = Number(plan.maxBranches ?? 0)
  applyPlanModules(subscription, plan)
  return subscription
}

export function moduleEnabled(subscription, key) {
  return Boolean(subscriptionModules(subscription)[key])
}

export function companyFeatureForRequest(path, method, query = {}) {
  if (path === '/branches' || path.startsWith('/branches/')) return 'branches'
  if (path === '/import' || path.startsWith('/import/')) return 'excel'
  if (path === '/telegram-account' || path.startsWith('/telegram-account/')) return 'telegramGroups'
  if (/^\/groups\/[^/]+\/(telegram-sync|telegram-group)$/.test(path)) return 'telegramGroups'
  if (path === '/students' || path.startsWith('/students/') || path === '/groups' || path.startsWith('/groups/')) return 'students'
  if (path === '/attendance' || path.startsWith('/attendance/')) {
    return query.source === 'face' ? 'faceAttendance' : 'attendance'
  }
  if (path === '/leads' || path.startsWith('/leads/')) return 'leads'
  if (path === '/payments' || path.startsWith('/payments/')) return 'finance'
  if (path === '/reports' || path.startsWith('/reports/')) return 'reports'
  if (path === '/users' || path.startsWith('/users/')) return 'team'
  if (path === '/certificates' || path.startsWith('/certificates/')) return 'certificates'
  if (path === '/student-store' || path.startsWith('/student-store/')) return 'educoin'
  if (path === '/teacher/payroll') return 'payroll'
  if (path === '/teacher/plans' || path.startsWith('/teacher/plans/')) return 'lessonPlans'
  if (path === '/teacher/plan-categories' || path.startsWith('/teacher/plan-categories/')) return 'lessonPlans'
  if (path === '/teacher/homework-image' || path.startsWith('/teacher/homework-image/')) return 'homework'
  if (/^\/teacher\/students\/[^/]+$/.test(path) || /^\/teacher\/students\/[^/]+\/photo$/.test(path)) return 'students'
  if (path === '/teacher/groups' || path.startsWith('/teacher/groups/')) {
    if (/^\/teacher\/groups\/[^/]+\/attendance$/.test(path)) return 'attendance'
    if (/^\/teacher\/groups\/[^/]+\/homework$/.test(path)) return 'homework'
    if (/^\/teacher\/groups\/[^/]+\/grades$/.test(path)) return 'grades'
    if (/^\/teacher\/groups\/[^/]+\/progress$/.test(path)) return 'lessonPlans'
    if (/^\/teacher\/groups\/[^/]+\/telegram-link$/.test(path)) return 'telegramGroups'
    if (/^\/teacher\/groups\/[^/]+\/materials(?:\/[^/]+)?$/.test(path)) return 'studentPortal'
    return 'students'
  }
  if (path === '/teacher/materials' || path.startsWith('/teacher/materials/')) {
    return 'studentPortal'
  }
  if (path === '/teacher/tests' || path.startsWith('/teacher/tests/') || path === '/test-categories' || path.startsWith('/test-categories/')) {
    return 'studentPortal'
  }
  if (path === '/overview') return null
  return null
}
