import { getAppUser } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'

const PRIORITIES = ['crítica', 'alta', 'média', 'baixa'] as const
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export async function POST(request: Request) {
  const user = await getAppUser()
  if (!user || user.role !== 'cliente') {
    return Response.json({ error: 'Faça login como cliente para abrir um chamado.' }, { status: 401 })
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const title = str(body?.title, 160)
  const analyst = str(body?.analyst, 100)
  const priority = PRIORITIES.find((p) => p === body?.priority) ?? 'média'
  if (!title) return Response.json({ error: 'Descreva o problema no título.' }, { status: 400 })
  const dept = str(body?.dept, 80)
  if (!dept) return Response.json({ error: 'Informe o departamento.' }, { status: 400 })
  if (!analyst) return Response.json({ error: 'Escolha o analista.' }, { status: 400 })

  const payload = await getPayloadClient()

  // Reviews are mandatory: no new tickets while a finished one is still unreviewed.
  const [resolved, reviews] = await Promise.all([
    payload.find({ collection: 'tickets', user, overrideAccess: false, where: { status: { equals: 'resolvido' } }, limit: 200, depth: 0, pagination: false }),
    payload.find({ collection: 'reviews', user, overrideAccess: false, limit: 500, depth: 0, pagination: false }),
  ])
  const reviewed = new Set(reviews.docs.map((r) => String(typeof r.ticket === 'object' ? r.ticket.id : r.ticket)))
  if (resolved.docs.some((t) => t.analyst && !reviewed.has(String(t.id)))) {
    return Response.json({ error: 'Avalie o atendimento finalizado antes de abrir um novo chamado.' }, { status: 403 })
  }
  try {
    // Allowlisted fields only; owner, company, status and code are enforced by the collection.
    const doc = await payload.create({
      collection: 'tickets',
      user,
      overrideAccess: false,
      depth: 0,
      data: {
        title,
        analyst,
        priority,
        dept,
        requester: user.name || user.email,
        description: str(body?.description, 2000),
      } as never,
    })
    return Response.json({ ok: true, code: doc.code })
  } catch (e) {
    const msg = e instanceof Error && /analista/i.test(e.message) ? 'Analista inválido.' : 'Não foi possível abrir o chamado.'
    return Response.json({ error: msg }, { status: 400 })
  }
}
