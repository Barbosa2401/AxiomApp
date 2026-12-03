import { getAppUser } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'

export async function POST(request: Request) {
  const user = await getAppUser()
  if (!user || user.role !== 'chefe') return Response.json({ error: 'Não autorizado.' }, { status: 401 })
  const b = (await request.json().catch(() => null)) as { id?: unknown; decision?: unknown } | null
  const id = typeof b?.id === 'string' ? b.id : ''
  const decision = b?.decision === 'aprovado' || b?.decision === 'recusado' ? b.decision : null
  if (!id || !decision) return Response.json({ error: 'Dados inválidos.' }, { status: 400 })
  const payload = await getPayloadClient()
  try {
    await payload.update({
      collection: 'time-punches',
      id,
      user,
      overrideAccess: false,
      depth: 0,
      data: { approvalStatus: decision },
    })
    return Response.json({ ok: true })
  } catch (e) {
    return Response.json({ error: e instanceof Error && e.message.startsWith('Só') ? e.message : 'Não foi possível registrar a decisão.' }, { status: 400 })
  }
}
