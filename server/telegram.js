import crypto from 'node:crypto'
import { Agent } from 'undici'
import { mutateDatabase, readDatabase } from './db.js'
import { normalizePhone } from './utils.js'
import { readHomeworkImage } from './homework-image.js'
import { prepareRetryFromCallback } from './test-service.js'
import { appInlineButton, MINI_APP_URL, normalizeStudentMiniAppUrl, parentMiniAppUrl, studentMiniAppUrl } from './urls.js'

const BOT_TOKEN = String(process.env.TELEGRAM_BOT_TOKEN || '').trim()
const telegramDispatcher = new Agent({ connect: { family: 4 } })
let pollingStarted = false
let updateOffset = 0
const parentContactChats = new Set()

export function phoneDigits(value) {
  const digits = normalizePhone(value).replace(/\D/g, '')
  return digits.length === 12 && digits.startsWith('998') ? digits.slice(3) : digits
}

export function createMiniAppMenuButton(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('TELEGRAM_MINI_APP_URL noto‘g‘ri.')
  }
  if (url.protocol !== 'https:') throw new Error('TELEGRAM_MINI_APP_URL HTTPS bo‘lishi kerak.')
  const studentUrl = normalizeStudentMiniAppUrl(url.toString())
  if (!studentUrl) throw new Error('TELEGRAM_MINI_APP_URL noto‘g‘ri.')
  return {
    type: 'web_app',
    text: 'O‘quvchi paneli',
    web_app: { url: studentUrl }
  }
}

async function telegramRequest(method, body) {
  if (!BOT_TOKEN) throw new Error('TELEGRAM_BOT_TOKEN sozlanmagan.')
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    dispatcher: telegramDispatcher
  })
  const result = await response.json()
  if (!response.ok || !result.ok) {
    throw new Error(`Telegram ${method} so‘rovi bajarilmadi: ${result.description || response.statusText}`)
  }
  return result.result
}

async function configureMiniAppMenuButton() {
  try {
    const menuButton = createMiniAppMenuButton(MINI_APP_URL)
    await telegramRequest('setChatMenuButton', { menu_button: menuButton })
    console.log('[Telegram bot] Mini App menyu tugmasi sozlandi.')
  } catch (error) {
    console.error('[Telegram bot] Mini App menyu tugmasi sozlanmadi:', error.message)
  }
}

export async function sendTelegramMessage(chatId, text, replyMarkup) {
  const payload = { chat_id: chatId, text, disable_web_page_preview: true }
  const markup = withAppButton(replyMarkup)
  if (markup) payload.reply_markup = markup
  return telegramRequest('sendMessage', payload)
}

function withAppButton(replyMarkup) {
  const button = appInlineButton()
  if (!button) return replyMarkup
  if (!replyMarkup) return { inline_keyboard: [[button]] }
  if (Array.isArray(replyMarkup.inline_keyboard)) {
    const hasAppButton = replyMarkup.inline_keyboard.some((row) =>
      Array.isArray(row) && row.some((entry) => entry && entry.text === button.text)
    )
    return hasAppButton ? replyMarkup : { ...replyMarkup, inline_keyboard: [...replyMarkup.inline_keyboard, [button]] }
  }
  return replyMarkup
}

async function sendAppButtonMessage(chatId) {
  if (!appInlineButton()) return
  await sendTelegramMessage(chatId, 'Ilovaga o‘tish uchun quyidagi tugmani bosing.')
}

export async function sendTelegramPhoto(chatId, imageDataUrl, caption, replyMarkup) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(imageDataUrl || ''))
  if (!match) throw new Error('QR karta PNG formatida yuborilishi kerak.')
  const image = Buffer.from(match[1], 'base64')
  if (image.length < 24 || image.length > 1024 * 1024 || !image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    throw new Error('QR karta rasmi noto‘g‘ri yoki hajmi 1 MB dan katta.')
  }
  const form = new FormData()
  form.append('chat_id', String(chatId))
  form.append('caption', String(caption || '').slice(0, 900))
  const markup = withAppButton(replyMarkup)
  if (markup) form.append('reply_markup', JSON.stringify(markup))
  form.append('photo', new Blob([image], { type: 'image/png' }), 'edu-qr-card.png')
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
    method: 'POST',
    body: form,
    dispatcher: telegramDispatcher
  })
  const result = await response.json()
  if (!response.ok || !result.ok) throw new Error(`Telegram sendPhoto so‘rovi bajarilmadi: ${result.description || response.statusText}`)
  return result.result
}

