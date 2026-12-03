import type { CollectionConfig } from 'payload'
import { isChief, isCmsAdmin, readSelf, updateSelf } from '@/access/app'

// Analyst accounts (private table). Chiefs can read them; customers and other roles cannot.
export const Analysts: CollectionConfig = {
  slug: 'analysts',
  labels: { singular: 'Analista', plural: 'Analistas' },
  admin: { useAsTitle: 'email', defaultColumns: ['email', 'name', 'presence'], group: 'Contas do app' },
  auth: true,
  access: {
    read: readSelf('analysts', isChief),
    create: ({ req }) => isCmsAdmin(req),
    update: updateSelf('analysts'),
    delete: ({ req }) => isCmsAdmin(req),
  },
  hooks: {
    // Record every status change so the chief can compare it with the punched hours.
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation !== 'update' || doc.presence === previousDoc?.presence || !doc.presence) return doc
        await req.payload.create({
          collection: 'presence-logs',
          data: { analyst: doc.id, status: doc.presence, at: new Date().toISOString() },
          overrideAccess: true,
          req,
        })
        return doc
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', label: 'Nome', access: { update: ({ req }) => isCmsAdmin(req) } },
    {
      name: 'role',
      type: 'select',
      options: [{ label: 'Analista', value: 'analista' }],
      saveToJWT: true,
      admin: { hidden: true },
      access: { update: () => false },
      hooks: { beforeValidate: [() => 'analista'] },
    },
    {
      name: 'presence',
      type: 'select',
      defaultValue: 'offline',
      label: 'Status',
      options: [
        { label: 'Online', value: 'online' },
        { label: 'Offline', value: 'offline' },
        { label: 'Break', value: 'break' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
}
