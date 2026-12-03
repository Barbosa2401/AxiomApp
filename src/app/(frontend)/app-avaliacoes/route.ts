import { getAppUser } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'

const idOf = (v: unknown) => String(typeof v === 'object' && v ? (v as { id: string | number }).id : v)

// Resolved tickets opened by the signed-in customer that still have no review.
export async function GET() {
  const user = await getAppUser()
  if (!user || user.role !== 'cliente') return Response.json({ pending: [] })
  const payload = await getPayloadClient()
  const [tickets, reviews] = await Promise.all([
    payload.find({
      collection: 'tickets',
      user,
      overrideAccess: false,
      where: { status: { equals: 'resolvido' } },
      limit: 100,
      depth: 0,
      pagination: false,
      sort: '-resolvedAt',
    }),
    payload.find({ collection: 'reviews', user, overrideAccess: false, limit: 500, depth: 0, pagination: false }),
  ])
  const done = new Set(reviews.docs.map((r) => idOf(r.ticket)))
  const open = tickets.docs.filter((t) => !done.has(String(t.id)) && t.analyst)
  const names = new Map<string, string>()
  if (open.length) {
    const analysts = await payload.find({
      collection: 'analysts',
      where: { id: { in: open.map((t) => idOf(t.analyst)) } },
      select: { name: true, email: true },
      depth: 0,
      limit: 100,
      overrideAccess: true,
    })
    analysts.docs.forEach((a) => names.set(String(a.id), a.name || a.email))
  }
  return Response.json({
    pending: open.map((t) => ({
      id: String(t.id),
      code: t.code ?? '',
      title: t.title,
      analyst: names.get(idOf(t.analyst)) ?? 'Analista',
    })),
  })
}

export async function POST(request: Request) {
  const user = await getAppUser()
  if (!user || user.role !== 'cliente') {
    return Response.json({ error: 'Faça login como cliente.' }, { status: 401 })
  }
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const star = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5 ? v : null)
  const serviceRating = star(b?.serviceRating)
  const analystRating = star(b?.analystRating)
  const ticket = typeof b?.ticket === 'string' ? b.ticket : ''
  const improvements = typeof b?.improvements === 'string' ? b.improvements.trim().slice(0, 1000) : ''
  if (!ticket || !serviceRating || !analystRating) {
    return Response.json({ error: 'Dê uma nota de 1 a 5 para o atendimento e para o analista.' }, { status: 400 })
  }
  const payload = await getPayloadClient()
  try {
    // Author, analyst and company are set by the collection from the ticket, not from the request.
    await payload.create({
      collection: 'reviews',
      user,
      overrideAccess: false,
      depth: 0,
      data: { ticket, serviceRating, analystRating, improvements } as never,
    })
    return Response.json({ ok: true })
  } catch {
    return Response.json({ error: 'Não foi possível enviar a avaliação (ela pode já ter sido enviada).' }, { status: 400 })
  }
}
