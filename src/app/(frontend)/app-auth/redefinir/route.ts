import { parseEmail, parseRole, resetPassword } from '@/lib/password-reset'

export async function POST(request: Request) {
  const b = (await request.json().catch(() => null)) as { role?: unknown; email?: unknown; token?: unknown; password?: unknown } | null
  const role = parseRole(b?.role)
  const email = parseEmail(b?.email)
  const token = typeof b?.token === 'string' ? b.token : ''
  const password = typeof b?.password === 'string' ? b.password : ''
  if (!role || !email || !token) return Response.json({ error: 'Solicitação inválida.' }, { status: 400 })
  if (password.length < 8 || password.length > 100) {
    return Response.json({ error: 'A senha deve ter de 8 a 100 caracteres.' }, { status: 400 })
  }
  const ok = await resetPassword(role, email, token, password)
  if (!ok) return Response.json({ error: 'Código expirado. Peça um novo código.' }, { status: 400 })
  return Response.json({ ok: true })
}
