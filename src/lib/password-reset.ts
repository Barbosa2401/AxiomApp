import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto'
import { getPayloadClient } from '@/lib/payload'
import { sendEmail } from '@/lib/email'
import { COLLECTION_BY_ROLE, type AppRole } from '@/lib/app-auth'

export const CODE_TTL_MS = 10 * 60_000
export const MAX_ATTEMPTS = 5
const RESEND_COOLDOWN_MS = 60_000

export const parseRole = (v: unknown): AppRole | null => (v === 'analista' || v === 'cliente' || v === 'chefe' ? v : null)
export const parseEmail = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase().slice(0, 200) : '')

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
export const hashCode = (salt: string, code: string) => sha(`${salt}:${code}`)
const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

async function accountExists(role: AppRole, email: string) {
  const payload = await getPayloadClient()
  const res = await payload.find({ collection: COLLECTION_BY_ROLE[role], where: { email: { equals: email } }, limit: 1, depth: 0, overrideAccess: true })
  return res.docs[0] ?? null
}

async function sendCodeEmail(to: string, code: string) {
  await sendEmail({
    to,
    subject: 'Seu código de verificação',
    html: `<div style="font-family:Arial,sans-serif"><p>Use o código abaixo para redefinir sua senha na Central de Chamados:</p><p style="font-size:32px;letter-spacing:8px;font-weight:bold">${code}</p><p>Ele vale por 10 minutos. Se você não pediu, ignore este e-mail.</p></div>`,
    text: `Seu código de verificação: ${code} (vale por 10 minutos).`,
  })
}

/** Creates and e-mails a code. Silent (no leak) when the account does not exist or was just asked for. */
export async function requestReset(role: AppRole, email: string) {
  const account = await accountExists(role, email)
  if (!account) return
  const payload = await getPayloadClient()
  const recent = await payload.find({
    collection: 'password-resets',
    where: { and: [{ role: { equals: role } }, { email: { equals: email } }, { usedAt: { exists: false } }] },
    sort: '-createdAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  if (recent.docs[0] && Date.now() - new Date(recent.docs[0].createdAt).getTime() < RESEND_COOLDOWN_MS) return

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const salt = randomBytes(16).toString('hex')
  // Invalidate previous open codes, then store the new hashed one.
  for (const d of recent.docs) {
    await payload.update({ collection: 'password-resets', id: d.id, data: { usedAt: new Date().toISOString() }, overrideAccess: true })
  }
  const doc = await payload.create({
    collection: 'password-resets',
    data: { role, email, salt, codeHash: hashCode(salt, code), expiresAt: new Date(Date.now() + CODE_TTL_MS).toISOString(), attempts: 0 },
    overrideAccess: true,
  })
  try {
    await sendCodeEmail(email, code)
  } catch (e) {
    await payload.update({ collection: 'password-resets', id: doc.id, data: { usedAt: new Date().toISOString() }, overrideAccess: true })
    throw e
  }
}

/** Checks the 6-digit code; returns a one-time reset token on success. */
export async function verifyCode(role: AppRole, email: string, code: string): Promise<string | null> {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'password-resets',
    where: { and: [{ role: { equals: role } }, { email: { equals: email } }, { usedAt: { exists: false } }, { expiresAt: { greater_than: new Date().toISOString() } }] },
    sort: '-createdAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const doc = found.docs[0]
  if (!doc || (doc.attempts ?? 0) >= MAX_ATTEMPTS) return null
  if (!/^\d{6}$/.test(code) || !safeEqual(hashCode(doc.salt, code), doc.codeHash)) {
    await payload.update({ collection: 'password-resets', id: doc.id, data: { attempts: (doc.attempts ?? 0) + 1 }, overrideAccess: true })
    return null
  }
  const token = randomBytes(32).toString('hex')
  await payload.update({
    collection: 'password-resets',
    id: doc.id,
    data: { verified: true, tokenHash: sha(token), tokenExpiresAt: new Date(Date.now() + CODE_TTL_MS).toISOString() },
    overrideAccess: true,
  })
  return token
}

/** Sets the new password when the one-time token is valid. */
export async function resetPassword(role: AppRole, email: string, token: string, password: string): Promise<boolean> {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'password-resets',
    where: { and: [{ role: { equals: role } }, { email: { equals: email } }, { verified: { equals: true } }, { usedAt: { exists: false } }, { tokenExpiresAt: { greater_than: new Date().toISOString() } }] },
    sort: '-createdAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const doc = found.docs[0]
  if (!doc || !doc.tokenHash || !safeEqual(sha(token), doc.tokenHash)) return false
  const account = await accountExists(role, email)
  if (!account) return false
  // System operation on the verified account only: the new password is the single field written.
  await payload.update({ collection: COLLECTION_BY_ROLE[role], id: account.id, data: { password }, overrideAccess: true })
  await payload.update({ collection: 'password-resets', id: doc.id, data: { usedAt: new Date().toISOString() }, overrideAccess: true })
  return true
}
