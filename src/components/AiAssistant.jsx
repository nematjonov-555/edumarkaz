import { useEffect, useRef, useState } from 'react'
import { LuCheck, LuDownload, LuMic, LuSend, LuSparkles, LuTrash2, LuUpload, LuVolume2, LuX } from 'react-icons/lu'
import { api, apiBlob } from '../lib/api.js'
import { useLanguage } from '../lib/language.jsx'

function MessageBubble({ message, onConfirm, onCancel, actionBusy }) {
  const { t } = useLanguage()
  const isUser = message.role === 'user'
  const actions = message.actions?.length ? message.actions : (message.action ? [message.action] : [])
  const actionStatus = message.actionStatus || 'pending'
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[94%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-5 ${
        isUser
          ? 'rounded-br-md bg-blue-600 text-white'
          : message.error
            ? 'rounded-bl-md border border-red-100 bg-red-50 text-red-700'
            : 'rounded-bl-md border border-slate-200 bg-white text-slate-700'
      }`}>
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

export default function AiAssistant({ endpoint, headers, extraBody, ready = true }) {
  const { t, language } = useLanguage()
  const [open, setOpen] = useState(false)
  const historyKey = `edumarkaz-ai-history-${endpoint}`
  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(historyKey) || '[]')
      return Array.isArray(saved) ? saved.slice(-20) : []
    } catch {
      return []
    }
  })
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const fileRef = useRef(null)
  const recognitionRef = useRef(null)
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
    try {
      window.localStorage.setItem(historyKey, JSON.stringify(messages.slice(-20)))
    } catch {
      // Chat history is optional when browser storage is unavailable.
    }
  }, [historyKey, messages])

  useEffect(() => {
    const move = (event) => {
      const drag = dragRef.current
      if (!drag || event.pointerId !== drag.pointerId) return
      const dx = event.clientX - drag.startX
      const dy = event.clientY - drag.startY
      if (!movedRef.current && Math.hypot(dx, dy) < 5) return
      movedRef.current = true
      const rect = buttonRef.current?.getBoundingClientRect()
      const width = rect?.width || 76
      const height = rect?.height || 44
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
        const next = snapToNearestSide(posRef.current, rect?.width || 76, rect?.height || 44)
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
      const width = rect?.width || 76
      const height = rect?.height || 44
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
    const content = String(value ?? input).trim()
    if (!content || busy) return
    const next = [...messages, { role: 'user', content }]
    setMessages(next)
    setInput('')
    setBusy(true)
    try {
      const data = await api(endpoint, {
        method: 'POST',
        headers,
        body: { messages: next.slice(-12), language, ...(extraBody || {}) }
      })
      setMessages((current) => [...current, {
        role: 'assistant',
        content: data.reply,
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

  const confirmAction = async (messageIndex) => {
    const message = messages[messageIndex]
    const actions = message?.actions?.length ? message.actions : (message?.action ? [message.action] : [])
    if (!actions.length || message.actionStatus !== 'pending' || busy) return
    setMessages((current) => current.map((item, index) => index === messageIndex ? { ...item, actionStatus: 'running' } : item))
    setBusy(true)
    const failures = []
    const successes = []
    try {
      for (const action of actions) {
        try {
          const result = await api(action.path, {
            method: action.method,
            body: action.body
          })
          successes.push(result?.message || action.summary)
        } catch (error) {
          failures.push(error.message || action.summary)
        }
      }
      setMessages((current) => current.map((item, index) => index === messageIndex ? {
        ...item,
        actionStatus: failures.length ? 'failed' : 'done',
        actionError: failures.join('\n'),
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
  const suggestions = (quickPrompts[language]?.[endpoint === '/public/ai/chat' ? 'public' : 'app'] || quickPrompts.uz.app).map(t)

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
    if (busy || endpoint !== '/company/ai/chat') return
    setBusy(true)
    try {
      const blob = await apiBlob('/company/reports/export')
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `edumarkaz-report-${new Date().toISOString().slice(0, 10)}.xlsx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', content: error.message, error: true }])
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

  const clearChat = () => {
    if (busy) return
    setMessages([])
    setInput('')
    try {
      window.localStorage.removeItem(historyKey)
    } catch {
      // Chat history is optional when browser storage is unavailable.
    }
    if (window.speechSynthesis?.speaking) window.speechSynthesis.cancel()
    setSpeaking(false)
  }

  return (
    <>
      {!open && (
        <button
          ref={buttonRef}
          type="button"
          onPointerDown={(event) => {
            if (event.button !== 0) return
            const rect = event.currentTarget.getBoundingClientRect()
            dragRef.current = {
              pointerId: event.pointerId,
              startX: event.clientX,
              startY: event.clientY,
              originX: posRef.current?.x ?? rect.left,
              originY: posRef.current?.y ?? rect.top
            }
            movedRef.current = false
            event.currentTarget.setPointerCapture?.(event.pointerId)
          }}
          onClick={() => {
            if (movedRef.current) {
              movedRef.current = false
              return
            }
            setOpen(true)
          }}
          aria-label={t('AI yordamchi')}
          style={buttonPos ? { left: `${buttonPos.x}px`, top: `${buttonPos.y}px`, right: 'auto', bottom: 'auto' } : undefined}
          className={`fixed z-[80] flex touch-none cursor-grab items-center gap-2 rounded-full bg-blue-600 px-4 py-3 text-xs font-extrabold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-700 active:cursor-grabbing active:scale-95 ${endpoint === '/public/ai/chat' ? 'bottom-6 right-20' : 'bottom-[calc(92px+env(safe-area-inset-bottom))] right-4 md:bottom-6'}`}
        >
          <LuSparkles className="h-5 w-5" />
          <span className="hidden sm:inline">AI</span>
        </button>
      )}

      {open && (
        <section className="fixed inset-y-0 right-0 z-[70] flex w-full flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl sm:w-[25vw] sm:min-w-[340px]">
          <header className="flex items-center justify-between gap-3 bg-[#0f172a] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600"><LuSparkles className="h-5 w-5" /></span>
              <div>
                <p className="text-sm font-extrabold">{t('AI yordamchi')}</p>
                <p className="text-[10px] font-semibold text-white/55">{t('Sayt va o‘quv savollari bo‘yicha')}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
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
              <button type="button" onClick={() => setOpen(false)} aria-label={t('Yopish')} className="grid h-8 w-8 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white">
                <LuX className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3">
            <MessageBubble message={{
              role: 'assistant',
              content: t('Salom! Men EduNur yordamchisiman. Saytdan foydalanishni tushuntiraman va o‘quv savollarida yordam beraman. Nima bilan yordam beray?')
            }} />
            {messages.map((message, index) => (
              <MessageBubble
                key={`${message.role}-${index}`}
                message={message}
                actionBusy={busy}
                onConfirm={() => confirmAction(index)}
                onCancel={() => cancelAction(index)}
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
                    className="rounded-full border border-blue-100 bg-white px-2.5 py-1.5 text-[10.5px] font-bold text-blue-700 transition hover:bg-blue-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(event) => { event.preventDefault(); send() }}
            className="border-t border-slate-200 bg-white p-2.5"
          >
            {endpoint === '/company/ai/chat' && (
              <div className="mb-2 flex items-center gap-1.5">
                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={importExcel} />
                <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40">
                  <LuUpload className="h-3.5 w-3.5" />{t('Excel import')}
                </button>
                <button type="button" onClick={exportReport} disabled={busy} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40">
                  <LuDownload className="h-3.5 w-3.5" />{t('Hisobot yuklash')}
                </button>
              </div>
            )}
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
                className="max-h-[42vh] min-h-[42px] flex-1 resize-none overflow-y-hidden rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
              />
              <button
                type="button"
                onClick={startListening}
                disabled={busy}
                aria-label={t('Ovoz bilan yozish')}
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 transition disabled:opacity-40 ${listening ? 'border-red-200 bg-red-50 text-red-600' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
              >
                <LuMic className="h-4 w-4" />
              </button>
              {messages.some((message) => message.role === 'assistant' && !message.error) && (
                <button
                  type="button"
                  onClick={speakLastReply}
                  aria-label={t('Javobni tinglash')}
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 transition ${speaking ? 'border-blue-200 bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                >
                  <LuVolume2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label={t('Yuborish')}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:opacity-40"
              >
                <LuSend className="h-4 w-4" />
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  )
}
