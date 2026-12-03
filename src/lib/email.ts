const FROM = 'Central de Chamados <suporte@arkoozbi.resend.app>'

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY)

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** Sends a transactional e-mail through Resend (server-only; the key never leaves the server). */
export async function sendEmail(opts: { to: string; subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY
  if (!key) throw new Error('RESEND_API_KEY not configured')
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'User-Agent': 'central-chamados/1.0' },
    body: JSON.stringify({ from: FROM, ...opts }),
  })
  if (!res.ok) throw new Error(`email provider ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`)
}
