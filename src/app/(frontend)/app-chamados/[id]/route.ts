import { getAppUser } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'

// Analyst actions on a ticket: take it ("assumir") or finish it ("resolver").
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAppUser()
  if (!user || user.role !== 'analista') {
    return Response.json({ error: 'Apenas analistas podem atualizar chamados.' }, { status: 401 })
  }
  const { id } = await params
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null
  const action = body?.action
  if (action !== 'assumir' && action !== 'resolver') {
    return Response.json({ error: 'Ação inválida.' }, { status: 400 })
  }
  const payload = await getPayloadClient()
  try {
    await payload.update({
      collection: 'tickets',
      id,
      user,
      overrideAccess: false,
      depth: 0,
      data: action === 'resolver' ? { status: 'resolvido' } : { status: 'em andamento', analyst: user.id },
    })
    return Response.json({ ok: true })
  } catch {
    return Response.json({ error: 'Não foi possível atualizar o chamado.' }, { status: 400 })
  }
}
