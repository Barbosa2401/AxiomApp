import type { CollectionConfig, RelationshipFieldSingleValidation } from 'payload'
import { adminOnly, isAnalyst, ticketReportsRead } from '@/access/app'

const idOf = (value: unknown) => {
  if (typeof value !== 'object' || !value) return value as string | number
  return ((value as { value?: string | number }).value ?? (value as { id?: string | number }).id) as string | number
}

const resolvedTicketValidation: RelationshipFieldSingleValidation = async (value, { req }) => {
  if (!value) return 'Informe o chamado.'
  try {
    const ticket = await req.payload.findByID({
      collection: 'tickets',
      id: idOf(value),
      depth: 0,
      overrideAccess: true,
      req,
    })
    if (ticket.status !== 'resolvido') return 'O relatório só pode ser criado para um chamado resolvido.'
    if (!ticket.openedBy) return 'O chamado não possui um colaborador responsável.'
    if (!ticket.analyst || String(idOf(ticket.analyst)) !== String(req.user?.id)) {
      return 'Somente o analista responsável pode criar o relatório.'
    }
    return true
  } catch {
    return 'Chamado inválido.'
  }
}

export const TicketReports: CollectionConfig = {
  slug: 'ticket-reports',
  labels: { singular: 'Relatório de chamado', plural: 'Relatórios de chamados' },
  admin: {
    useAsTitle: 'ticketCode',
    defaultColumns: ['ticketCode', 'title', 'customer', 'analystName', 'resolvedAt'],
    group: 'Atendimento',
  },
  access: {
    read: ticketReportsRead,
    create: ({ req }) => isAnalyst(req),
    update: adminOnly,
    delete: adminOnly,
  },
  hooks: {
    beforeValidate: [
      async ({ data, operation, req }) => {
        if (operation !== 'create' || !data || !isAnalyst(req) || !data.ticket) return data
        const ticket = await req.payload.findByID({
          collection: 'tickets',
          id: idOf(data.ticket),
          depth: 0,
          overrideAccess: true,
          req,
        })
        const analyst = req.user as unknown as { id: string | number; name?: string | null; email?: string }
        data.ticket = ticket.id
        data.ticketCode = ticket.code
        data.customer = idOf(ticket.openedBy)
        data.client = idOf(ticket.client)
        data.analyst = analyst.id
        data.analystName = analyst.name || analyst.email
        data.title = ticket.title
        data.requester = ticket.requester
        data.department = ticket.dept
        data.priority = ticket.priority
        data.description = ticket.description
        data.resolvedAt = ticket.resolvedAt || new Date().toISOString()
        return data
      },
    ],
  },
  fields: [
    {
      name: 'ticket',
      type: 'relationship',
      relationTo: 'tickets',
      required: true,
      unique: true,
      index: true,
      label: 'Chamado',
      validate: resolvedTicketValidation,
    },
    { name: 'ticketCode', type: 'text', required: true, unique: true, index: true, label: 'Código do chamado' },
    {
      name: 'customer',
      type: 'relationship',
      relationTo: 'customers',
      required: true,
      index: true,
      label: 'Colaborador',
      validate: (async (value, { req }) => {
        if (!value) return 'Colaborador obrigatório.'
        try {
          await req.payload.findByID({ collection: 'customers', id: idOf(value), depth: 0, overrideAccess: true, req })
          return true
        } catch {
          return 'Colaborador inválido.'
        }
      }) as RelationshipFieldSingleValidation,
    },
    { name: 'client', type: 'relationship', relationTo: 'clients', required: true, index: true, label: 'Empresa' },
    { name: 'analyst', type: 'relationship', relationTo: 'analysts', required: true, index: true, label: 'Analista' },
    { name: 'analystName', type: 'text', required: true, label: 'Nome do analista' },
    { name: 'title', type: 'text', required: true, label: 'Título' },
    { name: 'requester', type: 'text', label: 'Solicitante' },
    { name: 'department', type: 'text', label: 'Departamento' },
    { name: 'priority', type: 'text', required: true, label: 'Prioridade' },
    { name: 'description', type: 'textarea', label: 'Descrição do chamado' },
    { name: 'resolution', type: 'textarea', required: true, minLength: 3, maxLength: 3000, label: 'O que foi feito' },
    { name: 'resolvedAt', type: 'date', required: true, label: 'Resolvido em' },
  ],
}
