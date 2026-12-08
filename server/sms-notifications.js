import { mutateDatabase, readDatabase } from './db.js'
import { sendSms, smsReady } from './sms.js'

let deliveryRunning = false

export async function deliverSmsNotifications() {
  if (deliveryRunning || process.env.SMS_PAYMENT_REMINDERS_ENABLED !== 'true' || !smsReady()) return
  deliveryRunning = true
  try {
    const snapshot = await readDatabase()
    const now = Date.now()
    const queued = (snapshot.parentSmsNotifications || []).filter((item) =>
      item.status === 'queued' && (!item.nextAttemptAt || new Date(item.nextAttemptAt).getTime() <= now)
    ).slice(0, 10)

    for (const item of queued) {
      const claimed = await mutateDatabase((db) => {
        const current = (db.parentSmsNotifications || []).find((entry) => entry.id === item.id)
        if (!current || current.status !== 'queued') return false
        current.status = 'sending'
        current.updatedAt = new Date().toISOString()
        return true
      })
      if (!claimed) continue

      try {
        await sendSms(item.phone, item.text)
        await mutateDatabase((db) => {
          const current = (db.parentSmsNotifications || []).find((entry) => entry.id === item.id)
          if (!current) return
          current.status = 'sent'
          current.sentAt = new Date().toISOString()
          current.updatedAt = current.sentAt
          delete current.lastError
          delete current.nextAttemptAt
        })
      } catch (error) {
        await mutateDatabase((db) => {
          const current = (db.parentSmsNotifications || []).find((entry) => entry.id === item.id)
          if (!current) return
          current.attempts = Number(current.attempts || 0) + 1
          current.status = current.attempts >= 3 ? 'failed' : 'queued'
          current.lastError = 'SMS yuborilmadi.'
          current.updatedAt = new Date().toISOString()
          if (current.status === 'queued') current.nextAttemptAt = new Date(Date.now() + current.attempts * 5 * 60_000).toISOString()
        })
        console.error('[SMS scheduler] Ota-onaga SMS yuborilmadi:', error.message)
      }
    }
  } finally {
    deliveryRunning = false
  }
}
