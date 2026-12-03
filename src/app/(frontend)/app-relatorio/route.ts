import { getAppUser } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'

const STATUS: Record<string, string> = { aberto: 'Aberto', 'em andamento': 'Em andamento', aguardando: 'Aguardando', resolvido: 'Resolvido' }
const PRIORITY: Record<string, string> = { crítica: 'Crítica', alta: 'Alta', média: 'Média', baixa: 'Baixa' }
const idOf = (v: unknown) => String(typeof v === 'object' && v ? (v as { id: string | number }).id : v)
const fmt = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso)) : '—'

// The responsible analyst stores a resolved-ticket report and receives a WhatsApp link with the same content.
export async function POST(request: Request) {
  const user = await getAppUser()
  if (!user || user.role !== 'analista') return Response.json({ error: 'Apenas analistas enviam relatórios.' }, { status: 401 })
  const b = (await request.json().catch(() => null)) as { code?: unknown; observation?: unknown } | null
  const code = typeof b?.code === 'string' ? b.code.trim().toUpperCase().slice(0, 30) : ''
  const observation = typeof b?.observation === 'string' ? b.observation.trim().slice(0, 3000) : ''
  if (!code) return Response.json({ error: 'Informe o número do chamado.' }, { status: 400 })
  if (!observation) return Response.json({ error: 'Escreva a observação do que foi feito.' }, { status: 400 })

  const payload = await getPayloadClient()
  const found = await payload.find({ collection: 'tickets', user, overrideAccess: false, where: { code: { equals: code } }, limit: 1, depth: 0 })
  const t = found.docs[0]
  if (!t) return Response.json({ error: 'Chamado não encontrado.' }, { status: 404 })
  if (t.status !== 'resolvido') return Response.json({ error: 'O relatório só pode ser criado para um chamado resolvido.' }, { status: 400 })
  if (!t.openedBy) return Response.json({ error: 'Este chamado não tem um colaborador vinculado.' }, { status: 400 })
  if (!t.analyst || idOf(t.analyst) !== String(user.id)) {
    return Response.json({ error: 'Somente o analista responsável pode criar este relatório.' }, { status: 403 })
  }

  // System read only for the WhatsApp recipient; customer accounts remain private from ordinary analyst queries.
  const [opener, client] = await Promise.all([
    payload.findByID({ collection: 'customers', id: idOf(t.openedBy), depth: 0, overrideAccess: true }).catch(() => null),
    payload.findByID({ collection: 'clients', id: idOf(t.client), depth: 0, overrideAccess: true }).catch(() => null),
  ])

  const analystName = user.name || user.email
  const previous = await payload.find({
    collection: 'ticket-reports',
    user,
    overrideAccess: false,
    where: { ticket: { equals: t.id } },
    limit: 1,
    depth: 0,
  })
  let report = previous.docs[0]
  if (!report) {
    report = await payload.create({
      collection: 'ticket-reports',
      user,
      overrideAccess: false,
      depth: 0,
      data: {
        ticket: t.id,
        ticketCode: t.code ?? code,
        customer: idOf(t.openedBy),
        client: idOf(t.client),
        analyst: user.id,
        analystName,
        title: t.title,
        priority: t.priority,
        resolution: observation,
        resolvedAt: t.resolvedAt || new Date().toISOString(),
      },
    })
  }

  const rows: [string, string][] = [
    ['Chamado', report.ticketCode],
    ['Título', report.title],
    ['Empresa', client?.name ?? '—'],
    ['Solicitante', report.requester || opener?.name || '—'],
    ['Departamento', report.department || '—'],
    ['Prioridade', PRIORITY[report.priority] ?? report.priority],
    ['Status', STATUS.resolvido],
    ['Aberto em', fmt(t.createdAt)],
    ['Resolvido em', fmt(report.resolvedAt)],
    ['Analista', report.analystName || analystName],
  ]
  const text = `*Relatório do chamado ${report.ticketCode}*\n\n${rows.map(([k, v]) => `*${k}:* ${v}`).join('\n')}\n\n${report.description ? `*Descrição do chamado:*\n${report.description}\n\n` : ''}*O que foi feito:*\n${report.resolution}`
  const phone = opener?.whatsapp?.replace(/\D/g, '') ?? ''
  const whatsappUrl = phone ? `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}` : null

  return Response.json({
    ok: true,
    alreadyExisted: Boolean(previous.docs[0]),
    whatsappUrl,
    warning: whatsappUrl ? null : 'Relatório salvo na área do cliente, mas o colaborador não possui WhatsApp cadastrado.',
  })
}
