import { appLogin, setSessionCookie, type AppRole } from '@/lib/app-auth'

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: unknown
    password?: unknown
    role?: unknown
  } | null
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  const role: AppRole | null = body?.role === 'analista' || body?.role === 'cliente' || body?.role === 'chefe' ? body.role : null
  if (!email || !password || !role) {
    return Response.json({ error: 'Informe e-mail e senha.' }, { status: 400 })
  }
  try {
    // Each role signs in against its own account table, so a wrong-role login simply fails.
    const res = await appLogin(role, email, password)
    if (!res.token) throw new Error('no token')
    await setSessionCookie(res.token, res.exp)
    return Response.json({ ok: true })
  } catch {
    return Response.json({ error: 'E-mail ou senha inválidos.' }, { status: 401 })
  }
}
