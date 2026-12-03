import type { Payload } from 'payload'
import type { Chief } from '@/payload-types'
import { PUNCH_TYPES, fromLocal, timeLabel, workedMinutes } from '@/lib/ponto'

export type Segment = { status: string; from: string; to: string; minutes: number; fromPct: number; widthPct: number }
export type DayAnalysis = {
  id: string
  name: string
  presence: string
  punches: { type: string; time: string; source: string; status: string; journey: number }[]
  workedMinutes: number
  onlineMinutes: number
  breakMinutes: number
  offlineMinutes: number
  onlineInShift: number
  flags: string[]
  segments: Segment[]
}

const MIN = 60_000
const idOf = (v: unknown) => String(typeof v === 'object' && v ? (v as { id: string | number }).id : v)
const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0))

export async function analyzeDay(payload: Payload, user: Chief, date: string): Promise<DayAnalysis[]> {
  const dayStart = fromLocal(date, '00:00').getTime()
  const dayEnd = dayStart + 24 * 60 * MIN
  const now = Date.now()
  const end = Math.min(dayEnd, now)

  const analysts = await payload.find({
    collection: 'analysts',
    user,
    overrideAccess: false,
    limit: 200,
    depth: 0,
    pagination: false,
    sort: 'name',
  })
  const [punches, logs] = await Promise.all([
    payload.find({ collection: 'time-punches', user, overrideAccess: false, where: { date: { equals: date } }, limit: 2000, depth: 0, pagination: false }),
    payload.find({
      collection: 'presence-logs',
      user,
      overrideAccess: false,
      where: { and: [{ at: { greater_than_equal: new Date(dayStart).toISOString() } }, { at: { less_than: new Date(dayEnd).toISOString() } }] },
      sort: 'at',
      limit: 5000,
      depth: 0,
      pagination: false,
    }),
  ])

  const result: DayAnalysis[] = []
  for (const a of analysts.docs) {
    const aid = String(a.id)
    const mine = punches.docs.filter((p) => idOf(p.analyst) === aid && p.approvalStatus !== 'recusado')
    const approved = mine.filter((p) => p.approvalStatus === 'aprovado')
    const pending = mine.filter((p) => p.approvalStatus === 'pendente')

    // Status at the start of the day = last change before it (offline when none).
    const prev = await payload.find({
      collection: 'presence-logs',
      user,
      overrideAccess: false,
      where: { and: [{ analyst: { equals: aid } }, { at: { less_than: new Date(dayStart).toISOString() } }] },
      sort: '-at',
      limit: 1,
      depth: 0,
    })
    let status: string = prev.docs[0]?.status ?? 'offline'
    let cursor = dayStart
    const raw: { status: string; from: number; to: number }[] = []
    if (end > dayStart) {
      for (const l of logs.docs.filter((l) => idOf(l.analyst) === aid)) {
        const t = new Date(l.at).getTime()
        if (t > end) break
        if (t > cursor) raw.push({ status, from: cursor, to: t })
        status = l.status
        cursor = Math.max(cursor, t)
      }
      if (end > cursor) raw.push({ status, from: cursor, to: end })
    }
    const segments: Segment[] = raw
      .filter((s) => s.to - s.from >= MIN)
      .map((s) => ({
        status: s.status,
        from: timeLabel(new Date(s.from)),
        to: timeLabel(new Date(s.to)),
        minutes: Math.round((s.to - s.from) / MIN),
        fromPct: ((s.from - dayStart) / (dayEnd - dayStart)) * 100,
        widthPct: ((s.to - s.from) / (dayEnd - dayStart)) * 100,
      }))
    const sum = (st: string) => Math.round(raw.filter((s) => s.status === st).reduce((x, s) => x + (s.to - s.from), 0) / MIN)

    // Shift windows from approved punches (work periods, lunch excluded), one set per journey.
    const windows: [number, number][] = []
    const journeyIds = Array.from(new Set(approved.map((p) => (p as { journey?: number | null }).journey ?? 1))).sort((x, y) => x - y)
    for (const j of journeyIds) {
      const at = (t: string) => {
        const p = approved.find((x) => ((x as { journey?: number | null }).journey ?? 1) === j && x.type === t)
        return p ? new Date(p.at).getTime() : null
      }
      const [e, sa, va, s] = PUNCH_TYPES.map(at)
      if (e != null) windows.push([e, sa ?? s ?? end])
      if (va != null) windows.push([va, s ?? end])
    }
    const inShift = (st: string) =>
      Math.round(windows.reduce((x, [w0, w1]) => x + raw.filter((r) => r.status === st).reduce((y, r) => y + overlap(r.from, r.to, w0, Math.max(w0, w1)), 0), 0) / MIN)
    const shiftTotal = Math.round(windows.reduce((x, [w0, w1]) => x + Math.max(0, w1 - w0), 0) / MIN)
    const onlineInShift = inShift('online')
    const onlineTotal = sum('online')

    const flags: string[] = []
    const fmt = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min`
    if (!approved.length && onlineTotal >= 5) flags.push(`Ficou online ${fmt(onlineTotal)} sem ponto batido`)
    if (approved.length && onlineTotal - onlineInShift > 10) flags.push(`Online ${fmt(onlineTotal - onlineInShift)} fora do expediente batido`)
    if (shiftTotal && inShift('offline') > 15) flags.push(`Ficou ${fmt(inShift('offline'))} offline durante o expediente`)
    if (shiftTotal && inShift('break') > 30) flags.push(`${fmt(inShift('break'))} em break durante o expediente`)
    if (pending.length) flags.push(`${pending.length} batida(s) incluída(s) aguardando aprovação`)
    if (!flags.length && approved.length) flags.push('Horários conferem')

    result.push({
      id: aid,
      name: a.name || a.email,
      presence: a.presence ?? 'offline',
      punches: mine
        .map((p) => ({ type: p.type, time: timeLabel(new Date(p.at)), source: p.source, status: p.approvalStatus, journey: p.journey ?? 1 }))
        .sort((x, y) => x.journey - y.journey || PUNCH_TYPES.indexOf(x.type as (typeof PUNCH_TYPES)[number]) - PUNCH_TYPES.indexOf(y.type as (typeof PUNCH_TYPES)[number])),
      workedMinutes: workedMinutes(approved.map((p) => ({ type: p.type, at: p.at, journey: p.journey }))),
      onlineMinutes: onlineTotal,
      breakMinutes: sum('break'),
      offlineMinutes: sum('offline'),
      onlineInShift,
      flags,
      segments,
    })
  }
  return result
}
