import { parseEmail, parseRole, verifyCode } from '@/lib/password-reset'

export async function POST(request: Request) {
  const b = (await request.json().catch(() => null)) as { role?: unknown; email?: unknown; code?: unknown } | null
  const role = parseRole(b?.role)
  const email = parseEmail(b?.email)
  const code = typeof b?.code === 'string' ? b.code.trim() : ''
  if (!role || !email || !code) return Response.json({ error: 'Informe o código.' }, { status: 400 })
  const token = await verifyCode(role, email, code)
  if (!token) return Response.json({ error: 'Código inválido ou expirado.' }, { status: 400 })
  return Response.json({ ok: true, token })
}
