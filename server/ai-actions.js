import { readDatabase, mutateDatabase, newId } from './db.js'
import { validateAssistantAction } from './ai-assistant.js'

const COMPANY_COLLECTIONS = [
  'users',
  'students',
  'groups',
  'branches',
  'leads',
  'payments',
  'attendance',
  'homeworkChecks',
  'grades',
  'teacherPlans',
  'testQuestions',
  'testAssignments',
  'testCategories',
  'certificates',
  'certificateTemplates',
  'studentNotifications',
  'parentSmsNotifications',
  'studentCoinTransactions',
  'studentPurchases',
  'studentCoinAwards',
  'studentAchievementAwards',
  'waitlist'
]

const OWNER_COLLECTIONS = [
  'companies',
  'users',
  'contactMessages',
  'learningCenterInquiries',
  'waitlist'
]

const TRACKED_CHANGE_LIMIT = 200
const UNDO_WINDOW_MS = 48 * 60 * 60 * 1000
const JOURNAL_KEEP = 800

function collectionSnapshot(collection, list, filter) {
  if (!Array.isArray(list)) return null
  const map = {}
  list.forEach((record, index) => {
    if (!record || typeof record !== 'object') return
    if (filter && !filter(record)) return
    const id = record.id ? String(record.id) : `${collection}#${index}`
    map[id] = JSON.parse(JSON.stringify(record))
  })
  return Object.keys(map).length ? map : null
}

export function snapshotScope(db, scope = {}) {
  const kind = scope.kind === 'owner' ? 'owner' : 'company'
  const companyId = String(scope.companyId || '')
  const snapshot = {}
  if (kind === 'company') {
    const companyMap = collectionSnapshot('companies', db.companies, (record) => record.id === companyId)
    if (companyMap) snapshot.companies = companyMap
    for (const collection of COMPANY_COLLECTIONS) {
      const map = collectionSnapshot(collection, db[collection], (record) => record.companyId === companyId)
      if (map) snapshot[collection] = map
    }
    return snapshot
  }
  for (const collection of OWNER_COLLECTIONS) {
    const map = collectionSnapshot(collection, db[collection])
    if (map) snapshot[collection] = map
  }
  snapshot.__settings__ = { settings: JSON.parse(JSON.stringify(db.settings || {})) }
  return snapshot
}

export function diffSnapshots(before, after) {
  const changes = []
  const collections = new Set([...Object.keys(before || {}), ...Object.keys(after || {})])
  for (const collection of collections) {
    const beforeMap = before?.[collection] || {}
    const afterMap = after?.[collection] || {}
    const ids = new Set([...Object.keys(beforeMap), ...Object.keys(afterMap)])
    for (const id of ids) {
      const beforeValue = beforeMap[id] ?? null
      const afterValue = afterMap[id] ?? null
      if (JSON.stringify(beforeValue) === JSON.stringify(afterValue)) continue
      changes.push({ collection, id, before: beforeValue, after: afterValue })
    }
  }
  return changes
}

export function applyUndoChanges(db, changes) {
  let applied = 0
  for (const change of changes || []) {
    if (!change || typeof change !== 'object') continue
    if (change.collection === '__settings__') {
      db.settings = change.before ? JSON.parse(JSON.stringify(change.before)) : (change.after || {})
      applied += 1
      continue
    }
    const collection = String(change.collection || '')
    if (!collection) continue
    if (!Array.isArray(db[collection])) db[collection] = []
    const list = db[collection]
    const index = list.findIndex((record) => record && String(record.id || '') === String(change.id))
    if (change.before === null || change.before === undefined) {
      if (index >= 0) {
        list.splice(index, 1)
        applied += 1
      }
    } else if (index >= 0) {
      list[index] = JSON.parse(JSON.stringify(change.before))
      applied += 1
    } else {
      list.push(JSON.parse(JSON.stringify(change.before)))
      applied += 1
    }
  }
  return applied
}

function publicJournalEntry(entry) {
  return {
    id: entry.id,
    role: entry.role,
    actorRole: entry.actorRole,
    companyId: entry.companyId || null,
    userId: entry.userId || null,
    summary: entry.summary,
    method: entry.method,
    path: entry.path,
    changeCount: Array.isArray(entry.changes) ? entry.changes.length : 0,
    createdAt: entry.createdAt,
    undoneAt: entry.undoneAt || null
  }
}

