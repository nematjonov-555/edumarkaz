import { useEffect, useRef, useState } from 'react'
import { LuArrowRight, LuCalendarDays, LuCheck, LuDownload, LuHistory, LuMenu, LuMic, LuPlus, LuPaperclip, LuRefreshCw, LuRotateCcw, LuSend, LuSparkles, LuTrash2, LuUpload, LuVolume2, LuX } from 'react-icons/lu'
import { api, apiBlob } from '../lib/api.js'
import { useLanguage } from '../lib/language.jsx'

const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024
const ALLOWED_ATTACHMENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const AI_COMMAND_ALIASES = {
  '/qarzdorlar': { uz: '/qarzdorlar', ru: '/должники', en: '/debtors' },
  '/davomat': { uz: '/davomat', ru: '/посещаемость', en: '/attendance' },
  '/yangi test ': { uz: '/yangi test ', ru: '/новый тест ', en: '/new test ' },
  '/eslatma ': { uz: '/eslatma ', ru: '/напоминание ', en: '/reminder ' },
  '/dars reja ': { uz: '/dars reja ', ru: '/план урока ', en: '/lesson plan ' },
  '/brifing': { uz: '/brifing', ru: '/брифинг', en: '/briefing' },
  '/yordam': { uz: '/yordam', ru: '/помощь', en: '/help' }
}

function commandAlias(command, language) {
  return AI_COMMAND_ALIASES[command]?.[language] || command
}

function canonicalizeCommand(value, commands, language) {
  const text = String(value || '')
  const lower = text.toLocaleLowerCase()
  for (const command of commands) {
    const alias = commandAlias(command, language)
    if (lower === alias.trim().toLocaleLowerCase() || lower.startsWith(alias.toLocaleLowerCase())) {
      return `${command.trimEnd()}${text.slice(alias.trimEnd().length)}`
    }
  }
  return text
}

function todayKey() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tashkent',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())
  const value = (type) => parts.find((part) => part.type === type)?.value || ''
  return `${value('year')}-${value('month')}-${value('day')}`
}

function readFileAsAttachment(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result || '')
      const comma = text.indexOf(',')
      if (comma < 0) {
        reject(new Error('Faylni o‘qib bo‘lmadi.'))
        return
      }
      resolve({
        name: file.name,
        mimeType: file.type,
        data: text.slice(comma + 1),
        size: file.size
      })
    }
    reader.onerror = () => reject(new Error('Faylni o‘qib bo‘lmadi.'))
    reader.readAsDataURL(file)
  })
}

