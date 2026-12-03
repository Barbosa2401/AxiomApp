import { cookies } from 'next/headers'
import type { Analyst, Chief, Customer } from '@/payload-types'
import { getPayloadClient } from '@/lib/payload'

const COOKIE = 'app-session'

export type AppUser = Analyst | Chief | Customer
export type AppRole = 'analista' | 'chefe' | 'cliente'
export const COLLECTION_BY_ROLE = { analista: 'analysts', chefe: 'chiefs', cliente: 'customers' } as const
const APP_COLLECTIONS = new Set<string>(Object.values(COLLECTION_BY_ROLE))

/** Current app user (isolated from CMS admin cookies), or null. */
export async function getAppUser(): Promise<AppUser | null> {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
  if (!user || !APP_COLLECTIONS.has(user.collection)) return null
  return user as unknown as AppUser
}

export async function appLogin(role: AppRole, email: string, password: string) {
  const payload = await getPayloadClient()
  return payload.login({ collection: COLLECTION_BY_ROLE[role], data: { email, password } })
}

export async function setSessionCookie(token: string, exp?: number) {
  ;(await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    expires: exp ? new Date(exp * 1000) : undefined,
  })
}

export async function clearSessionCookie() {
  ;(await cookies()).set(COOKIE, '', { httpOnly: true, secure: true, sameSite: 'none', path: '/', maxAge: 0 })
}
