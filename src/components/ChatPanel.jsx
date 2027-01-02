import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  LuArrowLeft, LuGraduationCap, LuMessageCircle, LuRefreshCw, LuSearch, LuSend, LuUsers
} from 'react-icons/lu'
import { api, apiBlob } from '../lib/api.js'
import { initials } from '../lib/format.js'
import { useLanguage } from '../lib/language.jsx'
import { Spinner } from './ui.jsx'

function photoKey(role, id, photo) {
  return photo ? `${role}:${id}:${photo}` : ''
}

function ChatAvatar({ person, src, onLoadPhoto, className = 'h-10 w-10', textClassName = 'text-xs' }) {
  const role = person?.role || ''
  const id = person?.id || ''
  const photo = person?.profilePhoto || ''
  useEffect(() => {
    if (role && id && photo && !src) onLoadPhoto?.(role, id, photo)
  }, [role, id, photo, src, onLoadPhoto])

  if (src) {
    return <img src={src} alt={person?.fullName || ''} className={`${className} shrink-0 rounded-full object-cover`} />
  }
  return (
    <span className={`grid ${className} shrink-0 place-items-center rounded-full bg-blue-50 font-extrabold text-blue-700 ${textClassName}`} aria-label={person?.fullName || ''}>
      {initials(person?.fullName || '')}
    </span>
  )
}

function contactPreview(contact, t) {
  if (!contact?.lastMessage) return t('Hali xabarlar yo‘q')
  const prefix = contact.lastMessage.fromMe ? `${t('Siz')}: ` : ''
  return `${prefix}${contact.lastMessage.text || ''}`.replace(/\s+/g, ' ')
}

function formatListTime(value, language) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const locale = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'
  const now = new Date()
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })
}

function formatMessageTime(value, language) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const locale = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'
  return `${date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })} ${date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}`
}