function MessageBubble({ message, onConfirm, onCancel, onUndo, onUpdateAction, messageIndex, actionBusy }) {
  const { t } = useLanguage()
  const isUser = message.role === 'user'
  const actions = message.actions?.length ? message.actions : (message.action ? [message.action] : [])
  const actionStatus = message.actionStatus || 'pending'
  const canUndo = Boolean(message.undoIds?.length) && actionStatus !== 'pending' && actionStatus !== 'cancelled'
  const editableFields = new Set(['title', 'text', 'description', 'note', 'topic', 'message', 'content', 'question', 'reason', 'reminderText'])
  const fieldLabels = {
    title: t('Sarlavha'),
    text: t('Matn'),
    description: t('Tavsif'),
    note: t('Izoh'),
    topic: t('Mavzu'),
    message: t('Xabar'),
    content: t('Matn'),
    question: t('Savol'),
    reason: t('Sabab'),
    reminderText: t('Eslatma matni')
  }
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
    <div className={`ai-message max-w-[92%] whitespace-pre-wrap rounded-[18px] px-3.5 py-3 text-[12.5px] leading-5 shadow-sm ${
        isUser
        ? 'ai-message-user rounded-br-md bg-gradient-to-r from-[#4278e8] to-[#615ce3] text-white'
          : message.error
          ? 'ai-message-error rounded-bl-md border border-red-400/20 bg-red-500/10 text-red-200'
          : 'ai-message-assistant rounded-bl-md border border-white/[0.06] bg-[#0e2a4f] text-slate-100'
      }`}>
        {message.attachmentName && (
          <p className={`mb-1 text-[10px] font-bold ${isUser ? 'text-blue-100' : 'text-slate-500'}`}>
            {t('Fayl')}: {message.attachmentName}
          </p>
        )}
        {message.content}
        {actions.length > 0 && (
          <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/80 p-3 text-slate-700">
            <p className="text-[11px] font-extrabold text-blue-900">
              {actions.length > 1 ? t('Bir nechta amal bajariladi') : actions[0].summary}
            </p>
            <div className="mt-2 space-y-2">
              {actions.map((action, actionIndex) => (
                <details key={`${action.method}-${action.path}-${actionIndex}`}>
                  <summary className="cursor-pointer text-[10px] font-bold text-blue-700">
                    {t('Yuboriladigan ma’lumot')} {actions.length > 1 ? `#${actionIndex + 1}` : ''}
                  </summary>
                  <pre className="mt-2 max-h-36 overflow-auto rounded-lg bg-white p-2 text-[9px] leading-4 text-slate-600">
                    {JSON.stringify(action.body, null, 2)}
                  </pre>
                  {actionStatus === 'pending' && Object.entries(action.body || {})
                    .filter(([field, value]) => editableFields.has(field) && typeof value === 'string')
                    .map(([field, value]) => (
                      <label key={field} className="mt-2 block text-[10px] font-bold text-slate-600">
                        {fieldLabels[field] || field}
                        <textarea
                          value={value}
                          maxLength={4000}
                          rows={2}
                          onChange={(event) => onUpdateAction(messageIndex, actionIndex, field, event.target.value)}
                          className="mt-1 w-full resize-y rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-medium text-slate-700 outline-none focus:border-blue-400"
                        />
                      </label>
                    ))}
                </details>
              ))}
            </div>
            {actionStatus === 'pending' && (
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={onConfirm} disabled={actionBusy} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[10px] font-extrabold text-white transition hover:bg-blue-700 disabled:opacity-50">
                  <LuCheck className="h-3 w-3" />{t('Tasdiqlash')}
                </button>
                <button type="button" onClick={onCancel} disabled={actionBusy} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">
                  {t('Bekor qilish')}
                </button>
              </div>
            )}
            {actionStatus === 'running' && <p className="mt-2 text-[10px] font-bold text-blue-700">{t('Amal bajarilmoqda...')}</p>}
            {actionStatus === 'done' && <p className="mt-2 text-[10px] font-bold text-emerald-700">{t('Amal bajarildi.')}</p>}
            {actionStatus === 'cancelled' && <p className="mt-2 text-[10px] font-bold text-slate-500">{t('Amal bekor qilindi.')}</p>}
            {actionStatus === 'failed' && <p className="mt-2 text-[10px] font-bold text-red-700">{message.actionError}</p>}
            {canUndo && (
              <div className="mt-2 border-t border-blue-100 pt-2">
                {message.undoStatus === 'done' ? (
                  <p className="text-[10px] font-bold text-emerald-700">{t('Amal orqaga qaytarildi.')}</p>
                ) : message.undoStatus === 'running' ? (
                  <p className="text-[10px] font-bold text-blue-700">{t('Orqaga qaytarilmoqda...')}</p>
                ) : (
                  <button type="button" onClick={onUndo} disabled={actionBusy} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">
                    <LuRotateCcw className="h-3 w-3" />{t('Orqaga qaytarish')}
                  </button>
                )}
                {message.undoStatus === 'failed' && <p className="mt-1 text-[10px] font-bold text-red-700">{message.undoError}</p>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

const BUTTON_POS_KEY = 'edumarkaz-ai-button-pos'

function readButtonPos() {
  try {
    const raw = window.localStorage.getItem(BUTTON_POS_KEY)
    if (!raw) return null
    const value = JSON.parse(raw)
    if (value && Number.isFinite(value.x) && Number.isFinite(value.y)) return { x: value.x, y: value.y }
  } catch {
    // Storage may be unavailable inside some embedded webviews.
  }
  return null
}

function saveButtonPos(position) {
  try {
    if (position) window.localStorage.setItem(BUTTON_POS_KEY, JSON.stringify(position))
    else window.localStorage.removeItem(BUTTON_POS_KEY)
  } catch {
    // Storage may be unavailable inside some embedded webviews.
  }
}

function clampValue(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function snapToNearestSide(position, width, height) {
  const maxX = Math.max(0, window.innerWidth - width)
  const maxY = Math.max(0, window.innerHeight - height)
  return {
    x: position.x + width / 2 <= window.innerWidth / 2 ? 0 : maxX,
    y: clampValue(position.y, 0, maxY)
  }
}

export default function AiAssistant({ endpoint, headers, extraBody, ready = true, cacheId = '', pageContext = '', display = 'launcher' }) {
  const { t, language } = useLanguage()
  const [open, setOpen] = useState(display === 'inline')
  const historyKey = `edumarkaz-ai-history-${endpoint}-${cacheId || 'default'}`
  const sessionsKey = `edumarkaz-ai-sessions-${endpoint}-${cacheId || 'default'}`
  const aiBase = endpoint.replace(/\/chat$/, '')
  const isPublic = endpoint === '/public/ai/chat'
  const actionsEnabled = endpoint === '/company/ai/chat' || endpoint === '/owner/ai/chat'
  const commandList = endpoint === '/company/ai/chat'
    ? ['/qarzdorlar', '/davomat', '/yangi test ', '/eslatma ', '/dars reja ', '/brifing', '/yordam']
    : isPublic
      ? ['/yordam']
      : ['/brifing', '/yordam']
  const commandOptions = commandList.map((value) => ({
    value,
    alias: commandAlias(value, language)
  }))
  const showCommands = true
  const historyInitData = extraBody?.initData || headers?.['x-telegram-init-data'] || ''
  const historyPhone = extraBody?.phone || ''
  const historyStudentId = extraBody?.studentId || headers?.['x-student-id'] || ''

  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(historyKey) || '[]')
      return Array.isArray(saved) ? saved.slice(-30) : []
    } catch {
      return []
    }
  })
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [attachment, setAttachment] = useState(null)
  const [attachmentError, setAttachmentError] = useState('')
  const [usage, setUsage] = useState(null)
  const [journalOpen, setJournalOpen] = useState(false)
  const [journal, setJournal] = useState([])
  const [journalBusy, setJournalBusy] = useState(false)
  const [journalError, setJournalError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSessionId, setActiveSessionId] = useState('')
  const [chatSessions, setChatSessions] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(sessionsKey) || '[]')
      return Array.isArray(saved) ? saved.slice(-30) : []
    } catch {
      return []
    }
  })
  const fileRef = useRef(null)
  const attachmentInputRef = useRef(null)
  const recognitionRef = useRef(null)
  const historyLoadedKeyRef = useRef('')
  const [buttonPos, setButtonPos] = useState(() => readButtonPos())
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const buttonRef = useRef(null)
  const posRef = useRef(buttonPos)
  const dragRef = useRef(null)
  const movedRef = useRef(false)

  useEffect(() => {
    posRef.current = buttonPos
  }, [buttonPos])

  useEffect(() => {
    if (!activeSessionId && messages.length) setActiveSessionId(`chat-${Date.now()}`)
  }, [activeSessionId, messages])

  useEffect(() => {
    try {
      window.localStorage.setItem(historyKey, JSON.stringify(messages.slice(-30)))
    } catch {
      // Chat history is optional when browser storage is unavailable.
    }
  }, [historyKey, messages])

  useEffect(() => {
    try {
      window.localStorage.setItem(sessionsKey, JSON.stringify(chatSessions.slice(-30)))
    } catch {
      // Chat sessions are optional when browser storage is unavailable.
    }
  }, [sessionsKey, chatSessions])

  useEffect(() => {
    if (!activeSessionId || !messages.length) return
    const firstUser = messages.find((message) => message.role === 'user')
    const title = String(firstUser?.content || messages[0]?.content || t('Yangi chat')).trim().slice(0, 42)
    setChatSessions((current) => {
      const next = current.filter((session) => session.id !== activeSessionId)
      return [{ id: activeSessionId, title: title || t('Yangi chat'), messages: messages.slice(-30), updatedAt: Date.now() }, ...next].slice(0, 30)
    })
  }, [activeSessionId, messages, t])

  useEffect(() => {
    if (!ready) return undefined
    const identity = [endpoint, cacheId, historyInitData, historyPhone, historyStudentId].join('|')
    if (historyLoadedKeyRef.current === identity) return undefined
    historyLoadedKeyRef.current = identity
    let cancelled = false
    api(`${aiBase}/history`, {
      method: 'POST',
      headers,
      body: { ...(extraBody || {}) }
    }).then((data) => {
      if (cancelled) return
      if (Array.isArray(data?.messages)) {
        setMessages(data.messages
          .filter((message) => message && (message.role === 'user' || message.role === 'assistant') && message.content)
          .slice(-30)
          .map((message) => ({ role: message.role, content: String(message.content) })))
      }
      if (data?.usage) setUsage(data.usage)
    }).catch(() => {
      historyLoadedKeyRef.current = ''
    })
    return () => {
      cancelled = true
    }
  }, [ready, endpoint, aiBase, cacheId, historyInitData, historyPhone, historyStudentId])

  useEffect(() => {
    const move = (event) => {
      const drag = dragRef.current
      if (!drag || event.pointerId !== drag.pointerId) return
      const dx = event.clientX - drag.startX
      const dy = event.clientY - drag.startY
      if (!movedRef.current && Math.hypot(dx, dy) < 5) return
      movedRef.current = true
      const rect = buttonRef.current?.getBoundingClientRect()
      const width = rect?.width || 64
      const height = rect?.height || 36
      const next = {
        x: clampValue(drag.originX + dx, 0, window.innerWidth - width),
        y: clampValue(drag.originY + dy, 0, window.innerHeight - height)
      }
      posRef.current = next
      setButtonPos(next)
    }
    const finish = (event) => {
      if (!dragRef.current || event.pointerId !== dragRef.current.pointerId) return
      dragRef.current = null
      if (movedRef.current) {
        const rect = buttonRef.current?.getBoundingClientRect()
        const next = snapToNearestSide(posRef.current, rect?.width || 64, rect?.height || 36)
        posRef.current = next
        setButtonPos(next)
        saveButtonPos(next)
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
  }, [])

  useEffect(() => {
    if (!buttonPos) return undefined
    const clampToViewport = () => {
      const rect = buttonRef.current?.getBoundingClientRect()
      const width = rect?.width || 64
      const height = rect?.height || 36
      const next = snapToNearestSide(positionOr(posRef.current), width, height)
      if (!posRef.current || next.x !== posRef.current.x || next.y !== posRef.current.y) {
        posRef.current = next
        setButtonPos(next)
        saveButtonPos(next)
      }
    }
    const positionOr = (value) => value || { x: 0, y: 0 }
    window.addEventListener('resize', clampToViewport)
    return () => window.removeEventListener('resize', clampToViewport)
  }, [buttonPos])

  useEffect(() => {
    if (!open) return
    const node = listRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [messages, open, busy])

  useEffect(() => {
    if (!open) return undefined
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    const node = inputRef.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.min(node.scrollHeight, window.innerHeight * 0.42)}px`
    node.style.overflowY = 'hidden'
  }, [input, open])

  if (!ready) return null

  const send = async (value) => {
    const visibleContent = String(value ?? input).trim()
    const content = canonicalizeCommand(visibleContent, commandList, language).trim()
    const sentAttachment = attachment
    if ((!content && !sentAttachment) || busy) return
    const displayContent = visibleContent || t('Yuborilgan faylni tahlil qiling.')
    const next = [...messages, {
      role: 'user',
      content: displayContent,
      ...(sentAttachment ? { attachmentName: sentAttachment.name } : {})
    }]
    setMessages(next)
    setInput('')
    setAttachment(null)
    setAttachmentError('')
    setBusy(true)
    try {
      const payload = {
        messages: next.slice(-30).map(({ role, content: messageContent }) => ({
          role,
          content: role === 'user' ? canonicalizeCommand(messageContent, commandList, language) : messageContent
        })),
        language,
        pageContext,
        ...(extraBody || {})
      }
      if (sentAttachment) {
        payload.attachment = {
          name: sentAttachment.name,
          mimeType: sentAttachment.mimeType,
          data: sentAttachment.data
        }
      }
      const data = await api(endpoint, {
        method: 'POST',
        headers,
        body: payload
      })
      if (data.usage) setUsage(data.usage)
      setMessages((current) => [...current, {
        role: 'assistant',
        content: data.reply || t('AI javob qaytarmadi.'),
        ...(data.action ? { action: data.action, actionStatus: 'pending' } : {}),
        ...(data.actions ? { actions: data.actions, actionStatus: 'pending' } : {})
      }])
    } catch (error) {
      setMessages((current) => [...current, {
        role: 'assistant',
        content: t(error.message || 'AI hozir javob bera olmadi. Keyinroq urinib ko‘ring.'),
        error: true
      }])
    } finally {
      setBusy(false)
    }
  }

  const updateActionText = (messageIndex, actionIndex, field, value) => {
    setMessages((current) => current.map((item, index) => {
      if (index !== messageIndex || item.actionStatus !== 'pending') return item
      const actions = item.actions?.length ? item.actions : (item.action ? [item.action] : [])
      const nextActions = actions.map((action, indexInActions) => indexInActions === actionIndex
        ? { ...action, body: { ...(action.body || {}), [field]: value } }
        : action)
      return item.actions?.length
        ? { ...item, actions: nextActions }
        : { ...item, action: nextActions[0] }
    }))
  }

  const confirmAction = async (messageIndex) => {
    const message = messages[messageIndex]
    const actions = message?.actions?.length ? message.actions : (message?.action ? [message.action] : [])
    if (!actions.length || message.actionStatus !== 'pending' || busy) return
    setMessages((current) => current.map((item, index) => index === messageIndex ? { ...item, actionStatus: 'running' } : item))
    setBusy(true)
    const failures = []
    const successes = []
    const undoIds = []
    try {
      for (const action of actions) {
        try {
          const result = await api(`${aiBase}/actions`, {
            method: 'POST',
            headers,
            body: { action, ...(extraBody || {}) }
          })
          successes.push(result?.message || action.summary)
          if (result?.undoId) undoIds.push(result.undoId)
        } catch (error) {
          failures.push(error.message || action.summary)
        }

      }
      setMessages((current) => current.map((item, index) => index === messageIndex ? {
        ...item,
        actionStatus: failures.length ? 'failed' : 'done',
        actionError: failures.join('\n'),
        undoIds: [...(item.undoIds || []), ...undoIds],
        content: successes.length ? `${item.content}\n\n${successes.join('\n')}` : item.content
      } : item))
    } catch (error) {
      setMessages((current) => current.map((item, index) => index === messageIndex ? {
        ...item,
        actionStatus: 'failed',
        actionError: error.message || 'Amal bajarilmadi.'
      } : item))
    } finally {
      setBusy(false)
    }
  }

  const cancelAction = (messageIndex) => {
    setMessages((current) => current.map((item, index) => (
      index === messageIndex && (item.action || item.actions) && item.actionStatus === 'pending'
        ? { ...item, actionStatus: 'cancelled' }
        : item
    )))
  }

  const undoMessageActions = async (messageIndex) => {
    const message = messages[messageIndex]
    const ids = message?.undoIds || []
    if (!ids.length || busy) return
    setMessages((current) => current.map((item, index) => index === messageIndex ? { ...item, undoStatus: 'running', undoError: '' } : item))
    setBusy(true)
    const errors = []
    let undone = 0
    try {
      for (const id of [...ids].reverse()) {
        try {
          await api(`${aiBase}/actions/${encodeURIComponent(id)}/undo`, {
            method: 'POST',
            headers,
            body: { ...(extraBody || {}) }
          })
          undone += 1
        } catch (error) {
          errors.push(error.message || 'Amalni orqaga qaytarib bo‘lmadi.')
        }
      }
      setMessages((current) => current.map((item, index) => index === messageIndex ? {
        ...item,
        undoStatus: errors.length ? 'failed' : 'done',
        undoError: errors.join('\n'),
        content: undone ? `${item.content}\n\n${t('Amal orqaga qaytarildi.')}` : item.content
      } : item))
    } finally {
      setBusy(false)
    }
  }

  const loadJournal = async () => {
    setJournalBusy(true)
    setJournalError('')
    try {
      const data = await api(`${aiBase}/actions`, { headers })
      setJournal(Array.isArray(data?.actions) ? data.actions : [])
    } catch (error) {
      setJournalError(error.message || t('Amallar tarixini yuklab bo‘lmadi.'))
    } finally {
      setJournalBusy(false)
    }
  }

  const toggleJournal = () => {
    if (busy) return
    const next = !journalOpen
    setJournalOpen(next)
    if (next) loadJournal()
  }

  const undoJournalAction = async (id) => {
    if (busy) return
    setBusy(true)
    setJournalError('')
    try {
      const data = await api(`${aiBase}/actions/${encodeURIComponent(id)}/undo`, {
        method: 'POST',
        headers,
        body: { ...(extraBody || {}) }
      })
      await loadJournal()
      setMessages((current) => [...current, { role: 'assistant', content: data?.message || t('Amal orqaga qaytarildi.') }])
    } catch (error) {
      setJournalError(error.message || t('Amalni orqaga qaytarib bo‘lmadi.'))
    } finally {
      setBusy(false)
    }
  }

  const chooseAttachment = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
      setAttachmentError(t('Faqat JPG, PNG, WEBP yoki PDF fayl yuklang.'))
      return
    }
    if (file.size > MAX_ATTACHMENT_SIZE) {
      setAttachmentError(t('Fayl hajmi 5 MB dan oshmasligi kerak.'))
      return
    }
    try {
      const next = await readFileAsAttachment(file)
      setAttachment(next)
      setAttachmentError('')
    } catch (error) {
      setAttachmentError(error.message || t('Faylni o‘qib bo‘lmadi.'))
    }
  }

  const quickPrompts = {
    uz: {
      public: ['Tariflar haqida aytib ber', 'Bepul sinovni qanday boshlayman?', 'EduNur nimalarga yordam beradi?'],
      app: ['Bugungi ish va to‘lov tavsiyasini ber', 'Qarzdor o‘quvchilarni top', 'Guruhga vazifa matnini tayyorla', 'Test uchun qisqa reja yoz', 'Guruhga eslatma matnini tayyorla']
    },
    ru: {
      public: ['Расскажи о тарифах', 'Как начать бесплатный пробный период?', 'Для чего нужен EduNur?'],
      app: ['Дай рекомендации по задачам и платежам на сегодня', 'Найди студентов с задолженностью', 'Подготовь текст домашнего задания', 'Составь краткий план теста', 'Подготовь текст напоминания для группы']
    },
    en: {
      public: ['Tell me about the plans', 'How do I start a free trial?', 'What can EduNur help me with?'],
      app: ['Give today’s work and payment recommendations', 'Find students with outstanding balances', 'Draft homework text for a group', 'Draft a short test plan', 'Draft a group reminder']
    }
  }
  const suggestions = (quickPrompts[language]?.[isPublic ? 'public' : 'app'] || quickPrompts.uz.app).map(t)

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setMessages((current) => [...current, { role: 'assistant', content: t('Brauzeringiz ovozli yozishni qo‘llab-quvvatlamaydi.'), error: true }])
      return
    }
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'
    recognition.interimResults = true
    recognition.continuous = false
    recognition.onstart = () => setListening(true)
    recognition.onend = () => {
      setListening(false)
      recognitionRef.current = null
    }
    recognition.onerror = () => {
      setListening(false)
      recognitionRef.current = null
    }
    recognition.onresult = (event) => {
      const text = Array.from(event.results).map((result) => result[0]?.transcript || '').join('').trim()
      if (text) setInput(text)
    }
    recognitionRef.current = recognition
    recognition.start()
  }

  const speakLastReply = () => {
    if (!window.speechSynthesis) return
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    const last = [...messages].reverse().find((message) => message.role === 'assistant' && !message.error)
    if (!last) return
    const utterance = new SpeechSynthesisUtterance(last.content)
    utterance.lang = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }

  const exportReport = async () => {
    if (busy || isPublic) return
    setBusy(true)
    try {
      const blob = await apiBlob(`${aiBase}/report`, {
        method: 'POST',
        headers,
        body: { language, ...(extraBody || {}) }
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `edumarkaz-ai-hisobot-${todayKey()}.xlsx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', content: error.message || t('Hisobotni yuklab bo‘lmadi.'), error: true }])
    } finally {
      setBusy(false)
    }
  }

  const showBriefing = async () => {
    if (busy || isPublic) return
    const cacheKey = `edumarkaz-ai-briefing-${endpoint}-${cacheId || 'default'}-${language}-${todayKey()}`
    try {
      const cached = window.localStorage.getItem(cacheKey)
      if (cached) {
        setMessages((current) => [...current, { role: 'assistant', content: cached }])
        return
      }
    } catch {
      // Cache is optional when browser storage is unavailable.
    }
    setBusy(true)
    try {
      const data = await api(`${aiBase}/briefing`, {
        method: 'POST',
        headers,
        body: { language, ...(extraBody || {}) }
      })
      if (data.usage) setUsage(data.usage)
      const text = data.briefing || data.reply || ''
      if (!text) {
        setMessages((current) => [...current, { role: 'assistant', content: t('AI hozir brifing tayyorlay olmadi.'), error: true }])
        return
      }
      try {
        window.localStorage.setItem(cacheKey, text)
      } catch {
        // Cache is optional when browser storage is unavailable.
      }
      setMessages((current) => [...current, {
        role: 'assistant',
        content: text,
        ...(data.action ? { action: data.action, actionStatus: 'pending' } : {}),
        ...(data.actions ? { actions: data.actions, actionStatus: 'pending' } : {})
      }])
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', content: error.message || t('AI hozir javob bera olmadi. Keyinroq urinib ko‘ring.'), error: true }])
    } finally {
      setBusy(false)
    }
  }

  const importExcel = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || busy || endpoint !== '/company/ai/chat') return
    setBusy(true)
    try {
      const body = new FormData()
      body.append('file', file)
      body.append('mode', 'all')
      body.append('sheet', '')
      const result = await api('/company/import/excel', { method: 'POST', body, isForm: true })
      setMessages((current) => [...current, { role: 'assistant', content: result?.message || t('Excel import jarayoni yakunlandi.') }])
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', content: error.message, error: true }])
    } finally {
      setBusy(false)
    }
  }

  const clearChat = async () => {
    if (busy) return
    setBusy(true)
    try {
      await api(`${aiBase}/history/clear`, {
        method: 'POST',
        headers,
        body: { ...(extraBody || {}) }
      })
      setMessages([])
      setInput('')
      setAttachment(null)
      setAttachmentError('')
      try {
        window.localStorage.removeItem(historyKey)
      } catch {
        // Chat history is optional when browser storage is unavailable.
      }
      if (window.speechSynthesis?.speaking) window.speechSynthesis.cancel()
      setSpeaking(false)
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', content: error.message || t('Chatni tozalab bo‘lmadi.'), error: true }])
    } finally {
      setBusy(false)
    }
  }

  const saveCurrentSession = () => {
    if (!messages.length) return
    const firstUser = messages.find((message) => message.role === 'user')
    const title = String(firstUser?.content || messages[0]?.content || t('Yangi chat')).trim().slice(0, 42)
    const id = activeSessionId || `chat-${Date.now()}`
    setActiveSessionId(id)
    setChatSessions((current) => {
      const next = current.filter((session) => session.id !== id)
      return [{ id, title: title || t('Yangi chat'), messages: messages.slice(-30), updatedAt: Date.now() }, ...next].slice(0, 30)
    })
  }

  const createNewChat = async () => {
    if (busy) return
    saveCurrentSession()
    setMessages([])
    setInput('')
    setAttachment(null)
    setAttachmentError('')
    setActiveSessionId(`chat-${Date.now()}`)
    setMenuOpen(false)
    try {
      await api(`${aiBase}/history/clear`, {
        method: 'POST',
        headers,
        body: { ...(extraBody || {}) }
      })
    } catch {
      // Local chat can still start a new session when server clearing fails.
    }
  }

  const openChatSession = (session) => {
    if (!session) return
    saveCurrentSession()
    setActiveSessionId(session.id)
    setMessages(Array.isArray(session.messages) ? session.messages.slice(-30) : [])
    setMenuOpen(false)
  }

  const deleteChatSession = (sessionId) => {
    setChatSessions((current) => current.filter((session) => session.id !== sessionId))
    if (activeSessionId === sessionId) {
      setMessages([])
      setActiveSessionId(`chat-${Date.now()}`)
    }
  }

  const slashQuery = input.startsWith('/') ? input.split(/\s/)[0].toLowerCase() : ''
  const filteredCommands = slashQuery
    ? commandOptions.filter((command) =>
      command.value.toLowerCase().startsWith(slashQuery) || command.alias.toLowerCase().startsWith(slashQuery)
    )
    : []

  return (
    <>
      {!open && display === 'launcher' && (
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('AI yordamchi')}
          className={`ai-launcher group fixed z-[1500] flex cursor-pointer items-center gap-1.5 px-2.5 py-2 text-xs font-extrabold transition-all duration-200 focus-visible:outline-none md:gap-2 md:px-3 md:py-2 md:text-sm ${isPublic ? 'bottom-6 right-6' : 'bottom-[calc(92px+env(safe-area-inset-bottom))] right-4 md:bottom-6 md:right-6'}`}
        >
          <span className="ai-launcher-icon grid h-7 w-7 shrink-0 place-items-center rounded-lg">
            <LuSparkles className="h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-[12deg] group-hover:scale-110" />
          </span>
          <span>{t('AI yordamchi')}</span>
          <LuArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>
      )}

      {!open && display === 'section' && (
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('AI yordamchi bilan boshlash')}
          className="group flex w-full items-center gap-2 rounded-xl border border-sky/20 bg-[#071122] px-3 py-2.5 text-left text-[10px] font-medium text-white/35 transition hover:border-sky/35 hover:text-white/70"
        >
          <span className="h-2 w-2 rounded-full bg-sky/80" />
          <span>{t('Savolingizni yozing...')}</span>
          <LuArrowRight className="ml-auto h-3.5 w-3.5 text-white/30 transition-transform group-hover:translate-x-0.5" />
        </button>
      )}

      {open && (
        <section className={display === 'inline'
          ? 'nur-ai-panel ai-inline-panel relative z-10 flex h-[620px] min-h-[520px] w-full flex-col overflow-hidden rounded-[26px] border border-cyan-300/10 bg-[#09182f]/95 shadow-2xl'
          : 'nur-ai-panel fixed inset-0 z-[1400] flex w-full flex-col overflow-hidden border-l border-cyan-300/10 bg-[#09182f]/95 shadow-[-24px_0_70px_rgba(2,8,23,0.48)] backdrop-blur-xl md:inset-y-0 md:left-auto md:w-[40vw] md:min-w-[360px] md:max-w-[620px]'}>
          <header className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0b1a33]/95 px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-cyan-200/20 bg-gradient-to-br from-blue-500/35 to-violet-500/30 shadow-[0_0_18px_rgba(56,189,248,0.18)]"><LuSparkles className="h-5 w-5 text-cyan-100" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold">{t('AI yordamchi')}</p>
                <p className="truncate text-[10px] font-semibold text-white/55">
                  {usage
                    ? `${t('Bugun')}: ${usage.requestsToday}/${usage.dailyLimit} · ${usage.totalTokensToday} ${t('token')}`
                    : t('Sayt va o‘quv savollari bo‘yicha')}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {display !== 'inline' && (
                <button
                  type="button"
                  onClick={() => setMenuOpen((current) => !current)}
                  aria-label={t('Chat menyusi')}
                  title={t('Chat menyusi')}
                  className={`grid h-8 w-8 place-items-center rounded-lg transition ${menuOpen ? 'bg-cyan-400/15 text-cyan-200' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
                >
                  <LuMenu className="h-4 w-4" />
                </button>
              )}
              {actionsEnabled && (
                <button
                  type="button"
                  onClick={toggleJournal}
                  disabled={busy}
                  aria-label={t('Amallar tarixi')}
                  title={t('Amallar tarixi')}
                  className={`grid h-8 w-8 place-items-center rounded-lg transition disabled:opacity-40 ${journalOpen ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
                >
                  <LuHistory className="h-4 w-4" />
                </button>
              )}
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearChat}
                  disabled={busy}
                  aria-label={t('Chatni tozalash')}
                  title={t('Chatni tozalash')}
                  className="grid h-8 w-8 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-red-300 disabled:opacity-40"
                >
                  <LuTrash2 className="h-4 w-4" />
                </button>
              )}
              {display !== 'inline' && (
                <button type="button" onClick={() => setOpen(false)} aria-label={t('Yopish')} className="grid h-8 w-8 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white">
                  <LuX className="h-4 w-4" />
                </button>
              )}
            </div>
          </header>

          {menuOpen && (
            <div className="ai-history-menu absolute inset-y-[61px] left-0 z-20 w-[min(300px,82vw)] border-r border-white/[0.08] bg-[#09182f]/98 px-3 py-3 shadow-2xl backdrop-blur-xl">
              <button
                type="button"
                onClick={createNewChat}
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-300/20 bg-gradient-to-r from-blue-600/30 to-violet-600/30 px-3 py-2.5 text-xs font-extrabold text-cyan-50 transition hover:border-cyan-300/40 hover:bg-white/[0.08] disabled:opacity-40"
              >
                <LuPlus className="h-4 w-4" />
                {t('Yangi chat')}
              </button>
              <div className="mt-3 flex items-center justify-between px-1">
                <p className="text-[10px] font-extrabold text-slate-400">{t('Oldingi chatlar')}</p>
                {chatSessions.length > 0 && (
                  <span className="text-[9px] font-bold text-slate-500">{chatSessions.length}</span>
                )}
              </div>
              <div className="no-scrollbar mt-2 max-h-[calc(100%-82px)] space-y-1 overflow-y-auto pr-1">
                {!chatSessions.length && (
                  <p className="rounded-xl border border-dashed border-white/[0.08] px-3 py-5 text-center text-[10px] font-semibold text-slate-500">
                    {t('Hozircha eski chatlar yo‘q.')}
                  </p>
                )}
                {chatSessions.map((session) => (
                  <div
                    key={session.id}
                    className={`group flex items-center gap-1 rounded-xl border px-2 py-1.5 transition ${activeSessionId === session.id ? 'border-cyan-300/20 bg-cyan-400/[0.08]' : 'border-transparent hover:border-white/[0.07] hover:bg-white/[0.05]'}`}
                  >
                    <button
                      type="button"
                      onClick={() => openChatSession(session)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-[11px] font-extrabold text-slate-100">{session.title}</p>
                      <p className="mt-0.5 text-[9px] font-semibold text-slate-500">
                        {session.messages?.length || 0} {t('xabar')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteChatSession(session.id)}
                      aria-label={t('Chatni o‘chirish')}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-500 opacity-100 transition hover:bg-red-500/10 hover:text-red-300 md:opacity-0 md:group-hover:opacity-100"
                    >
                      <LuTrash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {journalOpen ? (
            <div className="ai-journal no-scrollbar flex-1 overflow-y-auto bg-[#09182f] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-slate-200">{t('AI amallar tarixi')}</p>
                <button type="button" onClick={loadJournal} disabled={journalBusy} aria-label={t('Yangilash')} className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.055] text-slate-300 transition hover:border-cyan-300/30 hover:bg-cyan-400/10 hover:text-cyan-100 disabled:opacity-40">
                  <LuRefreshCw className={`h-3.5 w-3.5 ${journalBusy ? 'animate-spin' : ''}`} />
                </button>
              </div>
              {journalError && <p className="mb-2 rounded-lg border border-red-100 bg-red-50 p-2 text-[10px] font-bold text-red-700">{journalError}</p>}
              {journalBusy && !journal.length && <p className="text-[10px] font-semibold text-slate-500">{t('Yuklanmoqda...')}</p>}
              {!journalBusy && !journal.length && !journalError && (
                <p className="rounded-xl border border-dashed border-slate-200 bg-white p-3 text-center text-[10px] font-semibold text-slate-500">
                  {t('Hozircha AI amallari yo‘q.')}
                </p>
              )}
              <div className="space-y-2">
                {journal.map((entry) => (
                  <div key={entry.id} className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[11px] font-extrabold leading-4 text-slate-700">{entry.summary}</p>
                      <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${entry.undoneAt ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'}`}>
                        {entry.undoneAt ? t('Qaytarilgan') : t('Bajarilgan')}
                      </span>
                    </div>
                    <p className="mt-1 text-[9px] font-semibold text-slate-400">
                      {String(entry.createdAt || '').replace('T', ' ').slice(0, 16)} · {entry.changeCount} {t('o‘zgarish')}
                    </p>
                    {!entry.undoneAt && (
                      <button type="button" onClick={() => undoJournalAction(entry.id)} disabled={busy} className="mt-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40">
                        <LuRotateCcw className="h-3 w-3" />{t('Orqaga qaytarish')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div ref={listRef} className="ai-chat-list no-scrollbar relative flex-1 space-y-3 overflow-y-auto bg-[radial-gradient(circle_at_top_right,rgba(70,104,230,0.16),transparent_36%),linear-gradient(180deg,#09182f,#081426)] p-3">
                <MessageBubble message={{
                  role: 'assistant',
                  content: t('Salom! Men EduNur yordamchisiman. Saytdan foydalanishni tushuntiraman va o‘quv savollarida yordam beraman. Nima bilan yordam beray?')
                }} />
                {messages.map((message, index) => (
                  <MessageBubble
                    key={`${message.role}-${index}`}
                    message={message}
                    messageIndex={index}
                    actionBusy={busy}
                    onConfirm={() => confirmAction(index)}
                    onCancel={() => cancelAction(index)}
                    onUndo={() => undoMessageActions(index)}
                    onUpdateAction={updateActionText}
                  />
                ))}
                {busy && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3.5 py-3">
                      <span className="inline-flex gap-1">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.2s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.1s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500" />
                      </span>
                    </div>
                  </div>
                )}
                {!messages.length && !busy && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => send(suggestion)}
                        className="ai-suggestion rounded-full border border-cyan-300/15 bg-white/[0.07] px-2.5 py-1.5 text-[10.5px] font-bold text-cyan-50 backdrop-blur-md transition hover:border-cyan-300/30 hover:bg-white/[0.12]"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={(event) => { event.preventDefault(); send() }}
                className="ai-composer border-t border-white/[0.07] bg-[#0a1931]/95 p-2.5 backdrop-blur-xl"
              >
                {filteredCommands.length > 0 && (
                  <div className="ai-command-list no-scrollbar mb-2 max-h-36 overflow-y-auto rounded-xl border border-cyan-300/15 bg-[#0d1f3b] p-1 shadow-xl">
                    {filteredCommands.map((command) => (
                      <button
                        key={command.value}
                        type="button"
                        onClick={() => {
                          setInput(command.alias)
                          inputRef.current?.focus()
                        }}
                        className="flex w-full items-center rounded-lg px-2 py-1.5 text-left text-[10.5px] font-bold text-slate-200 transition hover:bg-cyan-400/10 hover:text-cyan-100"
                      >
                        {command.alias.trim()}
                      </button>
                    ))}
                  </div>
                )}

                {attachmentError && <p className="mb-1.5 text-[10px] font-bold text-red-600">{attachmentError}</p>}
                {attachment && (
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-cyan-300/15 bg-cyan-400/[0.08] px-2.5 py-1.5">
                    <p className="truncate text-[10px] font-bold text-cyan-100">{t('Fayl')}: {attachment.name}</p>
                    <button type="button" onClick={() => setAttachment(null)} aria-label={t('Faylni olib tashlash')} className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-blue-600 hover:bg-blue-100">
                      <LuX className="h-3 w-3" />
                    </button>
                  </div>
                )}

                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  {endpoint === '/company/ai/chat' && (
                    <>
                      <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={importExcel} />
                      <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.055] px-2 text-[10px] font-bold text-slate-300 transition hover:border-cyan-300/30 hover:bg-cyan-400/10 hover:text-cyan-100 disabled:opacity-40">
                        <LuUpload className="h-3.5 w-3.5" />{t('Excel import')}
                      </button>
                    </>
                  )}
                  {!isPublic && (
                    <>
                      <button type="button" onClick={exportReport} disabled={busy} className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.055] px-2 text-[10px] font-bold text-slate-300 transition hover:border-cyan-300/30 hover:bg-cyan-400/10 hover:text-cyan-100 disabled:opacity-40">
                        <LuDownload className="h-3.5 w-3.5" />{t('AI hisobot')}
                      </button>
                      <button type="button" onClick={showBriefing} disabled={busy} className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.055] px-2 text-[10px] font-bold text-slate-300 transition hover:border-cyan-300/30 hover:bg-cyan-400/10 hover:text-cyan-100 disabled:opacity-40">
                        <LuCalendarDays className="h-3.5 w-3.5" />{t('Kunlik brifing')}
                      </button>
                    </>
                  )}
                </div>

                <div className="flex items-end gap-2">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault()
                        send()
                      }
                    }}
                    rows={1}
                    maxLength={2000}
                    placeholder={t('Savolingizni yozing...')}
                    className="max-h-[42vh] min-h-[42px] flex-1 resize-none overflow-y-hidden rounded-xl border border-white/[0.08] bg-white/[0.055] px-3 py-2.5 text-xs font-medium text-white outline-none placeholder:text-slate-400 focus:border-cyan-300/35 focus:bg-white/[0.08]"
                  />
                  <input
                    ref={attachmentInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    onChange={chooseAttachment}
                  />
                  {showCommands && display !== 'inline' && (
                    <button
                      type="button"
                      onClick={() => {
                        setInput('/')
                        inputRef.current?.focus()
                      }}
                      aria-label={t('Tayyor buyruqlar')}
                      title={t('Tayyor buyruqlar')}
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border text-sm font-extrabold transition ${input.startsWith('/') ? 'border-cyan-300/30 bg-cyan-400/15 text-cyan-100' : 'border-white/[0.08] bg-white/[0.055] text-slate-300 hover:border-cyan-300/30 hover:bg-cyan-400/10 hover:text-cyan-100'}`}
                    >
                      /
                    </button>
                  )}
                  {display !== 'inline' && (
                    <button
                      type="button"
                      onClick={() => attachmentInputRef.current?.click()}
                      disabled={busy}
                      aria-label={t('Fayl yuklash')}
                      title={t('Fayl yuklash')}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.055] text-slate-300 transition hover:bg-white/[0.10] disabled:opacity-40"
                    >
                      <LuPaperclip className="h-4 w-4" />
                    </button>
                  )}
                  {display !== 'inline' && (
                    <button
                      type="button"
                      onClick={startListening}
                      disabled={busy}
                      aria-label={t('Ovoz bilan yozish')}
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[0.08] transition disabled:opacity-40 ${listening ? 'border-red-300/30 bg-red-500/15 text-red-300' : 'bg-white/[0.055] text-slate-300 hover:bg-white/[0.10]'}`}
                    >
                      <LuMic className="h-4 w-4" />
                    </button>
                  )}
                  {display !== 'inline' && messages.some((message) => message.role === 'assistant' && !message.error) && (
                    <button
                      type="button"
                      onClick={speakLastReply}
                      aria-label={t('Javobni tinglash')}
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[0.08] transition ${speaking ? 'border-cyan-300/30 bg-cyan-400/10 text-cyan-200' : 'bg-white/[0.055] text-slate-300 hover:bg-white/[0.10]'}`}
                    >
                      <LuVolume2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busy || (!input.trim() && !attachment)}
                    aria-label={t('Yuborish')}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-[0_8px_24px_rgba(37,99,235,0.28)] transition hover:brightness-110 disabled:opacity-40"
                  >
                    <LuSend className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      )}
    </>
  )
}
