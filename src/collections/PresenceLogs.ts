import type { CollectionConfig } from 'payload'
import { isChief, isCmsAdmin } from '@/access/app'

// Append-only history of analyst status changes (written by a hook on Users).
export const PresenceLogs: CollectionConfig = {
  slug: 'presence-logs',
  labels: { singular: 'Registro de status', plural: 'Registros de status' },
  admin: { defaultColumns: ['analyst', 'status', 'at'] },
  access: {
    read: ({ req }) => isCmsAdmin(req) || isChief(req),
    create: () => false,
    update: () => false,
    delete: ({ req }) => isCmsAdmin(req),
  },
  fields: [
    { name: 'analyst', type: 'relationship', relationTo: 'analysts', required: true, index: true, label: 'Analista' },
    {
      name: 'status',
      type: 'select',
      required: true,
      label: 'Status',
      options: [
        { label: 'Online', value: 'online' },
        { label: 'Offline', value: 'offline' },
        { label: 'Break', value: 'break' },
      ],
    },
    { name: 'at', type: 'date', required: true, index: true, label: 'Quando', admin: { date: { pickerAppearance: 'dayAndTime' } } },
  ],
}
