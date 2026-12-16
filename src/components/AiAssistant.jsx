import { useEffect, useRef, useState } from 'react'
import { LuSend, LuSparkles, LuX } from 'react-icons/lu'
import { api } from '../lib/api.js'
import { useLanguage } from '../lib/language.jsx'

function MessageBubble({ message }) {
  const isUser = message.role === 'user'
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[86%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-5 ${
        isUser
          ? 'rounded-br-md bg-blue-600 text-white'
          : message.error
            ? 'rounded-bl-md border border-red-100 bg-red-50 text-red-700'
            : 'rounded-bl-md border border-slate-200 bg-white text-slate-700'
      }`}>
        {message.content}
      </div>
    </div>
  )
}

export default function AiAssistant({ endpoint, headers, extraBody, ready = true }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const listRef = useRef(null)
  const inputRef = useRef(null)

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
        body: { messages: next.slice(-12), ...(extraBody || {}) }
      })
      setMessages((current) => [...current, { role: 'assistant', content: data.reply }])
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

  const suggestions = [
    t('Sayt bo‘limlarini tushuntir'),
    t('Testni qanday boshlayman?'),
    t('Mavzuni tushuntirib ber')
  ]

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('AI yordamchi')}
          className="fixed bottom-[calc(92px+env(safe-area-inset-bottom))] right-4 z-[60] flex items-center gap-2 rounded-full bg-blue-600 px-4 py-3 text-xs font-extrabold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-700 active:scale-95 md:bottom-6"
        >
          <LuSparkles className="h-5 w-5" />
          <span className="hidden sm:inline">AI</span>
        </button>
      )}

      {open && (
        <section className="fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[70] flex max-h-[76dvh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:inset-x-auto sm:right-4 sm:w-[390px] md:bottom-6 md:max-h-[600px]">
          <header className="flex items-center justify-between gap-3 bg-[#0f172a] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600"><LuSparkles className="h-5 w-5" /></span>
              <div>
                <p className="text-sm font-extrabold">{t('AI yordamchi')}</p>
                <p className="text-[10px] font-semibold text-white/55">{t('Sayt va o‘quv savollari bo‘yicha')}</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={t('Yopish')} className="grid h-8 w-8 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white">
              <LuX className="h-4 w-4" />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3">
            <MessageBubble message={{
              role: 'assistant',
              content: t('Salom! Men EduNur yordamchisiman. Saytdan foydalanishni tushuntiraman va o‘quv savollarida yordam beraman. Nima bilan yordam beray?')
            }} />
            {messages.map((message, index) => <MessageBubble key={`${message.role}-${index}`} message={message} />)}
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
            className="flex items-end gap-2 border-t border-slate-200 bg-white p-2.5"
          >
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
              className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label={t('Yuborish')}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:opacity-40"
            >
              <LuSend className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}
    </>
  )
}
