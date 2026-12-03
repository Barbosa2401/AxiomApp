import type { CollectionConfig } from 'payload'
import { isCmsAdmin, readSelf, updateSelf } from '@/access/app'

// Chief accounts (private table): only the chief themself and CMS admins can read it.
export const Chiefs: CollectionConfig = {
  slug: 'chiefs',
  labels: { singular: 'Chefe', plural: 'Chefes' },
  admin: { useAsTitle: 'email', defaultColumns: ['email', 'name'], group: 'Contas do app' },
  auth: true,
  access: {
    read: readSelf('chiefs'),
    create: ({ req }) => isCmsAdmin(req),
    update: updateSelf('chiefs'),
    delete: ({ req }) => isCmsAdmin(req),
  },
  fields: [
    { name: 'name', type: 'text', label: 'Nome', access: { update: ({ req }) => isCmsAdmin(req) } },
    {
      name: 'role',
      type: 'select',
      options: [{ label: 'Chefe', value: 'chefe' }],
      saveToJWT: true,
      admin: { hidden: true },
      access: { update: () => false },
      hooks: { beforeValidate: [() => 'chefe'] },
    },
  ],
}
