import type { Access, PayloadRequest, Where } from 'payload'

type Req = PayloadRequest

// Three independent account tables: analysts, chiefs (chefes) and customers (colaboradores).
const coll = (req: Req) => (req.user as unknown as { collection?: string } | null)?.collection
const uid = (req: Req) => (req.user as unknown as { id?: string | number } | null)?.id

export const isCmsAdmin = (req: Req) => coll(req) === 'admins'
export const isAnalyst = (req: Req) => coll(req) === 'analysts'
export const isChief = (req: Req) => coll(req) === 'chiefs'

function customerClientId(req: Req): string | number | null {
  if (coll(req) !== 'customers') return null
  const c = (req.user as unknown as { client?: { id?: string | number } | string | number | null }).client
  if (!c) return null
  return typeof c === 'object' ? (c.id ?? null) : c
}

export const isCustomer = (req: Req) => customerClientId(req) != null

export const adminOnly: Access = ({ req }) => isCmsAdmin(req)

/** Each account can read only its own record (CMS admins read all). */
export const readSelf =
  (slug: 'analysts' | 'chiefs' | 'customers', extra?: (req: Req) => boolean): Access =>
  ({ req }) => {
    if (isCmsAdmin(req) || extra?.(req)) return true
    if (coll(req) !== slug) return false
    return { id: { equals: uid(req) } } as Where
  }

/** Each account may update its own record (CMS admins update all). */
export const updateSelf =
  (slug: 'analysts' | 'chiefs' | 'customers'): Access =>
  ({ req, id }) =>
    isCmsAdmin(req) || (coll(req) === slug && String(uid(req)) === String(id))

/** Analysts, chiefs and CMS admins see everything; customers only their own company. */
export const clientScopedRead =
  (field: string): Access =>
  ({ req }) => {
    if (isCmsAdmin(req) || isAnalyst(req) || isChief(req)) return true
    const id = customerClientId(req)
    if (id == null) return false
    return { [field]: { equals: id } } as Where
  }

/** Customers only read the tickets they opened themselves. */
export const ownTicketsRead: Access = ({ req }) => {
  if (isCmsAdmin(req) || isAnalyst(req) || isChief(req)) return true
  if (coll(req) !== 'customers') return false
  return { openedBy: { equals: uid(req) } } as Where
}

/** Reviews: chiefs read all; analysts only theirs; customers only those they wrote. */
export const reviewsRead: Access = ({ req }) => {
  if (isCmsAdmin(req) || isChief(req)) return true
  if (isAnalyst(req)) return { analyst: { equals: uid(req) } } as Where
  if (coll(req) === 'customers') return { author: { equals: uid(req) } } as Where
  return false
}

/** Ticket reports: operational staff read all; customers only reports for tickets they opened. */
export const ticketReportsRead: Access = ({ req }) => {
  if (isCmsAdmin(req) || isAnalyst(req) || isChief(req)) return true
  if (coll(req) !== 'customers') return false
  return { customer: { equals: uid(req) } } as Where
}
