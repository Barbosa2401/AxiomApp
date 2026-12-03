import { getAppUser } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'
import { analyzeDay } from '@/lib/gestao'

// Chief only: per-analyst punches vs. online/break/offline history for one day.
export async function GET(request: Request) {
  const user = await getAppUser()
  if (!user || user.role !== 'chefe') return Response.json({ error: 'Não autorizado.' }, { status: 401 })
  const date = new URL(request.url).searchParams.get('date') ?? ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: 'Data inválida.' }, { status: 400 })
  const payload = await getPayloadClient()
  return Response.json({ analysts: await analyzeDay(payload, user, date) })
}
