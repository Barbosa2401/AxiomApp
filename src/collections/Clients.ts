import type { CollectionConfig } from 'payload'
import { adminOnly, clientScopedRead } from '@/access/app'

export const Clients: CollectionConfig = {
  slug: 'clients',
  labels: { singular: 'Cliente', plural: 'Clientes' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'segment', 'contact'] },
  access: {
    read: clientScopedRead('id'),
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  fields: [
    { name: 'name', type: 'text', required: true, label: 'Empresa' },
    { name: 'initials', type: 'text', required: true, label: 'Iniciais', maxLength: 3 },
    { name: 'segment', type: 'text', label: 'Segmento' },
    { name: 'color', type: 'text', label: 'Cor (hex)', defaultValue: '#3b82f6' },
    { name: 'contact', type: 'text', label: 'Contato' },
    { name: 'email', type: 'email', label: 'E-mail' },
    { name: 'phone', type: 'text', label: 'Telefone' },
  ],
}
