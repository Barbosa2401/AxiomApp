import type { CollectionConfig } from 'payload'
import { isCmsAdmin, readSelf, updateSelf } from '@/access/app'

// Customer (colaborador) accounts (private table), each tied to one company.
export const Customers: CollectionConfig = {
  slug: 'customers',
  labels: { singular: 'Colaborador', plural: 'Colaboradores' },
  admin: { useAsTitle: 'email', defaultColumns: ['email', 'reportEmail', 'name', 'client', 'ticketPrefix'], group: 'Contas do app' },
  auth: true,
  access: {
    read: readSelf('customers'),
    create: ({ req }) => isCmsAdmin(req),
    update: updateSelf('customers'),
    delete: ({ req }) => isCmsAdmin(req),
  },
  hooks: {
    // Every customer account gets a unique, permanent ticket prefix: A0000, A0001...
    beforeValidate: [
      async ({ data, originalDoc, req }) => {
        const current = data?.ticketPrefix ?? originalDoc?.ticketPrefix
        if (!data || current) return data
        const last = await req.payload.find({
          collection: 'customers',
          where: { ticketPrefix: { exists: true } },
          sort: '-ticketPrefix',
          limit: 1,
          depth: 0,
          overrideAccess: true,
          req,
        })
        const n = last.docs[0]?.ticketPrefix ? parseInt(last.docs[0].ticketPrefix.slice(1), 10) + 1 : 0
        data.ticketPrefix = `A${String(n).padStart(4, '0')}`
        return data
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', label: 'Nome', access: { update: ({ req }) => isCmsAdmin(req) } },
    {
      name: 'reportEmail',
      type: 'email',
      label: 'E-mail pessoal para relatórios',
      access: { update: ({ req }) => isCmsAdmin(req) },
      admin: { description: 'Recebe os relatórios dos chamados. Se estiver vazio, será usado o e-mail de login.' },
    },
    {
      name: 'role',
      type: 'select',
      options: [{ label: 'Cliente', value: 'cliente' }],
      saveToJWT: true,
      admin: { hidden: true },
      access: { update: () => false },
      hooks: { beforeValidate: [() => 'cliente'] },
    },
    { name: 'client', type: 'relationship', relationTo: 'clients', required: true, label: 'Empresa', access: { update: ({ req }) => isCmsAdmin(req) } },
    {
      name: 'ticketPrefix',
      type: 'text',
      unique: true,
      index: true,
      label: 'Prefixo dos chamados',
      access: { update: ({ req }) => isCmsAdmin(req) },
      admin: { position: 'sidebar', readOnly: true, description: 'Gerado automaticamente (ex.: A0000).' },
    },
  ],
}
