import { readDatabase } from './db.js'
import { briefingPrompt, normalizeAiLanguage, processAiChat, reportPrompt } from './ai-assistant.js'
import { aiTodayKey, clearAiHistory, getAiHistoryState } from './ai-store.js'
import { buildAiReportWorkbook } from './ai-report.js'

function usageFields(req) {
  return {
    language: normalizeAiLanguage(req.body?.language),
    messages: req.body?.messages,
    attachment: req.body?.attachment
  }
}

function requestMeta(req, resolved) {
  const rawPage = typeof req.body?.pageContext === 'string' ? req.body.pageContext : ''
  const pageContext = rawPage
    .split(/[?#]/, 1)[0]
    .replace(/[^a-zA-Z0-9/_-]/g, '')
    .slice(0, 120)
  return {
    role: resolved.role,
    actorRole: resolved.actorRole || '',
    identityKey: resolved.identityKey,
    context: [
      resolved.context || '',
      pageContext ? `Joriy interfeys sahifasi (faqat navigatsiya uchun): ${pageContext}` : ''
    ].filter(Boolean).join('\n'),
    companyId: resolved.companyId ?? resolved.company?.id ?? req.company?.id ?? null,
    userId: resolved.userId ?? req.user?.id ?? null
  }
}

export function aiChatHandler(resolver) {
  return async (req, res, next) => {
    try {
      const resolved = await resolver(req)
      const fields = usageFields(req)
      const result = await processAiChat({
        ...requestMeta(req, resolved),
        messages: fields.messages,
        attachment: fields.attachment,
        language: fields.language
      })
      res.json(result)
    } catch (error) {
      next(error)
    }
  }
}

export function aiHistoryHandler(resolver) {
  return async (req, res, next) => {
    try {
      const resolved = await resolver(req)
      res.json(await getAiHistoryState(resolved.identityKey))
    } catch (error) {
      next(error)
    }
  }
}

export function aiHistoryClearHandler(resolver) {
  return async (req, res, next) => {
    try {
      const resolved = await resolver(req)
      await clearAiHistory(resolved.identityKey)
      res.json({ message: 'AI suhbat tarixi tozalandi.' })
    } catch (error) {
      next(error)
    }
  }
}

export function aiBriefingHandler(resolver) {
  return async (req, res, next) => {
    try {
      const resolved = await resolver(req)
      const language = normalizeAiLanguage(req.body?.language)
      const prompt = briefingPrompt(resolved.role, resolved.actorRole || '')
      const result = await processAiChat({
        ...requestMeta(req, resolved),
        messages: [{ role: 'user', content: prompt }],
        language,
        persistHistory: false
      })
      res.json({ ...result, briefing: result.reply })
    } catch (error) {
      next(error)
    }
  }
}

export function aiReportHandler(resolver) {
  return async (req, res, next) => {
    try {
      const resolved = await resolver(req)
      const language = normalizeAiLanguage(req.body?.language)
      const prompt = reportPrompt(resolved.role, resolved.actorRole || '')
      const result = await processAiChat({
        ...requestMeta(req, resolved),
        messages: [{ role: 'user', content: prompt }],
        language,
        persistHistory: false
      })
      const db = resolved.db || req.db || await readDatabase()
      const workbook = buildAiReportWorkbook({
        role: resolved.role,
        actorRole: resolved.actorRole || '',
        db,
        company: resolved.company || req.company || null,
        student: resolved.student || req.student || null,
        user: resolved.user || req.user || null,
        reply: result.reply,
        messages: [{ role: 'user', content: prompt }],
        language
      })
      const filename = `ai-hisobot-${aiTodayKey()}.xlsx`
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      res.send(workbook)
    } catch (error) {
      next(error)
    }
  }
}
