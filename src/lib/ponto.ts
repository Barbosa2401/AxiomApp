export const PUNCH_TYPES = ['entrada', 'saida_almoco', 'volta_almoco', 'saida'] as const
export type PunchType = (typeof PUNCH_TYPES)[number]

export const PUNCH_LABEL: Record<PunchType, string> = {
  entrada: 'Entrada',
  saida_almoco: 'Ida para o almoço',
  volta_almoco: 'Volta do almoço',
  saida: 'Saída',
}

const TZ = 'America/Sao_Paulo'

/** YYYY-MM-DD in São Paulo time. */
export const dateKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)

/** HH:MM in São Paulo time. */
export const timeLabel = (d: Date) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(d)

/** Brazil has no DST, so São Paulo is a fixed UTC-3. */
export const fromLocal = (date: string, time: string) => new Date(`${date}T${time}:00-03:00`)

/** Minutes worked from approved punches, summed over every journey of the day:
 *  (lunch out - in) + (out - lunch back) for each journey. */
export function workedMinutes(punches: { type: string; at: string; journey?: number | null }[]) {
  const journeys = new Map<number, { type: string; at: string }[]>()
  for (const p of punches) {
    const j = p.journey ?? 1
    journeys.set(j, [...(journeys.get(j) ?? []), p])
  }
  let ms = 0
  for (const list of journeys.values()) {
    const at = (t: PunchType) => {
      const p = list.find((x) => x.type === t)
      return p ? new Date(p.at).getTime() : null
    }
    const [e, sa, va, s] = PUNCH_TYPES.map(at)
    if (e != null && sa != null) ms += sa - e
    if (va != null && s != null) ms += s - va
  }
  return Math.max(0, Math.round(ms / 60000))
}
