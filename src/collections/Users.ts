import type { CollectionConfig } from 'payload'

// Legacy table kept only because the managed backend still registers it. It holds no data and
// nobody can read or write it: accounts now live in analysts, chiefs and customers.
export const Users: CollectionConfig = {
  slug: 'users',
  admin: { hidden: true },
  auth: true,
  access: {
    read: () => false,
    create: () => false,
    update: () => false,
    delete: () => false,
    admin: () => false,
  },
  fields: [],
}
