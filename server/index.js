import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { initDatabase, ROOT_DIR } from './db.js'
import publicRoutes from './routes/public.js'
import authRoutes from './routes/auth.js'
import ownerRoutes from './routes/owner.js'
import companyRoutes from './routes/company.js'
import billingRoutes from './routes/billing.js'
import studentRoutes from './routes/student.js'
import { startTelegramBot } from './telegram.js'
import { startStudentScheduler } from './student-notifications.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = Number(process.env.PORT || 4000)

app.disable('x-powered-by')
app.use(cors())
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true, limit: '1mb' }))

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store')
  }
  next()
})

app.use('/api/public', publicRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/owner', ownerRoutes)
app.use('/api/company', companyRoutes)
app.use('/api/billing', billingRoutes)
app.use('/api/student', studentRoutes)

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
    error: status >= 500 ? "Serverda kutilmagan xatolik yuz berdi." : error.message
  })
})

async function start() {
  await initDatabase()
  app.listen(PORT, () => {
    console.log(`EduNur API http://localhost:${PORT} da ishga tushdi`)
    startTelegramBot()
    startStudentScheduler()
  })
}

start().catch((error) => {
  console.error('Server ishga tushmadi:', error)
  process.exit(1)
})
