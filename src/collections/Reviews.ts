import type { CollectionConfig, Validate } from 'payload'
import { adminOnly, isCmsAdmin, isCustomer, reviewsRead } from '@/access/app'

const stars: Validate<number> = (v) =>
  Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5 ? true : 'Nota de 1 a 5'

const idOf = (v: unknown) =>
  (typeof v === 'object' && v ? ((v as { id?: string | number }).id ?? (v as { value?: string | number }).value) : v) as
    | string
    | number
    | undefined

export const Reviews: CollectionConfig = {
  slug: 'reviews',
  labels: { singular: 'Avaliação', plural: 'Avaliações' },
  admin: { defaultColumns: ['ticket', 'analyst', 'analystRating', 'serviceRating', 'createdAt'] },
  access: {
    read: reviewsRead,
    create: ({ req }) => isCmsAdmin(req) || isCustomer(req),
    update: adminOnly,
    delete: adminOnly,
  },
  hooks: {
    beforeValidate: [
      // Customers can only review their own resolved tickets; ownership fields are server-owned.
      async ({ data, operation, req }) => {
        if (operation !== 'create' || !data || !isCustomer(req)) return data
        const user = req.user as unknown as { id: string | number }
        const ticket = await req.payload.findByID({
          collection: 'tickets',
          id: idOf(data.ticket) as string | number,
          depth: 0,
          overrideAccess: true,
          req,
        })
        if (String(idOf(ticket.openedBy)) !== String(user.id)) throw new Error('Chamado inválido.')
        if (ticket.status !== 'resolvido') throw new Error('O chamado ainda não foi finalizado.')
        if (!ticket.analyst) throw new Error('Chamado sem analista.')
        data.author = user.id
        data.analyst = idOf(ticket.analyst)
        data.client = idOf(ticket.client)
        return data
      },
    ],
  },
  fields: [
    { name: 'ticket', type: 'relationship', relationTo: 'tickets', required: true, unique: true, index: true, label: 'Chamado' },
    { name: 'analyst', type: 'relationship', relationTo: 'analysts', required: true, index: true, label: 'Analista avaliado' },
    { name: 'author', type: 'relationship', relationTo: 'customers', required: true, label: 'Avaliado por' },
    { name: 'client', type: 'relationship', relationTo: 'clients', label: 'Empresa' },
    { name: 'serviceRating', type: 'number', required: true, min: 1, max: 5, validate: stars, label: 'Nota do atendimento' },
    { name: 'analystRating', type: 'number', required: true, min: 1, max: 5, validate: stars, label: 'Nota do analista' },
    { name: 'improvements', type: 'textarea', maxLength: 1000, label: 'O que podemos melhorar' },
  ],
}
