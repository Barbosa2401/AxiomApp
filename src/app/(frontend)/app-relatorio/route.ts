import { getAppUser } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'
import { emailConfigured, escapeHtml, sendEmail } from '@/lib/email'

const STATUS: Record<string, string> = { aberto: 'Aberto', 'em andamento': 'Em andamento', aguardando: 'Aguardando', resolvido: 'Resolvido' }
const PRIORITY: Record<string, string> = { crítica: 'Crítica', alta: 'Alta', média: 'Média', baixa: 'Baixa' }
const idOf = (v: unknown) => String(typeof v === 'object' && v ? (v as { id: string | number }).id : v)
const fmt = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso)) : '—'

// Analyst sends the ticket report (ticket info + analyst name + observation) to the collaborator who opened it.
export async function POST(request: Request) {
  const user = await getAppUser()
  if (!user || user.role !== 'analista') return Response.json({ error: 'Apenas analistas enviam relatórios.' }, { status: 401 })
  const b = (await request.json().catch(() => null)) as { code?: unknown; observation?: unknown } | null
  const code = typeof b?.code === 'string' ? b.code.trim().toUpperCase().slice(0, 30) : ''
  const observation = typeof b?.observation === 'string' ? b.observation.trim().slice(0, 3000) : ''
  if (!code) return Response.json({ error: 'Informe o número do chamado.' }, { status: 400 })
  if (!observation) return Response.json({ error: 'Escreva a observação do que foi feito.' }, { status: 400 })
  if (!emailConfigured()) return Response.json({ error: 'O envio de e-mail ainda não está configurado.' }, { status: 503 })

  const payload = await getPayloadClient()
  const found = await payload.find({ collection: 'tickets', user, overrideAccess: false, where: { code: { equals: code } }, limit: 1, depth: 0 })
  const t = found.docs[0]
  if (!t) return Response.json({ error: 'Chamado não encontrado.' }, { status: 404 })
  if (!t.openedBy) return Response.json({ error: 'Este chamado não tem um colaborador com e-mail para receber o relatório.' }, { status: 400 })

  // System read, only to get the recipient: analysts cannot read customer accounts, and the address is never returned.
  const [opener, client] = await Promise.all([
    payload.findByID({ collection: 'customers', id: idOf(t.openedBy), depth: 0, overrideAccess: true }).catch(() => null),
    payload.findByID({ collection: 'clients', id: idOf(t.client), depth: 0, overrideAccess: true }).catch(() => null),
  ])
  const recipientEmail = opener?.reportEmail || opener?.email
  if (!recipientEmail) return Response.json({ error: 'Colaborador sem e-mail cadastrado.' }, { status: 400 })

  const analystName = user.name || user.email
  const rows: [string, string][] = [
    ['Chamado', t.code ?? code],
    ['Título', t.title],
    ['Empresa', client?.name ?? '—'],
    ['Solicitante', t.requester || opener.name || '—'],
    ['Departamento', t.dept || '—'],
    ['Prioridade', PRIORITY[t.priority] ?? t.priority],
    ['Status', STATUS[t.status] ?? t.status],
    ['Aberto em', fmt(t.createdAt)],
    ...(t.resolvedAt ? ([['Resolvido em', fmt(t.resolvedAt)]] as [string, string][]) : []),
    ['Analista', analystName],
  ]
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;color:#111">
<h2 style="margin:0 0 4px">Relatório do chamado ${escapeHtml(t.code ?? code)}</h2>
<p style="margin:0 0 16px;color:#555">Enviado por ${escapeHtml(analystName)}</p>
<table style="border-collapse:collapse;width:100%">${rows
    .map(([k, v]) => `<tr><td style="padding:6px 10px;border:1px solid #ddd;background:#f6f6f6;width:35%"><b>${escapeHtml(k)}</b></td><td style="padding:6px 10px;border:1px solid #ddd">${escapeHtml(v)}</td></tr>`)
    .join('')}</table>
${t.description ? `<h3 style="margin:18px 0 6px">Descrição do chamado</h3><p style="white-space:pre-wrap;margin:0">${escapeHtml(t.description)}</p>` : ''}
<h3 style="margin:18px 0 6px">O que foi feito</h3>
<p style="white-space:pre-wrap;margin:0">${escapeHtml(observation)}</p></div>`
  const text = `Relatório do chamado ${t.code ?? code}\nEnviado por ${analystName}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${t.description ? `Descrição: ${t.description}\n\n` : ''}O que foi feito:\n${observation}`
  const fallbackUrl = `mailto:${recipientEmail}?subject=${encodeURIComponent(`Relatório do chamado ${t.code ?? code}`)}&body=${encodeURIComponent(text)}`

  try {
    await sendEmail({ to: recipientEmail, subject: `Relatório do chamado ${t.code ?? code}`, html, text })
  } catch (e) {
    console.error('ticket report e-mail failed', e instanceof Error ? e.message : e)
    return Response.json(
      {
        error: 'O envio automático está indisponível. Abra seu aplicativo de e-mail para concluir o envio.',
        fallbackUrl,
      },
      { status: 503 },
    )
  }
  return Response.json({ ok: true })
}
