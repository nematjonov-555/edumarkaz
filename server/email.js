import nodemailer from 'nodemailer'

export function emailReady() {
  return Boolean(
    String(process.env.SMTP_HOST || '').trim() &&
    String(process.env.SMTP_USER || '').trim() &&
    process.env.SMTP_PASS
  )
}

export async function sendEmail(to, subject, text) {
  if (!emailReady()) {
    const error = new Error('Email orqali kod yuborish xizmati sozlanmagan.')
    error.status = 503
    throw error
  }

  const user = String(process.env.SMTP_USER).trim()
  const port = Number(process.env.SMTP_PORT || 465)
  const sender = String(process.env.SMTP_FROM || user).trim()
  const transporter = nodemailer.createTransport({
    host: String(process.env.SMTP_HOST).trim(),
    port,
    secure: port === 465,
    auth: { user, pass: process.env.SMTP_PASS },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000
  })

  await transporter.sendMail({
    from: sender.includes('<')
      ? sender
      : { name: String(process.env.SMTP_FROM_NAME || 'EduNur').trim(), address: sender },
    to,
    subject,
    text
  })
}
