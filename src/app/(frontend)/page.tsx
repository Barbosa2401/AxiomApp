import { getAppUser } from "@/lib/app-auth"
import { getPayloadClient } from "@/lib/payload"
import { dateKey, timeLabel, workedMinutes } from "@/lib/ponto"
import HelpDesk, { ChiefApp, Login, type ApprovalEntry, type RankingEntry, type Analyst, type Client, type CustomerReport, type MonthlyStats, type PontoData, type ReviewsSummary, type Ticket } from "@/components/HelpDesk"

export const dynamic = "force-dynamic"

function relative(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (min < 1) return "agora"
  if (min < 60) return `há ${min} min`
  if (min < 1440) return `há ${Math.round(min / 60)}h`
  return `há ${Math.round(min / 1440)} dia(s)`
}

export default async function HomePage() {
  const user = await getAppUser()

  if (!user) {
    return (
      <main className="mx-auto h-dvh max-w-[430px] overflow-hidden">
        <Login />
      </main>
    )
  }

  const payload = await getPayloadClient()

  if (user.role === "chefe") {
    // Chief: read-only ranking. Score weights: 5★ +2, 4★ +1, 3★ 0, 2★ -1, 1★ -2.
    const [analystsRes, reviewsRes, resolvedRes, manualRes] = await Promise.all([
      payload.find({ collection: "analysts", user, overrideAccess: false, limit: 200, depth: 0, pagination: false }),
      payload.find({ collection: "reviews", user, overrideAccess: false, limit: 5000, depth: 0, pagination: false }),
      payload.find({ collection: "tickets", user, overrideAccess: false, where: { status: { equals: "resolvido" } }, limit: 10000, depth: 0, pagination: false }),
      payload.find({ collection: "time-punches", user, overrideAccess: false, where: { source: { equals: "manual" } }, sort: "-createdAt", limit: 100, depth: 0, pagination: false }),
    ])
    const idOf = (v: unknown) => String(typeof v === "object" && v ? (v as { id: string | number }).id : v)
    const weight: Record<number, number> = { 5: 2, 4: 1, 3: 0, 2: -1, 1: -2 }
    const ranking: RankingEntry[] = analystsRes.docs.map((a) => {
      const mine = reviewsRes.docs.filter((r) => idOf(r.analyst) === String(a.id))
      const counts = [5, 4, 3, 2, 1].map((star) => ({ star, count: mine.filter((r) => r.analystRating === star).length }))
      return {
        id: String(a.id),
        name: a.name || a.email,
        presence: a.presence ?? "offline",
        resolved: resolvedRes.docs.filter((t) => t.analyst && idOf(t.analyst) === String(a.id)).length,
        reviews: mine.length,
        avg: mine.length ? mine.reduce((x, r) => x + r.analystRating, 0) / mine.length : 0,
        score: mine.reduce((x, r) => x + (weight[r.analystRating] ?? 0), 0),
        counts,
      }
    })
    ranking.sort((a, b) => b.score - a.score || b.avg - a.avg || b.resolved - a.resolved || a.name.localeCompare(b.name, "pt-BR"))
    const nameOf = new Map(analystsRes.docs.map((a) => [String(a.id), a.name || a.email]))
    const approvals: ApprovalEntry[] = manualRes.docs.map((p) => ({
      id: String(p.id),
      analyst: nameOf.get(idOf(p.analyst)) ?? "Analista",
      type: p.type,
      date: p.date,
      time: timeLabel(new Date(p.at)),
      note: p.note ?? "",
      status: p.approvalStatus,
    }))
    return (
      <main className="mx-auto h-dvh max-w-[430px] overflow-hidden">
        <ChiefApp userName={user.name || user.email} ranking={ranking} approvals={approvals} />
      </main>
    )
  }
  // Access rules scope both reads: customers only receive their own company and tickets.
  const [clientsRes, ticketsRes] = await Promise.all([
    payload.find({ collection: "clients", user, overrideAccess: false, limit: 100, sort: "name", depth: 0, pagination: false }),
    payload.find({ collection: "tickets", user, overrideAccess: false, limit: 1000, sort: "-createdAt", depth: 0, pagination: false }),
  ])

  // Only id and display name of analysts are exposed (needed to pick/show the responsible analyst).
  const analystsRes = await payload.find({
    collection: "analysts",
    select: { name: true, email: true, presence: true },
    limit: 100,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const analysts: Analyst[] = analystsRes.docs.map((a) => ({ id: String(a.id), name: a.name || a.email, presence: a.presence ?? "offline" }))
  const analystName = new Map(analysts.map((a) => [a.id, a.name]))

  const byClient = new Map<string, Ticket[]>()
  for (const t of ticketsRes.docs) {
    const cid = String(typeof t.client === "object" ? t.client.id : t.client)
    const list = byClient.get(cid) ?? []
    list.push({
      id: String(t.id),
      code: t.code ?? "",
      title: t.title,
      user: t.requester ?? "",
      dept: t.dept ?? "",
      priority: t.priority,
      status: t.status,
      category: t.category ?? "",
      created: t.openedLabel || relative(t.createdAt),
      sla: t.sla || "A definir",
      description: t.description ?? "",
      analystId: t.analyst ? String(typeof t.analyst === "object" ? t.analyst.id : t.analyst) : "",
      analyst: t.analyst ? (analystName.get(String(typeof t.analyst === "object" ? t.analyst.id : t.analyst)) ?? "") : "",
      slaOk: t.slaOk !== false,
    })
    byClient.set(cid, list)
  }

  const clients: Client[] = clientsRes.docs.map((c) => ({
    id: String(c.id),
    name: c.name,
    initials: c.initials,
    segment: c.segment ?? "",
    color: c.color ?? "#3b82f6",
    contact: c.contact ?? "",
    email: c.email ?? "",
    phone: c.phone ?? "",
    tickets: byClient.get(String(c.id)) ?? [],
  }))

  let customerReports: CustomerReport[] = []
  if (user.role === "cliente") {
    const reportsRes = await payload.find({
      collection: "ticket-reports",
      user,
      overrideAccess: false,
      limit: 500,
      sort: "-createdAt",
      depth: 0,
      pagination: false,
    })
    const reportDate = (iso: string) =>
      new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(iso))
    customerReports = reportsRes.docs.map((report) => ({
      id: String(report.id),
      ticketCode: report.ticketCode,
      title: report.title,
      requester: report.requester ?? "",
      department: report.department ?? "",
      priority: report.priority,
      description: report.description ?? "",
      resolution: report.resolution,
      analystName: report.analystName,
      resolvedAt: reportDate(report.resolvedAt),
      createdAt: reportDate(report.createdAt),
    }))
  }

  // Tickets opened by this customer in the current calendar month (America/Sao_Paulo);
  // the count resets by itself when the month changes.
  const monthKey = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(d)
  const now = monthKey(new Date())
  const counts = new Map<string, number>()
  let monthTotal = 0
  for (const t of ticketsRes.docs) {
    if (monthKey(new Date(t.createdAt)) !== now) continue
    const a = t.analyst ? String(typeof t.analyst === "object" ? t.analyst.id : t.analyst) : "none"
    counts.set(a, (counts.get(a) ?? 0) + 1)
    monthTotal++
  }
  const monthly: MonthlyStats = {
    total: monthTotal,
    monthLabel: new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", month: "long", year: "numeric" }).format(new Date()),
    byAnalyst: [
      ...analysts.map((a) => ({ name: a.name, count: counts.get(a.id) ?? 0 })),
      ...(counts.get("none") ? [{ name: "Sem analista", count: counts.get("none")! }] : []),
    ],
  }

  // Analysts see only the reviews addressed to them (enforced by the collection's read access).
  let reviews: ReviewsSummary | null = null
  if (user.role === "analista") {
    const res = await payload.find({
      collection: "reviews",
      user,
      overrideAccess: false,
      depth: 1,
      limit: 1000,
      pagination: false,
      sort: "-createdAt",
    })
    const dist = (key: "analystRating" | "serviceRating") =>
      [5, 4, 3, 2, 1].map((star) => ({ star, count: res.docs.filter((r) => r[key] === star).length }))
    const avg = (key: "analystRating" | "serviceRating") =>
      res.docs.length ? res.docs.reduce((a, r) => a + r[key], 0) / res.docs.length : 0
    const obj = <T,>(v: T | string | number | null | undefined) => (typeof v === "object" && v ? (v as T) : null)
    reviews = {
      total: res.docs.length,
      avgAnalyst: avg("analystRating"),
      avgService: avg("serviceRating"),
      analystCounts: dist("analystRating"),
      serviceCounts: dist("serviceRating"),
      notes: res.docs
        .filter((r) => r.improvements?.trim())
        .map((r) => ({
          id: String(r.id),
          text: r.improvements!.trim(),
          analystRating: r.analystRating,
          ticketCode: obj(r.ticket)?.code ?? "",
          clientName: obj(r.client)?.name ?? "",
          author: obj(r.author)?.name || obj(r.author)?.email || "",
          date: new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date(r.createdAt)),
        })),
    }
  }

  // Time clock: today's punches plus the last 14 days of manual entries awaiting/after review.
  let ponto: PontoData | null = null
  if (user.role === "analista") {
    const today = dateKey(new Date())
    const since = dateKey(new Date(Date.now() - 14 * 86_400_000))
    const res = await payload.find({
      collection: "time-punches",
      user,
      overrideAccess: false,
      where: { date: { greater_than_equal: since } },
      sort: "-at",
      limit: 500,
      depth: 0,
      pagination: false,
    })
    const mapped = res.docs.map((d) => ({
      id: String(d.id),
      type: d.type,
      journey: d.journey ?? 1,
      at: d.at,
      date: d.date,
      time: timeLabel(new Date(d.at)),
      source: d.source,
      status: d.approvalStatus,
      note: d.note ?? "",
    }))
    const todays = mapped.filter((m) => m.date === today && m.status !== "recusado")
    // The panel shows the latest journey of the day; once it has 4 punches the next tap starts a new one.
    const latest = Math.max(0, ...todays.map((m) => m.journey))
    const current = todays.filter((m) => m.journey === latest)
    ponto = {
      day: today,
      presence: user.presence ?? "offline",
      journeyNo: Math.max(1, latest),
      journeys: latest,
      journeyComplete: current.length >= 4,
      today: current.map(({ type, time, source, status }) => ({ type, time, source, status })),
      workedMinutes: workedMinutes(todays.filter((m) => m.status === "aprovado")),
      pendingMinutesNote: todays.some((m) => m.status === "pendente"),
      recent: mapped
        .filter((m) => m.source === "manual")
        .slice(0, 8)
        .map(({ type, time, date, status, note }) => ({ type, time, date, status, note })),
    }
  }

  return (
    <main className="mx-auto h-dvh max-w-[430px] overflow-hidden">
      <HelpDesk ponto={ponto} userId={String(user.id)} reviews={reviews} monthly={monthly} role={user.role === "analista" ? "analista" : "cliente"} userName={user.name || user.email} clients={clients} analysts={user.role === "cliente" ? analysts : []} customerReports={customerReports} />
    </main>
  )
}
