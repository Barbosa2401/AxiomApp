import type { CollectionConfig, Where } from 'payload'
import { adminOnly, isAnalyst, isChief, isCmsAdmin } from '@/access/app'
import { PUNCH_LABEL, PUNCH_TYPES, dateKey, type PunchType } from '@/lib/ponto'

export const TimePunches: CollectionConfig = {
  slug: 'time-punches',
  labels: { singular: 'Batida de ponto', plural: 'Batidas de ponto' },
  admin: {
    defaultColumns: ['analyst', 'date', 'type', 'at', 'source', 'approvalStatus'],
    description: 'Batidas manuais ficam pendentes até serem aprovadas aqui (campo "Aprovação").',
  },
  access: {
    read: ({ req }) => {
      if (isCmsAdmin(req) || isChief(req)) return true
      const u = req.user as unknown as { id?: string | number } | null
      if (!isAnalyst(req) || !u) return false
      return { analyst: { equals: u.id } } as Where
    },
    create: ({ req }) => isCmsAdmin(req) || isAnalyst(req),
    update: ({ req }) => isCmsAdmin(req) || isChief(req),
    delete: adminOnly,
  },
  hooks: {
    beforeValidate: [
      // The chief can only decide on manual punches: approval status changes, nothing else.
      async ({ data, operation, req, originalDoc }) => {
        if (operation !== 'update' || !data || !isChief(req)) return data
        if (originalDoc?.source !== 'manual') throw new Error('Só batidas incluídas manualmente precisam de aprovação.')
        for (const k of Object.keys(data)) if (k !== 'approvalStatus') data[k] = (originalDoc as Record<string, unknown>)[k]
        data.reviewedBy = (req.user as unknown as { id: string | number }).id
        data.reviewedAt = new Date().toISOString()
        return data
      },
      // Analysts cannot choose owner, approval or (for app punches) type/time: the server decides.
      async ({ data, operation, req }) => {
        if (operation !== 'create' || !data || isCmsAdmin(req) || !isAnalyst(req)) return data
        const me = (req.user as unknown as { id: string | number }).id
        const now = new Date()
        const manual = data.source === 'manual'
        data.analyst = me
        data.source = manual ? 'manual' : 'app'

        let at: Date
        if (manual) {
          at = new Date(data.at as string)
          if (!data.type || Number.isNaN(at.getTime())) throw new Error('Informe o tipo e o horário da batida.')
          if (at.getTime() > now.getTime() + 60_000) throw new Error('O horário não pode estar no futuro.')
          if (now.getTime() - at.getTime() > 14 * 86_400_000) throw new Error('Só é possível incluir batidas dos últimos 14 dias.')
          if (!String(data.note ?? '').trim()) throw new Error('Informe a justificativa da batida.')
          data.approvalStatus = 'pendente'
        } else {
          at = now
          data.approvalStatus = 'aprovado'
        }
        const day = dateKey(at)

        const existing = await req.payload.find({
          collection: 'time-punches',
          where: { and: [{ analyst: { equals: me } }, { date: { equals: day } }, { approvalStatus: { not_equals: 'recusado' } }] },
          limit: 200,
          depth: 0,
          overrideAccess: true,
          req,
        })
        // One journey per day: 4 punches, and the next day starts a new one.
        const taken = new Map<PunchType, number>()
        for (const d of existing.docs) taken.set(d.type as PunchType, new Date(d.at).getTime())
        if (!manual) {
          const next = PUNCH_TYPES.find((t) => !taken.has(t))
          if (!next) throw new Error('Os 4 pontos de hoje já foram batidos. O ponto é liberado novamente amanhã.')
          data.type = next
        } else if (taken.has(data.type as PunchType)) {
          throw new Error(`"${PUNCH_LABEL[data.type as PunchType]}" já foi registrada neste dia.`)
        }
        const journey = 1

        // Keep each journey chronological so a manual punch can never create negative hours.
        const seq = new Map(taken)
        seq.set(data.type as PunchType, at.getTime())
        const ordered = PUNCH_TYPES.filter((t) => seq.has(t)).map((t) => seq.get(t)!)
        for (let i = 1; i < ordered.length; i++) {
          if (ordered[i] < ordered[i - 1]) throw new Error('O horário não respeita a ordem: entrada, ida ao almoço, volta e saída.')
        }
        data.journey = journey

        data.at = at.toISOString()
        data.date = day
        return data
      },
    ],
  },
  fields: [
    { name: 'analyst', type: 'relationship', relationTo: 'analysts', required: true, index: true, label: 'Analista' },
    { name: 'date', type: 'text', required: true, index: true, label: 'Dia (AAAA-MM-DD)' },
    { name: 'journey', type: 'number', defaultValue: 1, min: 1, label: 'Jornada do dia', admin: { readOnly: true } },
    {
      name: 'type',
      type: 'select',
      required: true,
      label: 'Tipo',
      options: PUNCH_TYPES.map((t) => ({ label: PUNCH_LABEL[t], value: t })),
    },
    { name: 'at', type: 'date', required: true, label: 'Horário', admin: { date: { pickerAppearance: 'dayAndTime' } } },
    {
      name: 'source',
      type: 'select',
      required: true,
      defaultValue: 'app',
      label: 'Origem',
      options: [
        { label: 'Batida no app', value: 'app' },
        { label: 'Inclusão manual', value: 'manual' },
      ],
    },
    {
      name: 'approvalStatus',
      type: 'select',
      required: true,
      defaultValue: 'aprovado',
      label: 'Aprovação',
      options: [
        { label: 'Aprovado', value: 'aprovado' },
        { label: 'Pendente', value: 'pendente' },
        { label: 'Recusado', value: 'recusado' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'reviewedBy', type: 'relationship', relationTo: 'chiefs', label: 'Decidido por', admin: { readOnly: true, position: 'sidebar' } },
    { name: 'reviewedAt', type: 'date', label: 'Decidido em', admin: { readOnly: true, position: 'sidebar' } },
    { name: 'note', type: 'textarea', maxLength: 500, label: 'Justificativa' },
  ],
}
