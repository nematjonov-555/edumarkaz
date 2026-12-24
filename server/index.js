import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import http from 'node:http'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { initDatabase, ROOT_DIR } from './db.js'
import { attachLiveSignaling } from './live-signaling.js'
import publicRoutes from './routes/public.js'
import authRoutes from './routes/auth.js'
import ownerRoutes from './routes/owner.js'
import companyRoutes from './routes/company.js'
import billingRoutes from './routes/billing.js'
import studentRoutes from './routes/student.js'
import parentRoutes from './routes/parent.js'
import { setSecurityHeaders } from './security-headers.js'
import { startTelegramBot } from './telegram.js'
import { startStudentScheduler } from './student-notifications.js'
import { startOwnerTelegramAssistant } from './owner-telegram-assistant.js'
import { startDailyAutomation } from './daily-automation.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const server = http.createServer(app)
const PORT = Number(process.env.PORT || 4000)

attachLiveSignaling(server)

app.disable('x-powered-by')
app.use(cors())
app.use(express.json({ limit: '12mb' }))
app.use(express.urlencoded({ extended: true, limit: '12mb' }))

app.use(setSecurityHeaders)

app.use('/api/public', publicRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/owner', ownerRoutes)
app.use('/api/company', companyRoutes)
app.use('/api/billing', billingRoutes)
app.use('/api/student', studentRoutes)
app.use('/api/parent', parentRoutes)

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API manzili topilmadi.' })
})

const distDir = path.join(ROOT_DIR, 'dist')
if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: '1h' }))
  app.get('*', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'))
  })
} else {
  app.get('/', (req, res) => {
    res.json({ name: 'EduNur API', status: 'ok', docs: '/api/public/health' })
  })
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  const status = error.status || 500
  if (status >= 500) {
    console.error('[EduNur API]', error)
  }
  res.status(status).json({
    error: error.safeForClient ? error.message : status >= 500 ? "Serverda kutilmagan xatolik yuz berdi." : error.message
  })
})

async function start() {
  await initDatabase()
  server.listen(PORT, () => {
    console.log(`EduNur API http://localhost:${PORT} da ishga tushdi`)
    startTelegramBot()
    startStudentScheduler()
    startOwnerTelegramAssistant()
    startDailyAutomation()
  })
}

start().catch((error) => {
  console.error('Server ishga tushmadi:', error)
  process.exit(1)
})