export async function sendTelegramPhotoBuffer(chatId, buffer, caption, replyMarkup) {
  if (!BOT_TOKEN) throw new Error('TELEGRAM_BOT_TOKEN sozlanmagan.')
  const form = new FormData()
  form.append('chat_id', String(chatId))
  form.append('caption', String(caption || '').slice(0, 1000))
  form.append('disable_web_page_preview', 'true')
  const markup = withAppButton(replyMarkup)
  if (markup) form.append('reply_markup', JSON.stringify(markup))
  const mime = buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    ? 'image/png'
    : buffer.toString('ascii', 0, 4) === 'RIFF' ? 'image/webp' : 'image/jpeg'
  form.append('photo', new Blob([buffer], { type: mime }), `homework-image.${mime.split('/')[1]}`)
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
    method: 'POST',
    body: form,
    dispatcher: telegramDispatcher
  })
  const result = await response.json()
  if (!response.ok || !result.ok) throw new Error(`Telegram sendPhoto so‘rovi bajarilmadi: ${result.description || response.statusText}`)
  return result.result
}

async function showPhoneRequest(chatId, telegramId) {
  if (telegramId) {
    const db = await readDatabase()
    const linked = db.students.filter((student) => {
      if (student.deletedAt || student.status !== 'faol') return false
      const company = db.companies.find((entry) => entry.id === student.companyId && !entry.deletedAt)
      if (!company || company.status !== 'active') return false
      const linkedStudent = String(student.telegramUserId || '')
      const linkedParent = String(student.parentTelegramUserId || '')
      return linkedStudent === String(telegramId) || linkedParent === String(telegramId)
    })
    const rows = linked.map((student) => {
      const company = db.companies.find((entry) => entry.id === student.companyId)
      const groupId = student.groupId || (Array.isArray(student.groupIds) ? student.groupIds[0] : '')
      const group = db.groups.find((entry) => entry.id === groupId && !entry.deletedAt)
      const name = student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'O‘quvchi'
      const context = [company?.name, group?.name].filter(Boolean).join(' · ')
      const isStudent = String(student.telegramUserId || '') === String(telegramId)
      const url = isStudent ? studentMiniAppUrl(student.id) : parentMiniAppUrl(student.id)
      return url ? { text: `${name}${context ? ` — ${context}` : ''}`, web_app: { url } } : null
    }).filter(Boolean)
    if (rows.length) {
      await sendTelegramMessage(
        chatId,
        rows.length === 1
          ? 'Profilingiz allaqachon ulangan. Panelni ochish uchun tugmani bosing.'
          : 'Bir nechta profil bog‘langan. Kerakli profilni tanlang.',
        { inline_keyboard: rows.map((button) => [button]) }
      )
      return
    }
  }
  await sendTelegramMessage(
    chatId,
    'O‘quvchi paneliga ulanish uchun o‘zingizning telefon raqamingizni ulashing. Ota-ona bo‘lsangiz /ota-ona buyrug‘ini yuboring.',
    {
      keyboard: [[{ text: '📱 Telefon raqamni ulashish', request_contact: true }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  )
  await sendAppButtonMessage(chatId)
}

async function showParentPhoneRequest(chatId) {
  parentContactChats.add(String(chatId))
  await sendTelegramMessage(
    chatId,
    'Ota-ona paneliga ulanish uchun farzandingiz markazda qayd etilgan telefon raqamingizni ulashing.',
    {
      keyboard: [[{ text: '📱 Ota-ona raqamini ulashish', request_contact: true }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  )
  await sendAppButtonMessage(chatId)
}

async function linkParentByPhone(message) {
  parentContactChats.delete(String(message.chat.id))
  const contact = message.contact
  if (!contact || !message.from || String(contact.user_id || '') !== String(message.from.id)) {
    await sendTelegramMessage(message.chat.id, 'Iltimos, faqat o‘zingizning Telegram profilingizdagi raqamni ulashing.')
    return
  }
  const digits = phoneDigits(contact.phone_number)
  const db = await readDatabase()
  const matches = db.students.filter((student) => {
    const company = db.companies.find((entry) => entry.id === student.companyId && !entry.deletedAt)
    return !student.deletedAt && student.status === 'faol' && company?.status === 'active' &&
      digits.length >= 7 && [student.phone, student.parentPhone].some((phone) => phoneDigits(phone) === digits)
  })
  if (!matches.length) {
    await sendTelegramMessage(message.chat.id, 'Bu telefon raqami bo‘yicha faol o‘quvchi topilmadi. Markazingizga murojaat qiling.')
    return
  }
  const telegramId = String(message.from.id)
  const allowed = matches.filter((student) => {
    const parentId = String(student.parentTelegramUserId || '')
    const studentId = String(student.telegramUserId || '')
    return !parentId || parentId === telegramId || studentId === telegramId
  })
  if (!allowed.length) {
    await sendTelegramMessage(message.chat.id, 'Bu o‘quvchi profili boshqa Telegram akkauntga bog‘langan. Markazingizga murojaat qiling.')
    return
  }
  await mutateDatabase((current) => {
    for (const match of allowed) {
      const student = current.students.find((entry) => entry.id === match.id && !entry.deletedAt)
      if (!student) continue
      if (!student.parentTelegramUserId || student.parentTelegramUserId === telegramId) {
        student.parentTelegramUserId = telegramId
        student.parentTelegramChatId = String(message.chat.id)
        student.parentLinkedAt = new Date().toISOString()
      }
    }
  })
  const rows = allowed.map((student) => {
    const company = db.companies.find((entry) => entry.id === student.companyId)
    const group = (db.groups || []).find((entry) =>
      (Array.isArray(student.groupIds) ? student.groupIds : [student.groupId]).includes(entry.id) && !entry.deletedAt
    )
    const name = student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'O‘quvchi'
    const context = [company?.name, group?.name].filter(Boolean).join(' · ')
    return { text: `${name}${context ? ` — ${context}` : ''}`, web_app: { url: parentMiniAppUrl(student.id) } }
  }).filter((button) => button.web_app.url)
  await sendTelegramMessage(
    message.chat.id,
    rows.length
      ? allowed.length === 1
        ? 'Ota-ona paneliga ulandingiz. Farzandingiz natijalarini ko‘rish uchun tugmani bosing.'
        : 'Telefon raqamingiz bir nechta o‘quvchi profiliga mos keldi. Kerakli farzandingizni tanlang.'
      : 'MiNi App manzili sozlanmagan. Bot egasiga murojaat qiling.',
    rows.length ? { inline_keyboard: rows.map((button) => [button]) } : undefined
  )
}

async function linkByPhone(message) {
  if (parentContactChats.has(String(message.chat.id))) return linkParentByPhone(message)
  const contact = message.contact
  if (!contact || !message.from || String(contact.user_id || '') !== String(message.from.id)) {
    await sendTelegramMessage(message.chat.id, 'Iltimos, faqat o‘zingizning Telegram profilingizdagi raqamni ulashing.')
    return
  }
  const digits = phoneDigits(contact.phone_number)
  const db = await readDatabase()
  const matches = db.students.filter((student) => {
    const company = db.companies.find((entry) => entry.id === student.companyId && !entry.deletedAt)
    return !student.deletedAt && student.status === 'faol' && company?.status === 'active' &&
      digits.length >= 7 && phoneDigits(student.phone) === digits
  })
  if (!matches.length) {
    await sendTelegramMessage(message.chat.id, 'Bu telefon raqami faol o‘quvchi profiliga mos kelmadi. Markazingizga murojaat qiling.')
    return
  }
  const telegramId = String(message.from.id)
  const parentLinks = new Set()
  await mutateDatabase((current) => {
    for (const match of matches) {
      const student = current.students.find((entry) => entry.id === match.id && !entry.deletedAt)
      if (!student) continue
      if (student.telegramUserId && student.telegramUserId !== telegramId) {
        if (!student.parentTelegramUserId || student.parentTelegramUserId === telegramId) {
          student.parentTelegramUserId = telegramId
          student.parentTelegramChatId = String(message.chat.id)
          student.parentLinkedAt = new Date().toISOString()
        }
        parentLinks.add(student.id)
        continue
      }
      student.telegramUserId = telegramId
      student.telegramChatId = String(message.chat.id)
      student.telegramLinkedAt = new Date().toISOString()
      if (!student.qrToken) student.qrToken = crypto.randomBytes(24).toString('hex')
    }
  })
  const rows = matches.map((student) => {
    const company = db.companies.find((entry) => entry.id === student.companyId)
    const group = db.groups.find((entry) => entry.id === student.groupId && !entry.deletedAt)
    const name = student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'O‘quvchi'
    const context = [company?.name, group?.name].filter(Boolean).join(' · ')
    return { text: `${name}${context ? ` — ${context}` : ''}`, web_app: { url: parentLinks.has(student.id) ? parentMiniAppUrl(student.id) : studentMiniAppUrl(student.id) } }
  })
  const messageText = matches.length === 1
    ? parentLinks.has(matches[0].id)
      ? `Siz ${db.companies.find((entry) => entry.id === matches[0].companyId)?.name || 'markaz'} ota-onasi sifatida ulandingiz. Farzandingiz natijalarini ko‘rish uchun tugmani bosing.`
      : `Siz ${db.companies.find((entry) => entry.id === matches[0].companyId)?.name || 'markaz'} o‘quvchisisiz. Mini App’ni ochish uchun tugmani bosing.`
    : 'Telefon raqamingiz bir nechta o‘quvchi profiliga mos keldi. Kerakli profilni tanlang.'
  const readyRows = rows.filter((button) => button.web_app.url)
  const keyboard = readyRows.length ? { inline_keyboard: readyRows.map((button) => [button]) } : undefined
  await sendTelegramMessage(message.chat.id, readyRows.length
    ? messageText
    : `${messageText}\nMini App tugmasini yoqish uchun bot egasi TELEGRAM_MINI_APP_URL sozlashi kerak.`, keyboard)
}

async function handleRetryCallback(callback) {
  const data = String(callback?.data || '')
  const match = /^retry:([a-zA-Z0-9-]+)$/.exec(data)
  if (!match) return
  const telegramUserId = String(callback?.from?.id || '')
  const message = await prepareRetryFromCallback({ attemptId: match[1], telegramUserId })
  try {
    await telegramRequest('answerCallbackQuery', { callback_query_id: callback.id, text: message ? 'Qayta sinov tayyor.' : 'Bu amalga ruxsat yo‘q.' })
    if (!message) return
    if (message.chatId) {
      await sendTelegramMessage(message.chatId, message.text, message.replyMarkup)
    }
  } catch (error) {
    console.error('[Telegram bot] Callback xatoligi:', error.message)
  }
}

async function showAppButton(chatId, telegramId) {
  if (!appInlineButton()) return showPhoneRequest(chatId, telegramId)
  await sendAppButtonMessage(chatId)
}

async function handleUpdate(update) {
  if (update.callback_query) return handleRetryCallback(update.callback_query)
  const message = update.message
  if (!message?.chat?.id) return
  if (message.contact) return linkByPhone(message)
  const text = String(message.text || '')
  if (text.startsWith('/start')) return showPhoneRequest(message.chat.id, message.from?.id)
  if (/^\/(?:parent|ota-?ona)\b/i.test(text)) return showParentPhoneRequest(message.chat.id)
  return showAppButton(message.chat.id, message.from?.id)
}

async function poll() {
  while (pollingStarted) {
    try {
      const updates = await telegramRequest('getUpdates', {
        offset: updateOffset,
        timeout: 20,
        allowed_updates: ['message', 'callback_query']
      })
      for (const update of updates) {
        updateOffset = Math.max(updateOffset, update.update_id + 1)
        try {
          await handleUpdate(update)
        } catch (error) {
          console.error('[Telegram bot] Update xatoligi:', error.message)
        }
      }
    } catch (error) {
      if (error.message.includes('Conflict: terminated by other getUpdates request')) {
        pollingStarted = false
        console.error('[Telegram bot] Polling to‘xtadi: shu token bilan boshqa jarayon ham getUpdates qilyapti.')
        return
      }
      console.error('[Telegram bot] Polling xatosi:', error.message)
      await new Promise((resolve) => setTimeout(resolve, 5000))
    }
  }
}

export function startTelegramBot() {
  if (!BOT_TOKEN || pollingStarted) return
  if (process.env.NODE_ENV !== 'production' && process.env.TELEGRAM_POLLING_ENABLED !== 'true') {
    console.log('[Telegram bot] Development muhitida polling o‘chirilgan.')
    return
  }
  pollingStarted = true
  void configureMiniAppMenuButton()
  void poll()
  console.log('[Telegram bot] Polling ishga tushdi.')
}

export function telegramInitDataValid(initData) {
  if (!BOT_TOKEN || typeof initData !== 'string' || !initData) return null
  let params
  try {
    params = new URLSearchParams(initData)
  } catch {
    return null
  }
  const suppliedHash = params.get('hash')
  const authDate = Number(params.get('auth_date'))
  const nowSeconds = Math.floor(Date.now() / 1000)
  if (!suppliedHash || !/^[a-f0-9]{64}$/i.test(suppliedHash) || !Number.isInteger(authDate) ||
      authDate > nowSeconds + 60 || nowSeconds - authDate > 86400) return null
  const dataCheckString = [...params.entries()]
    .filter(([key]) => key !== 'hash')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest()
  const expectedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest()
  const providedHash = Buffer.from(suppliedHash, 'hex')
  if (providedHash.length !== expectedHash.length || !crypto.timingSafeEqual(providedHash, expectedHash)) return null
  try {
    const user = JSON.parse(params.get('user') || '')
    if (!user?.id) return null
    return { user, authDate }
  } catch {
    return null
  }
}

export function telegramBotReady() {
  return Boolean(BOT_TOKEN)
}

async function deliverNotificationQueue(collection) {
  const snapshot = await readDatabase()
  const items = snapshot[collection] || []
  const canSend = items.some((item) => item.status === 'queued' && item.chatId)
  const staleSending = items.some((item) =>
    item.status === 'sending' && Date.now() - new Date(item.updatedAt || item.createdAt).getTime() > 5 * 60_000
  )
  if (!canSend && !staleSending) return
  const batch = await mutateDatabase((db) => {
    const now = Date.now()
    for (const item of db[collection] || []) {
      if (item.status === 'sending' && now - new Date(item.updatedAt || item.createdAt).getTime() > 5 * 60_000) {
        item.status = 'queued'
      }
    }
    const queued = (db[collection] || []).filter((item) => item.status === 'queued' && item.chatId).slice(0, 20)
    queued.forEach((item) => {
      item.status = 'sending'
      item.updatedAt = new Date().toISOString()
    })
    return queued
  })
  for (const item of batch) {
    try {
      const photo = item.photoFile ? await readHomeworkImage(item.photoFile) : null
      if (photo) await sendTelegramPhotoBuffer(item.chatId, photo, item.text, item.replyMarkup)
      else await sendTelegramMessage(item.chatId, item.text, item.replyMarkup)
      await mutateDatabase((db) => {
        const target = (db[collection] || []).find((entry) => entry.id === item.id)
        if (target) {
          target.status = 'sent'
          target.sentAt = new Date().toISOString()
          target.updatedAt = target.sentAt
        }
      })
    } catch (error) {
      await mutateDatabase((db) => {
        const target = (db[collection] || []).find((entry) => entry.id === item.id)
        if (target) {
          target.status = 'failed'
          target.attempts = Number(target.attempts || 0) + 1
          target.error = error.message.slice(0, 300)
          if (target.attempts < 3) target.status = 'queued'
          target.updatedAt = new Date().toISOString()
        }
      })
    }
  }
}

export async function deliverTelegramNotifications() {
  if (!BOT_TOKEN) return
  await deliverNotificationQueue('studentNotifications')
  await deliverNotificationQueue('parentNotifications')
}
