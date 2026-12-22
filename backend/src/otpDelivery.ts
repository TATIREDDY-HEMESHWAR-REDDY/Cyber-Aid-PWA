import nodemailer from 'nodemailer'

// Where one-time codes go:
//  - production: email via SMTP (SMS needs a paid provider, so phone login is dev-only)
//  - development: printed to the API console so the app can be tried locally
//  - test: kept in memory so tests can read it
export const testOutbox = new Map<string, string>()

const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
const transporter = smtpConfigured
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null

export function canDeliver(identifier: string) {
  const env = process.env.NODE_ENV
  if (env === 'test' || env !== 'production') return true
  return Boolean(transporter) && identifier.includes('@')
}

export async function deliverOtp(identifier: string, code: string) {
  const env = process.env.NODE_ENV
  if (env === 'test') {
    testOutbox.set(identifier, code)
    return
  }
  if (env !== 'production') {
    console.log(`[dev only] CyberAid login code for ${identifier}: ${code}`)
    return
  }
  await transporter!.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: identifier,
    subject: 'Your CyberAid login code',
    text: `Your CyberAid code is ${code}. It expires in 5 minutes. Never share it with anyone, including people claiming to be from CyberAid.`,
  })
}
