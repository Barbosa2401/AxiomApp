import { getAppUser } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'
import { PUNCH_TYPES, fromLocal } from '@/lib/ponto'

const PRESENCE_AFTER = { entrada: 'online', saida_almoco: 'break', volta_almoco: 'online', saida: 'offline' } as const

export async function POST(request: Request) {
  const user = await getAppUser()
  if (!user || user.role !== 'analista') return Response.json({ error: 'Não autorizado.' }, { status: 401 })
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const payload = await getPayloadClient()

  try {
    if (b?.action === 'bater') {
      // Type and time are decided by the collection (next missing punch, current time).
      const doc = await payload.create({
        collection: 'time-punches',
        user,
        overrideAccess: false,
        depth: 0,
        data: { source: 'app' } as never,
      })
      await payload.update({
        collection: 'analysts',
        id: user.id,
        user,
        overrideAccess: false,
        depth: 0,
        data: { presence: PRESENCE_AFTER[doc.type] },
      })
      return Response.json({ ok: true, type: doc.type })
    }

    if (b?.action === 'incluir') {
      const type = PUNCH_TYPES.find((t) => t === b.type)
      const date = typeof b.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : ''
      const time = typeof b.time === 'string' && /^\d{2}:\d{2}$/.test(b.time) ? b.time : ''
      const note = typeof b.note === 'string' ? b.note.trim().slice(0, 500) : ''
      if (!type || !date || !time) return Response.json({ error: 'Informe tipo, data e horário.' }, { status: 400 })
      if (!note) return Response.json({ error: 'Informe a justificativa.' }, { status: 400 })
      await payload.create({
        collection: 'time-punches',
        user,
        overrideAccess: false,
        depth: 0,
        data: { source: 'manual', type, note, at: fromLocal(date, time).toISOString() } as never,
      })
      return Response.json({ ok: true })
    }
    return Response.json({ error: 'Ação inválida.' }, { status: 400 })
  } catch (e) {
    const msg = e instanceof Error && e.message && !/^(The following|Os campos)/.test(e.message) ? e.message : 'Não foi possível registrar o ponto.'
    return Response.json({ error: msg }, { status: 400 })
  }
}