export default function ChatPanel({ basePath = '/company', headers, own }) {
  const { language, t } = useLanguage()
  const [contacts, setContacts] = useState([])
  const [contactsLoading, setContactsLoading] = useState(true)
  const [contactsError, setContactsError] = useState('')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const [thread, setThread] = useState(null)
  const [threadLoading, setThreadLoading] = useState(false)
  const [threadError, setThreadError] = useState('')
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [photos, setPhotos] = useState({})
  const selectedRef = useRef(null)
  const threadRequestRef = useRef(0)
  const threadScrollRef = useRef(null)
  const mountedRef = useRef(false)
  const loadingPhotosRef = useRef(new Set())
  const photoUrlsRef = useRef(new Map())

  const request = useCallback((path, options = {}) => {
    const mergedHeaders = headers ? { ...headers, ...(options.headers || {}) } : options.headers
    return api(`${basePath}${path}`, { ...options, headers: mergedHeaders })
  }, [basePath, headers])

  const requestBlob = useCallback((path) => {
    return apiBlob(`${basePath}${path}`, headers ? { headers } : {})
  }, [basePath, headers])

  useEffect(() => {
    mountedRef.current = true
    const photoUrls = photoUrlsRef.current
    return () => {
      mountedRef.current = false
      for (const url of photoUrls.values()) URL.revokeObjectURL(url)
      photoUrls.clear()
    }
  }, [])

  const loadPhoto = useCallback((role, id, photo) => {
    const key = photoKey(role, id, photo)
    if (!key || photoUrlsRef.current.has(key) || loadingPhotosRef.current.has(key)) return
    loadingPhotosRef.current.add(key)
    requestBlob(`/photo/${encodeURIComponent(role)}/${encodeURIComponent(id)}?v=${encodeURIComponent(photo)}`)
      .then((blob) => {
        if (!mountedRef.current) return
        const url = URL.createObjectURL(blob)
        photoUrlsRef.current.set(key, url)
        setPhotos((current) => ({ ...current, [key]: url }))
      })
      .catch(() => {})
      .finally(() => loadingPhotosRef.current.delete(key))
  }, [requestBlob])

  const loadContacts = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setContactsLoading(true)
    try {
      const result = await request('/chat/contacts')
      if (!mountedRef.current) return
      setContacts(Array.isArray(result?.contacts) ? result.contacts : [])
      setContactsError('')
    } catch (error) {
      if (mountedRef.current && !silent) setContactsError(error?.message || t('Kontaktlarni yuklab bo‘lmadi.'))
    } finally {
      if (mountedRef.current && !silent) setContactsLoading(false)
    }
  }, [request, t])

  const loadThread = useCallback(async (target, { silent = false } = {}) => {
    if (!target) return
    const requestId = ++threadRequestRef.current
    if (!silent) {
      setThreadLoading(true)
      setThreadError('')
    }
    try {
      const result = await request(`/chat/messages?peerRole=${encodeURIComponent(target.role)}&peerId=${encodeURIComponent(target.id)}`)
      if (!mountedRef.current || threadRequestRef.current !== requestId) return
      const current = selectedRef.current
      if (!current || current.role !== target.role || current.id !== target.id) return
      setThread(result)
      setThreadError('')
      setContacts((list) => list.map((entry) =>
        entry.role === target.role && entry.id === target.id ? { ...entry, unreadCount: 0 } : entry
      ))
    } catch (error) {
      if (!mountedRef.current || threadRequestRef.current !== requestId) return
      if (!silent) setThreadError(error?.message || t('Xabarlarni yuklab bo‘lmadi.'))
    } finally {
      if (mountedRef.current && !silent && threadRequestRef.current === requestId) setThreadLoading(false)
    }
  }, [request, t])

  useEffect(() => {
    loadContacts()
    const timer = setInterval(() => {
      if (!document.hidden) loadContacts({ silent: true })
    }, 5000)
    const onVisibility = () => {
      if (!document.hidden) loadContacts({ silent: true })
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [loadContacts])

  useEffect(() => {
    if (!selected) return undefined
    let cancelled = false
    setThread(null)
    setThreadError('')
    setThreadLoading(true)
    loadThread(selected)
    const timer = setInterval(() => {
      if (!document.hidden && !cancelled) loadThread(selected, { silent: true })
    }, 3000)
    const onVisibility = () => {
      if (!document.hidden && !cancelled) loadThread(selected, { silent: true })
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [selected?.role, selected?.id, loadThread])

  const selectContact = (contact) => {
    const next = { role: contact.role, id: contact.id }
    selectedRef.current = next
    setSelected(next)
    setText('')
    setSendError('')
    setThread(null)
    setThreadError('')
    setThreadLoading(true)
    setContacts((list) => list.map((entry) =>
      entry.role === contact.role && entry.id === contact.id ? { ...entry, unreadCount: 0 } : entry
    ))
  }

  const clearSelected = () => {
    selectedRef.current = null
    threadRequestRef.current += 1
    setSelected(null)
    setThread(null)
    setThreadLoading(false)
    setThreadError('')
    setSendError('')
    setText('')
  }

  const filteredContacts = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return contacts
    return contacts.filter((contact) => {
      const haystack = `${contact.fullName || ''} ${(contact.groupNames || []).join(' ')}`.toLowerCase()
      return haystack.includes(term)
    })
  }, [contacts, query])

  const totalUnread = useMemo(() => contacts.reduce((sum, contact) => sum + Number(contact.unreadCount || 0), 0), [contacts])
  const selectedContact = useMemo(
    () => contacts.find((contact) => contact.role === selected?.role && contact.id === selected?.id) || null,
    [contacts, selected?.role, selected?.id]
  )
  const peer = useMemo(() => {
    if (!selected) return null
    const fallback = {
      id: selected.id,
      role: selected.role,
      relation: selected.role === 'teacher' ? 'teacher' : own?.role === 'teacher' ? 'student' : 'classmate',
      fullName: '',
      profilePhoto: '',
      groupNames: []
    }
    return { ...fallback, ...(selectedContact || {}), ...(thread?.peer || {}) }
  }, [selected, selectedContact, thread?.peer, own?.role])

  const messages = thread?.messages || []
  const lastMessageId = messages[messages.length - 1]?.id || ''

  useEffect(() => {
    const element = threadScrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [selected?.role, selected?.id, lastMessageId])

  const relationLabel = (relation) => {
    if (relation === 'teacher') return t('O‘qituvchi')
    if (relation === 'student') return t('O‘quvchi')
    return t('Guruhdosh')
  }

  const sendMessage = async (event) => {
    event?.preventDefault()
    const target = selectedRef.current
    const value = text.trim()
    if (!target || !value || sending || !thread) return
    setSending(true)
    setSendError('')
    try {
      const result = await request('/chat/messages', {
        method: 'POST',
        body: { toRole: target.role, toId: target.id, text: value }
      })
      if (!mountedRef.current) return
      const current = selectedRef.current
      if (!current || current.role !== target.role || current.id !== target.id) return
      if (result?.chatMessage) {
        setThread((previous) => ({
          ...(previous || { peer }),
          messages: [...(previous?.messages || []), result.chatMessage]
        }))
      }
      setText('')
      loadContacts({ silent: true })
    } catch (error) {
      if (!mountedRef.current) return
      const message = error?.message || t('Xabar yuborilmadi.')
      setSendError(message)
      toast.error(message)
    } finally {
      if (mountedRef.current) setSending(false)
    }
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      sendMessage()
    }
  }

  const hint = own?.role === 'teacher'
    ? t('Siz faqat o‘z guruhlaringizdagi o‘quvchilar bilan yozishishingiz mumkin.')
    : t('Siz faqat o‘z o‘qituvchingiz va bir guruhdagi o‘quvchilar bilan yozishishingiz mumkin.')

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="grid h-[calc(100dvh-250px)] min-h-[440px] max-h-[720px] lg:h-[680px] lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className={`${selected ? 'hidden' : 'flex'} min-h-0 flex-col border-r border-slate-100 lg:flex`}>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600"><LuMessageCircle className="h-4 w-4" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-black text-slate-900">{t('Chat')}</p>
                <p className="truncate text-[11px] font-semibold text-slate-400">{own?.role === 'teacher' ? t('Guruhlaringiz o‘quvchilari') : t('O‘qituvchilar va guruhdoshlar')}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {totalUnread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-blue-600 px-1.5 text-[10px] font-black text-white">{totalUnread}</span>}
              <button type="button" onClick={() => loadContacts()} aria-label={t('Kontaktlarni yangilash')} title={t('Kontaktlarni yangilash')} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800">
                <LuRefreshCw className={`h-4 w-4 ${contactsLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
          <div className="border-b border-slate-100 p-3">
            <label className="relative block">
              <span className="sr-only">{t('Kontakt qidirish')}</span>
              <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Ism yoki guruh bo‘yicha qidirish')} className="input h-10 pl-9 text-xs" />
            </label>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {contactsLoading && !contacts.length ? (
              <div className="flex h-full items-center justify-center gap-2 py-10 text-sm font-semibold text-slate-400"><Spinner className="h-4 w-4" />{t('Kontaktlar yuklanmoqda...')}</div>
            ) : contactsError && !contacts.length ? (
              <div className="p-5 text-center">
                <p role="alert" className="text-sm font-semibold text-red-600">{contactsError}</p>
                <button type="button" onClick={() => loadContacts()} className="btn-light mt-3 inline-flex text-xs">{t('Qayta urinish')}</button>
              </div>
            ) : !filteredContacts.length ? (
              <div className="p-6 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">{query.trim() ? <LuSearch className="h-5 w-5" /> : <LuUsers className="h-5 w-5" />}</span>
                <p className="mt-3 text-sm font-extrabold text-slate-700">{query.trim() ? t('Kontakt topilmadi') : t('Kontaktlar yo‘q')}</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">{query.trim() ? t('Boshqa ism yoki guruh nomini sinab ko‘ring.') : hint}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {filteredContacts.map((contact) => {
                  const isActive = selected?.role === contact.role && selected?.id === contact.id
                  const src = photos[photoKey(contact.role, contact.id, contact.profilePhoto)]
                  const groupText = (contact.groupNames || []).join(', ')
                  return (
                    <button type="button" key={`${contact.role}:${contact.id}`} onClick={() => selectContact(contact)} className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${isActive ? 'bg-blue-50/70' : 'hover:bg-slate-50'}`}>
                      <ChatAvatar person={contact} src={src} onLoadPhoto={loadPhoto} className="h-11 w-11" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-extrabold text-slate-900">{contact.fullName || t('Foydalanuvchi')}</p>
                          {contact.lastMessage?.createdAt && <span className="ml-auto shrink-0 text-[10px] font-semibold text-slate-400">{formatListTime(contact.lastMessage.createdAt, language)}</span>}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] font-bold text-blue-600/80">
                          {relationLabel(contact.relation)}{groupText ? ` · ${groupText}` : ''}
                        </p>
                        <div className="mt-0.5 flex items-center gap-2">
                          <p className={`min-w-0 flex-1 truncate text-xs ${contact.unreadCount ? 'font-bold text-slate-700' : 'text-slate-400'}`}>{contactPreview(contact, t)}</p>
                          {contact.unreadCount > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-blue-600 px-1.5 text-[10px] font-black text-white">{contact.unreadCount}</span>}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </aside>

        <section className={`${selected ? 'flex' : 'hidden'} min-h-0 flex-col lg:flex`}>
          {!selected ? (
            <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50/70 via-white to-emerald-50/30 p-4 sm:p-8">
              <span className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-blue-100/40 blur-3xl" aria-hidden="true" />
              <div className="relative w-full max-w-xl rounded-3xl border border-slate-200/80 bg-white/95 p-5 text-center shadow-sm sm:p-8">
                <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <LuMessageCircle className="h-7 w-7" aria-hidden="true" />
                  <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-base font-black text-slate-900">{t('Kontaktni tanlang')}</h2>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
                  {contactsLoading && !contacts.length
                    ? t('Kontaktlar yuklanmoqda...')
                    : contacts.length
                      ? t('Suhbatni boshlash uchun chapdagi kontaktni tanlang yoki quyidagi tezkor kontaktlardan birini bosing.')
                      : hint}
                </p>
                {contacts.length > 0 && (
                  <>
                    <div className="mt-5 grid grid-cols-2 gap-2 text-left">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[10px] font-semibold text-slate-400">{t('Mavjud kontaktlar')}</p>
                        <p className="mt-1 text-lg font-extrabold text-slate-800">{contacts.length}</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[10px] font-semibold text-slate-400">{t('O‘qilmagan xabarlar')}</p>
                        <p className="mt-1 text-lg font-extrabold text-slate-800">{totalUnread}</p>
                      </div>
                    </div>
                    {filteredContacts.length > 0 && (
                      <div className="mt-5">
                        <p className="mb-2 text-left text-[10px] font-extrabold text-slate-500">{t('Tezkor tanlash')}</p>
                        <div className="grid gap-2 sm:grid-cols-3">
                          {filteredContacts.slice(0, 3).map((contact) => (
                            <button
                              key={`${contact.role}:${contact.id}`}
                              type="button"
                              onClick={() => selectContact(contact)}
                              aria-label={`${t('Chat')}: ${contact.fullName || t('Foydalanuvchi')}`}
                              className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-2.5 py-2 text-left transition hover:border-emerald-200 hover:bg-emerald-50/50"
                            >
                              <ChatAvatar
                                person={contact}
                                src={photos[photoKey(contact.role, contact.id, contact.profilePhoto)]}
                                onLoadPhoto={loadPhoto}
                                className="h-8 w-8"
                                textClassName="text-[9px]"
                              />
                              <span className="min-w-0 flex-1 truncate text-[10px] font-bold text-slate-700">{contact.fullName || t('Foydalanuvchi')}</span>
                              {contact.unreadCount > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-emerald-600 px-1 text-[9px] font-extrabold text-white">{contact.unreadCount}</span>}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-slate-100 bg-white px-3 py-3 sm:px-4">
                <button type="button" onClick={clearSelected} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 lg:hidden" aria-label={t('Orqaga')}>
                  <LuArrowLeft className="h-4 w-4" />
                </button>
                <ChatAvatar person={peer} src={photos[photoKey(peer.role, peer.id, peer.profilePhoto)]} onLoadPhoto={loadPhoto} className="h-10 w-10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black text-slate-900">{peer.fullName || t('Foydalanuvchi')}</p>
                  <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-500">
                    {relationLabel(peer.relation)}{(peer.groupNames || []).length ? ` · ${(peer.groupNames || []).join(', ')}` : ''}
                  </p>
                </div>
                <button type="button" onClick={() => loadThread(selectedRef.current, { silent: true })} aria-label={t('Xabarlarni yangilash')} title={t('Xabarlarni yangilash')} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800">
                  <LuRefreshCw className="h-4 w-4" />
                </button>
              </div>

              <div ref={threadScrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-3 sm:p-4">
                {threadLoading && !thread ? (
                  <div className="flex h-full items-center justify-center gap-2 text-sm font-semibold text-slate-400"><Spinner className="h-4 w-4" />{t('Xabarlar yuklanmoqda...')}</div>
                ) : threadError && !thread ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                    <p role="alert" className="text-sm font-semibold text-red-600">{threadError}</p>
                    <button type="button" onClick={() => loadThread(selectedRef.current)} className="btn-light mt-3 inline-flex text-xs">{t('Qayta urinish')}</button>
                  </div>
                ) : !messages.length ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                    <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-blue-600 shadow-sm"><LuGraduationCap className="h-6 w-6" /></span>
                    <p className="mt-3 text-sm font-extrabold text-slate-700">{t('Hali xabarlar yo‘q')}</p>
                    <p className="mt-1 max-w-xs text-xs leading-5 text-slate-400">{t('Birinchi xabarni yozib muloqotni boshlang.')}</p>
                  </div>
                ) : (
                  <>
                    {messages.map((message) => {
                      const sender = message.sender || { id: '', role: message.senderRole, fullName: '', profilePhoto: '' }
                      const senderSrc = photos[photoKey(sender.role, sender.id, sender.profilePhoto)]
                      return (
                        <div key={message.id} className={`flex items-end gap-2 ${message.fromMe ? 'justify-end' : 'justify-start'}`}>
                          {!message.fromMe && <ChatAvatar person={sender} src={senderSrc} onLoadPhoto={loadPhoto} className="h-8 w-8" textClassName="text-[10px]" />}
                          <div className={`max-w-[84%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[72%] ${message.fromMe ? 'rounded-br-md bg-blue-600 text-white' : 'rounded-bl-md border border-slate-100 bg-white text-slate-800'}`}>
                            <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-bold ${message.fromMe ? 'text-white/80' : 'text-slate-500'}`}>
                              <span className="truncate">{sender.fullName || t('Foydalanuvchi')}{message.fromMe ? ` (${t('Siz')})` : ''}</span>
                              <span className="shrink-0 opacity-80">{formatMessageTime(message.createdAt, language)}</span>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{message.text}</p>
                            {message.fromMe && message.readAt && <p className="mt-1 text-right text-[9px] font-semibold text-white/65">{t('O‘qildi')}</p>}
                          </div>
                          {message.fromMe && <ChatAvatar person={sender} src={senderSrc} onLoadPhoto={loadPhoto} className="h-8 w-8" textClassName="text-[10px]" />}
                        </div>
                      )
                    })}
                    <div />
                  </>
                )}
              </div>

              <form onSubmit={sendMessage} className="border-t border-slate-100 bg-white p-3">
                {sendError && <p role="alert" className="mb-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{sendError}</p>}
                <div className="flex items-end gap-2">
                  <textarea
                    rows={1}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={handleKeyDown}
                    maxLength={2000}
                    placeholder={t('Xabarni yozing...')}
                    aria-label={t('Xabar matni')}
                    className="input max-h-32 min-h-[44px] flex-1 resize-none py-2.5"
                  />
                  <button type="submit" disabled={!text.trim() || sending || !thread} className="btn-primary h-11 shrink-0 px-4">
                    {sending ? <Spinner className="h-4 w-4" /> : <LuSend className="h-4 w-4" />}
                    <span className="hidden sm:inline">{t('Yuborish')}</span>
                  </button>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[10px] text-slate-400">
                  <span>{t('Enter — yuborish, Shift+Enter — yangi qator')}</span>
                  <span>{text.length}/2000</span>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
