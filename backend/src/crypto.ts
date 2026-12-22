import crypto from 'node:crypto'

// AES-256-GCM for personal data at rest (report details, phone numbers).
// The 32-byte key is derived from PII_SECRET with SHA-256, so any length secret works.
function key() {
  const secret = process.env.PII_SECRET
  if (!secret) throw new Error('PII_SECRET is not set')
  return crypto.createHash('sha256').update(secret).digest()
}

export function seal(plain: string): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString('base64')
}

export function open(sealed: string): string {
  const buf = Buffer.from(sealed, 'base64')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), buf.subarray(0, 12))
  decipher.setAuthTag(buf.subarray(12, 28))
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8')
}

// OTP hashing: the code is bound to the identifier so a hash can't be reused for another account.
export const hashOtp = (identifier: string, code: string) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET || '').update(`${identifier}:${code}`).digest('hex')

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

export const newOtp = () => crypto.randomInt(0, 1_000_000).toString().padStart(6, '0')

// Short, unguessable tracking id (no 0/O/1/I to avoid confusion when read out on a call)
export function newTrackingId() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.randomBytes(10), (b) => alphabet[b % alphabet.length]).join('')
}
