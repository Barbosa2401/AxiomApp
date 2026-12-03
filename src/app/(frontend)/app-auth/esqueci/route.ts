import { parseEmail, parseRole, requestReset } from '@/lib/password-reset'

export async function POST(request: Request) {
  const b = (await request.json().catch(() => null)) as { role?: unknown; email?: unknown } | null
  const role = parseRole(b?.role)
  const email = parseEmail(b?.email)
  if (!role || !email) return Response.json({ error: 'Informe o e-mail.' }, { status: 400 })
  if (!process.env.RESEND_API_KEY) {
    return Response.json({ error: 'O envio de e-mail ainda não está configurado. Fale com o administrador.' }, { status: 503 })
  }
  try {
    await requestReset(role, email)
  } catch (e) {
    console.error('password reset e-mail failed', e instanceof Error ? e.message : e)
  }
  // Same answer whether or not the account exists.
  return Response.json({ ok: true })
}
