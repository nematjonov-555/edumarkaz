import crypto from 'node:crypto'
import { Agent } from 'undici'
import { mutateDatabase, readDatabase } from './db.js'
import { normalizePhone } from './utils.js'
import { readHomeworkImage } from './homework-image.js'
import { prepareRetryFromCallback } from './test-service.js'
import { MINI_APP_URL, studentMiniAppUrl } from './urls.js'

const BOT_TOKEN = String(process.env.TELEGRAM_BOT_TOKEN || '').trim()
const telegramDispatcher = new Agent({ connect: { family: 4 } })
let pollingStarted = false
let updateOffset = 0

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
  return {
    type: 'web_app',
    text: 'O‘quvchi paneli',
    web_app: { url: url.toString() }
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
  if (replyMarkup) payload.reply_markup = replyMarkup
  return telegramRequest('sendMessage', payload)
}

export async function sendTelegramPhoto(chatId, imageDataUrl, caption) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(imageDataUrl || ''))
  if (!match) throw new Error('QR karta PNG formatida yuborilishi kerak.')
  const image = Buffer.from(match[1], 'base64')
  if (image.length < 24 || image.length > 1024 * 1024 || !image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    throw new Error('QR karta rasmi noto‘g‘ri yoki hajmi 1 MB dan katta.')
  }
  const form = new FormData()
  form.append('chat_id', String(chatId))
  form.append('caption', String(caption || '').slice(0, 900))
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
  if (replyMarkup) form.append('reply_markup', JSON.stringify(replyMarkup))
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

async function showPhoneRequest(chatId) {
  await sendTelegramMessage(
    chatId,
    'O‘quvchi paneliga ulanish uchun o‘zingizning telefon raqamingizni ulashing.',
    {
      keyboard: [[{ text: '📱 Telefon raqamni ulashish', request_contact: true }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  )
}

async function linkByPhone(message) {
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
  await mutateDatabase((current) => {
    for (const match of matches) {
      const student = current.students.find((entry) => entry.id === match.id && !entry.deletedAt)
      if (!student) continue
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
    return { text: `${name}${context ? ` — ${context}` : ''}`, web_app: { url: studentMiniAppUrl(student.id) } }
  })
  const messageText = matches.length === 1
    ? `Siz ${db.companies.find((entry) => entry.id === matches[0].companyId)?.name || 'markaz'} o‘quvchisisiz. Mini App’ni ochish uchun tugmani bosing.`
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

async function handleUpdate(update) {
  if (update.callback_query) return handleRetryCallback(update.callback_query)
  const message = update.message
  if (!message?.chat?.id) return
  if (message.contact) return linkByPhone(message)
  if (String(message.text || '').startsWith('/start')) return showPhoneRequest(message.chat.id)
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

export async function deliverTelegramNotifications() {
  if (!BOT_TOKEN) return
  const snapshot = await readDatabase()
  const canSend = (snapshot.studentNotifications || []).some((item) =>
    item.status === 'queued' && item.chatId
  )
  const staleSending = (snapshot.studentNotifications || []).some((item) =>
    item.status === 'sending' && Date.now() - new Date(item.updatedAt || item.createdAt).getTime() > 5 * 60_000
  )
  if (!canSend && !staleSending) return
  const batch = await mutateDatabase((db) => {
    const now = Date.now()
    for (const item of db.studentNotifications || []) {
      if (item.status === 'sending' && now - new Date(item.updatedAt || item.createdAt).getTime() > 5 * 60_000) {
        item.status = 'queued'
      }
    }
    const queued = (db.studentNotifications || []).filter((item) => item.status === 'queued' && item.chatId).slice(0, 20)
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
        const target = db.studentNotifications.find((entry) => entry.id === item.id)
        if (target) {
          target.status = 'sent'
          target.sentAt = new Date().toISOString()
          target.updatedAt = target.sentAt
        }
      })
    } catch (error) {
      await mutateDatabase((db) => {
        const target = db.studentNotifications.find((entry) => entry.id === item.id)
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
