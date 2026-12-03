import type { CollectionConfig, RelationshipFieldSingleValidation } from 'payload'
import { adminOnly, isAnalyst, isCmsAdmin, isCustomer, ownTicketsRead } from '@/access/app'

export const Tickets: CollectionConfig = {
  slug: 'tickets',
  labels: { singular: 'Chamado', plural: 'Chamados' },
  admin: { useAsTitle: 'title', defaultColumns: ['code', 'title', 'client', 'priority', 'status'] },
  access: {
    read: ownTicketsRead,
    create: ({ req }) => isCmsAdmin(req) || isCustomer(req),
    update: ({ req }) => isCmsAdmin(req) || isAnalyst(req),
    delete: adminOnly,
  },
  hooks: {
    // Code = requester prefix + per-requester sequence, e.g. A0000-0001.
    beforeValidate: [
      // Analysts may only change status and (take) the analyst assignment, and only to themselves.
      async ({ data, operation, req, originalDoc }) => {
        if (operation !== 'update' || !data || !isAnalyst(req)) return data
        const me = (req.user as unknown as { id: string | number }).id
        const keep = new Set(['status', 'analyst', 'resolvedAt'])
        for (const k of Object.keys(data)) if (!keep.has(k) && originalDoc) data[k] = (originalDoc as Record<string, unknown>)[k]
        if (data.analyst && String(data.analyst) !== String(me)) delete data.analyst
        if (data.status === 'resolvido' && originalDoc?.status !== 'resolvido') {
          data.resolvedAt = new Date().toISOString()
          if (!originalDoc?.analyst && !data.analyst) data.analyst = me
        }
        return data
      },
      // Customers can open tickets, but ownership and workflow fields are server-owned.
      async ({ data, operation, req }) => {
        if (operation !== 'create' || !data || !isCustomer(req)) return data
        const u = req.user as unknown as { id: string | number; client?: { id: string | number } | string | number }
        data.openedBy = u.id
        data.client = typeof u.client === 'object' ? u.client?.id : u.client
        data.status = 'aberto'
        data.slaOk = true
        delete data.code
        delete data.sla
        delete data.openedLabel
        return data
      },
      async ({ data, operation, req }) => {
        if (operation !== 'create' || !data || data.code || !data.openedBy) return data
        const opener = await req.payload.findByID({
          collection: 'customers',
          id: data.openedBy,
          depth: 0,
          overrideAccess: true,
          req,
        })
        const prefix = (opener as { ticketPrefix?: string | null }).ticketPrefix
        if (!prefix) return data
        const last = await req.payload.find({
          collection: 'tickets',
          where: { code: { like: `${prefix}-` } },
          sort: '-code',
          limit: 1,
          depth: 0,
          overrideAccess: true,
          req,
        })
        const n = last.docs[0]?.code ? parseInt(last.docs[0].code.split('-')[1] ?? '0', 10) : 0
        data.code = `${prefix}-${String(n + 1).padStart(4, '0')}`
        return data
      },
    ],
  },
  fields: [
    {
      name: 'code',
      type: 'text',
      unique: true,
      index: true,
      label: 'Código (gerado automaticamente)',
      admin: { description: 'Gerado a partir do prefixo de quem abriu o chamado, ex.: A0000-0001.' },
    },
    {
      name: 'analyst',
      type: 'relationship',
      relationTo: 'analysts',
      index: true,
      label: 'Analista responsável',
      validate: (async (value, { req }) => {
        if (!value) return true
        const raw = value as unknown
        const id = (typeof raw === 'object' && raw ? (raw as { value?: string | number; id?: string | number }).value ?? (raw as { id?: string | number }).id : raw) as string | number
        try {
          await req.payload.findByID({ collection: 'analysts', id, depth: 0, overrideAccess: true })
          return true
        } catch {
          return 'Analista inválido'
        }
      }) as RelationshipFieldSingleValidation,
    },
    {
      name: 'openedBy',
      type: 'relationship',
      relationTo: 'customers',
      index: true,
      label: 'Aberto por',
      // Custom validation (system read) so analysts can update tickets without reading customer accounts.
      validate: (async (value, { req }) => {
        if (!value) return true
        const raw = value as unknown
        const id = (typeof raw === 'object' && raw ? ((raw as { value?: string | number }).value ?? (raw as { id?: string | number }).id) : raw) as string | number
        try {
          await req.payload.findByID({ collection: 'customers', id, depth: 0, overrideAccess: true })
          return true
        } catch {
          return 'Usuário inválido'
        }
      }) as RelationshipFieldSingleValidation,
    },
    { name: 'title', type: 'text', required: true, label: 'Título' },
    { name: 'client', type: 'relationship', relationTo: 'clients', required: true, index: true, label: 'Cliente' },
    {
      name: 'resolvedAt',
      type: 'date',
      label: 'Resolvido em',
      admin: { readOnly: true, position: 'sidebar' },
    },
    { name: 'description', type: 'textarea', label: 'Descrição' },
    { name: 'requester', type: 'text', label: 'Solicitante' },
    { name: 'dept', type: 'text', label: 'Departamento' },
    { name: 'category', type: 'text', label: 'Categoria' },
    {
      name: 'priority',
      type: 'select',
      required: true,
      defaultValue: 'média',
      options: ['crítica', 'alta', 'média', 'baixa'],
      label: 'Prioridade',
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'aberto',
      options: ['aberto', 'em andamento', 'aguardando', 'resolvido'],
      label: 'Status',
    },
    { name: 'openedLabel', type: 'text', label: 'Aberto (ex.: há 12 min)' },
    { name: 'sla', type: 'text', label: 'SLA (texto)' },
    { name: 'slaOk', type: 'checkbox', defaultValue: true, label: 'SLA dentro do prazo' },
  ],
}
