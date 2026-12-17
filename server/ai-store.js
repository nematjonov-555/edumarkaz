import { mutateDatabase, readDatabase, newId } from './db.js'
import { tashkentParts } from './student-coins.js'

const MAX_HISTORY_MESSAGES = 40
const MAX_RETURNED_MESSAGES = 30
const MAX_HISTORY_CONTENT = 4000
const DEFAULT_DAILY_LIMIT = 300

function todayKey() {
  const parts = tashkentParts()
  return `${parts.year}-${parts.month}-${parts.day}`
}

function cleanStoredMessages(messages) {
  if (!Array.isArray(messages)) return []
  return messages
    .filter((message) => message && (message.role === 'user' || message.role === 'assistant'))
    .map((message) => ({
      role: message.role,
      content: String(message.content || '').trim().slice(0, MAX_HISTORY_CONTENT)
    }))
    .filter((message) => message.content)
    .slice(-MAX_HISTORY_MESSAGES)
}

export function aiDailyLimit() {
  const configured = Number(process.env.AI_DAILY_REQUEST_LIMIT)
  if (Number.isFinite(configured) && configured > 0) return Math.floor(configured)
  return DEFAULT_DAILY_LIMIT
}

function usageSummaryFromDb(db, identityKey, date = todayKey()) {
  const entry = (db.aiUsage || []).find((item) => item.identityKey === identityKey && item.date === date)
  return {
    requestsToday: Number(entry?.requests || 0),
    dailyLimit: aiDailyLimit(),
    promptTokensToday: Number(entry?.promptTokens || 0),
    outputTokensToday: Number(entry?.outputTokens || 0),
    totalTokensToday: Number(entry?.totalTokens || 0)
  }
}

function historyFromDb(db, identityKey) {
  const entry = (db.aiChatHistory || []).find((item) => item.identityKey === identityKey)
  if (!entry) return []
  return cleanStoredMessages(entry.messages).slice(-MAX_RETURNED_MESSAGES)
}

export async function getAiHistoryState(identityKey) {
  const db = await readDatabase()
  return {
    messages: historyFromDb(db, identityKey),
    usage: usageSummaryFromDb(db, identityKey)
  }
}

export async function saveAiHistory(identityKey, role, messages) {
  const cleaned = cleanStoredMessages(messages)
  if (!cleaned.length) return
  await mutateDatabase((db) => {
    db.aiChatHistory = db.aiChatHistory || []
    let entry = db.aiChatHistory.find((item) => item.identityKey === identityKey)
    const at = new Date().toISOString()
    if (!entry) {
      entry = {
        id: newId(),
        identityKey,
        role,
        messages: cleaned,
        createdAt: at,
        updatedAt: at
      }
      db.aiChatHistory.push(entry)
    } else {
      entry.role = role
      entry.messages = cleaned
      entry.updatedAt = at
    }
    if (db.aiChatHistory.length > 2000) {
      db.aiChatHistory = db.aiChatHistory.slice(-2000)
    }
  })
}

export async function clearAiHistory(identityKey) {
  await mutateDatabase((db) => {
    db.aiChatHistory = (db.aiChatHistory || []).filter((item) => item.identityKey !== identityKey)
  })
}

export async function checkAiDailyQuota(identityKey) {
  const db = await readDatabase()
  const limit = aiDailyLimit()
  const summary = usageSummaryFromDb(db, identityKey)
  if (summary.requestsToday >= limit) {
    const error = new Error(`Kunlik AI so‘rovlar limiti (${limit}) tugadi. Ertaga qayta urinib ko‘ring yoki administratorga murojaat qiling.`)
    error.status = 429
    error.code = 'AI_DAILY_LIMIT'
    throw error
  }
  return summary
}

export async function recordAiUsage({ identityKey, companyId = null, userId = null, role = '', usage = {} }) {
  const date = todayKey()
  const promptTokens = Math.max(0, Number(usage.promptTokenCount ?? usage.promptTokens ?? 0) || 0)
  const outputTokens = Math.max(0, Number(usage.candidatesTokenCount ?? usage.outputTokens ?? 0) || 0)
  const totalTokens = Math.max(0, Number(usage.totalTokenCount ?? usage.totalTokens ?? promptTokens + outputTokens) || 0)
  return mutateDatabase((db) => {
    db.aiUsage = db.aiUsage || []
    let entry = db.aiUsage.find((item) => item.identityKey === identityKey && item.date === date)
    const at = new Date().toISOString()
    if (!entry) {
      entry = {
        id: newId(),
        identityKey,
        companyId,
        userId,
        role,
        date,
        requests: 0,
        promptTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        createdAt: at,
        updatedAt: at
      }
      db.aiUsage.push(entry)
    }
    entry.companyId = companyId ?? entry.companyId ?? null
    entry.userId = userId ?? entry.userId ?? null
    entry.role = role || entry.role || ''
    entry.requests = Number(entry.requests || 0) + 1
    entry.promptTokens = Number(entry.promptTokens || 0) + promptTokens
    entry.outputTokens = Number(entry.outputTokens || 0) + outputTokens
    entry.totalTokens = Number(entry.totalTokens || 0) + totalTokens
    entry.updatedAt = at
    if (db.aiUsage.length > 10000) {
      db.aiUsage = db.aiUsage.slice(-10000)
    }
    return usageSummaryFromDb(db, identityKey, date)
  })
}

export async function getAiUsageOverview(db) {
  const date = todayKey()
  const entries = (db.aiUsage || []).filter((item) => item.date === date)
  return entries.reduce((summary, entry) => ({
    requestsToday: summary.requestsToday + Number(entry.requests || 0),
    promptTokensToday: summary.promptTokensToday + Number(entry.promptTokens || 0),
    outputTokensToday: summary.outputTokensToday + Number(entry.outputTokens || 0),
    totalTokensToday: summary.totalTokensToday + Number(entry.totalTokens || 0),
    activeUsers: summary.activeUsers + 1
  }), { requestsToday: 0, promptTokensToday: 0, outputTokensToday: 0, totalTokensToday: 0, activeUsers: 0 })
}

export { todayKey as aiTodayKey }