export async function executeAiAction({ req, role, actorRole, action, scope }) {
  const validated = validateAssistantAction(role, actorRole, action)
  if (!validated) {
    const error = new Error('Bu amal ruxsat etilmagan yoki kerakli ma’lumotlar to‘liq emas.')
    error.status = 403
    throw error
  }
  const beforeDb = await readDatabase()
  const before = snapshotScope(beforeDb, scope)
  const port = req.socket?.localPort || process.env.PORT || 4000
  const url = `http://127.0.0.1:${port}/api${validated.path}`
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' }
  if (req.headers?.authorization) headers.Authorization = req.headers.authorization
  let response
  try {
    response = await fetch(url, {
      method: validated.method,
      headers,
      body: validated.method === 'GET' || validated.method === 'HEAD' ? undefined : JSON.stringify(validated.body)
    })
  } catch (error) {
    const failure = new Error('Amalni bajarish uchun serverga ulanib bo‘lmadi.')
    failure.status = 502
    throw failure
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data?.error || 'Amalni bajarib bo‘lmadi.')
    error.status = response.status >= 400 && response.status < 500 ? response.status : 400
    throw error
  }
  const afterDb = await readDatabase()
  const after = snapshotScope(afterDb, scope)
  const changes = diffSnapshots(before, after)
  const journal = await mutateDatabase((db) => {
    db.aiActions = db.aiActions || []
    const entry = {
      id: newId(),
      role,
      actorRole,
      scopeKind: scope?.kind === 'owner' ? 'owner' : 'company',
      companyId: scope?.companyId || null,
      userId: scope?.userId || null,
      summary: validated.summary,
      method: validated.method,
      path: validated.path,
      changes: changes.slice(0, TRACKED_CHANGE_LIMIT),
      changesTruncated: changes.length > TRACKED_CHANGE_LIMIT,
      createdAt: new Date().toISOString(),
      undoneAt: null
    }
    db.aiActions.push(entry)
    if (db.aiActions.length > JOURNAL_KEEP) {
      db.aiActions = db.aiActions.slice(-JOURNAL_KEEP)
    }
    return entry
  })
  return {
    message: data?.message || validated.summary || 'Amal bajarildi.',
    result: data,
    undoId: journal.id,
    changeCount: changes.length
  }
}

export async function listAiActions({ kind = 'company', companyId = null, userId = null, canSeeAll = false }) {
  const db = await readDatabase()
  const normalizedKind = kind === 'owner' ? 'owner' : 'company'
  return (db.aiActions || [])
    .filter((entry) => entry.scopeKind === normalizedKind)
    .filter((entry) => normalizedKind === 'owner' || entry.companyId === companyId)
    .filter((entry) => canSeeAll || String(entry.userId || '') === String(userId || ''))
    .slice(-40)
    .reverse()
    .map(publicJournalEntry)
}

export async function undoAiAction({ id, kind = 'company', companyId = null, userId = null, canUndoAll = false, actorRole = '' }) {
  return mutateDatabase((db) => {
    const normalizedKind = kind === 'owner' ? 'owner' : 'company'
    const entry = (db.aiActions || []).find((item) =>
      item.id === id && item.scopeKind === normalizedKind &&
      (normalizedKind === 'owner' || item.companyId === companyId)
    )
    if (!entry) {
      const error = new Error('Amal jurnali yozuvi topilmadi.')
      error.status = 404
      throw error
    }
    if (entry.undoneAt) {
      const error = new Error('Bu amal allaqachon orqaga qaytarilgan.')
      error.status = 409
      throw error
    }
    if (!canUndoAll && String(entry.userId || '') !== String(userId || '')) {
      const error = new Error('Bu amalni faqat uni bajargan foydalanuvchi yoki rahbar qaytarishi mumkin.')
      error.status = 403
      throw error
    }
    const age = Date.now() - new Date(entry.createdAt).getTime()
    if (!Number.isFinite(age) || age > UNDO_WINDOW_MS) {
      const error = new Error('Amalni qaytarish muddati (48 soat) tugagan.')
      error.status = 409
      throw error
    }
    if (entry.changesTruncated) {
      const error = new Error('Bu amal juda ko‘p o‘zgarish qamragani uchun avtomatik qaytarilmaydi.')
      error.status = 409
      throw error
    }
    const applied = applyUndoChanges(db, entry.changes || [])
    entry.undoneAt = new Date().toISOString()
    entry.undoneBy = userId || null
    db.activity = db.activity || []
    db.activity.unshift({
      id: newId(),
      userId: userId || null,
      role: actorRole || entry.actorRole,
      action: 'ai-action-undone',
      detail: entry.summary,
      createdAt: entry.undoneAt
    })
    if (db.activity.length > 1000) db.activity = db.activity.slice(0, 1000)
    return {
      message: applied ? 'Amal orqaga qaytarildi.' : 'Amal o‘zgarishsiz qaytarildi.',
      applied,
      id: entry.id
    }
  })
}
