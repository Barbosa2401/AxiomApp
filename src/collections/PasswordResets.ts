import type { CollectionConfig } from 'payload'

// Server-side only: verification codes and reset tokens are stored hashed and never exposed through the API.
export const PasswordResets: CollectionConfig = {
  slug: 'password-resets',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'role', type: 'select', required: true, options: ['analista', 'chefe', 'cliente'], index: true },
    { name: 'email', type: 'text', required: true, index: true },
    { name: 'salt', type: 'text', required: true },
    { name: 'codeHash', type: 'text', required: true },
    { name: 'expiresAt', type: 'date', required: true },
    { name: 'attempts', type: 'number', defaultValue: 0 },
    { name: 'verified', type: 'checkbox', defaultValue: false },
    { name: 'tokenHash', type: 'text' },
    { name: 'tokenExpiresAt', type: 'date' },
    { name: 'usedAt', type: 'date' },
  ],
}
