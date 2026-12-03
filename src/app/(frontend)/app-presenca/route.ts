import { getAppUser } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'

const STATUSES = ['online', 'offline', 'break'] as const

export async function POST(request: Request) {
  const user = await getAppUser()
  if (!user || user.role !== 'analista') return Response.json({ error: 'Não autorizado.' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { status?: unknown } | null
  const status = STATUSES.find((s) => s === body?.status)
  if (!status) return Response.json({ error: 'Status inválido.' }, { status: 400 })
  const payload = await getPayloadClient()
  try {
    await payload.update({ collection: 'analysts', id: user.id, user, overrideAccess: false, depth: 0, data: { presence: status } })
    return Response.json({ ok: true })
  } catch {
    return Response.json({ error: 'Não foi possível atualizar o status.' }, { status: 400 })
  }
}
