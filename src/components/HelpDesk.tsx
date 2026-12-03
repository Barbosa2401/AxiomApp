"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export type Ticket = {
  id: string;
  code: string;
  title: string;
  user: string;
  dept: string;
  priority: string;
  status: string;
  category: string;
  created: string;
  sla: string;
  slaOk: boolean;
  description: string;
  analyst: string;
  analystId: string;
};
export type ReviewsSummary = {
  total: number;
  avgAnalyst: number;
  avgService: number;
  analystCounts: { star: number; count: number }[];
  serviceCounts: { star: number; count: number }[];
  notes: { id: string; text: string; analystRating: number; ticketCode: string; clientName: string; author: string; date: string }[];
};
export type RankingEntry = {
  id: string; name: string; presence: string; resolved: number; reviews: number; avg: number; score: number;
  counts: { star: number; count: number }[];
};
export type ApprovalEntry = { id: string; analyst: string; type: string; date: string; time: string; note: string; status: string };
export type Analyst = { id: string; name: string; presence?: string };
export type PontoData = {
  day: string;
  journeyNo: number;
  journeys: number;
  journeyComplete: boolean;
  presence: string;
  today: { type: string; time: string; source: string; status: string }[];
  workedMinutes: number;
  pendingMinutesNote: boolean;
  recent: { type: string; time: string; date: string; status: string; note: string }[];
};
export type MonthlyStats = { total: number; monthLabel: string; byAnalyst: { name: string; count: number }[] };
export type CustomerReport = {
  id: string;
  ticketCode: string;
  title: string;
  requester: string;
  department: string;
  priority: string;
  description: string;
  resolution: string;
  analystName: string;
  resolvedAt: string;
  createdAt: string;
};
export type Client = {
  id: string;
  name: string;
  initials: string;
  segment: string;
  color: string;
  contact: string;
  email: string;
  phone: string;
  tickets: Ticket[];
};

const ClientsContext = createContext<Client[]>([]);
const PontoContext = createContext<PontoData | null>(null);
const UserNameContext = createContext("");
const UserIdContext = createContext("");
const ReviewsContext = createContext<ReviewsSummary | null>(null);
const RoleContext = createContext<"analista" | "cliente">("analista");


// ── Helpers ────────────────────────────────────────────────────────────────────

const PRIORITY: Record<string, { label: string; dot: string; text: string }> = {
  crítica: { label: "Crítica", dot: "bg-red-500", text: "text-red-400" },
  alta: { label: "Alta", dot: "bg-orange-500", text: "text-orange-400" },
  média: { label: "Média", dot: "bg-yellow-500", text: "text-yellow-400" },
  baixa: { label: "Baixa", dot: "bg-green-500", text: "text-green-400" },
};

const STATUS: Record<string, { label: string; text: string; bg: string }> = {
  aberto: { label: "Aberto", text: "text-blue-300", bg: "bg-blue-500/15" },
  "em andamento": { label: "Em Andamento", text: "text-cyan-300", bg: "bg-cyan-500/15" },
  aguardando: { label: "Aguardando", text: "text-yellow-300", bg: "bg-yellow-500/15" },
  resolvido: { label: "Resolvido", text: "text-green-300", bg: "bg-green-500/15" },
};

function criticalCount(tickets: Ticket[]) {
  return tickets.filter((t) => t.slaOk === false).length;
}

function highestPriority(tickets: Ticket[]): string {
  if (tickets.some((t) => t.priority === "crítica")) return "crítica";
  if (tickets.some((t) => t.priority === "alta")) return "alta";
  if (tickets.some((t) => t.priority === "média")) return "média";
  return "baixa";
}

// ── Ticket Detail ─────────────────────────────────────────────────────────────

function TicketDetail({ ticket, onBack }: { ticket: Ticket; onBack: () => void }) {
  const p = PRIORITY[ticket.priority];
  const s = STATUS[ticket.status];
  const [note, setNote] = useState("");
  const role = useContext(RoleContext);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function act(action: "assumir" | "resolver") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/app-chamados/${ticket.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? "Não foi possível atualizar.");
        setBusy(false);
        return;
      }
      router.refresh();
      onBack();
    } catch {
      setError("Falha de conexão.");
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col h-full" style={{ background: "#0d0f14" }}>
      <div className="flex items-center gap-3 px-4 pt-4 pb-4 border-b" style={{ borderColor: "#1e2535" }}>
        <button
          onClick={onBack}
          className="w-8 h-8 rounded-xl flex items-center justify-center text-sm shrink-0"
          style={{ background: "#141720", border: "1px solid #252a3a", color: "#94a3b8" }}
        >
          ←
        </button>
        <div className="flex-1 min-w-0">
          <span className="text-xs" style={{ color: "#3b82f6", fontFamily: "var(--font-mono)" }}>{ticket.code}</span>
          <p className="text-sm font-semibold text-white leading-tight truncate">{ticket.title}</p>
        </div>
        <span className={`text-xs px-2 py-1 rounded-full shrink-0 ${s.bg} ${s.text}`}>{s.label}</span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        <div className="rounded-2xl overflow-hidden" style={{ background: "#141720", border: "1px solid #1e2535" }}>
          {[
            { label: "Solicitante", value: ticket.user },
            { label: "Departamento", value: ticket.dept },
            ...(ticket.category ? [{ label: "Categoria", value: ticket.category }] : []),
            ...(ticket.analyst ? [{ label: "Analista", value: ticket.analyst }] : []),
            { label: "Prioridade", value: p.label, color: p.text },
            { label: "Aberto", value: ticket.created },
            { label: "SLA", value: ticket.sla, mono: true, color: ticket.slaOk ? "text-green-400" : "text-red-400" },
          ].map((row, i, arr) => (
            <div key={row.label} className="flex items-center justify-between px-4 py-3"
              style={{ borderBottom: i < arr.length - 1 ? "1px solid #1e2535" : "none" }}>
              <span className="text-xs" style={{ color: "#64748b" }}>{row.label}</span>
              <span className={`text-xs font-medium ${row.color ?? "text-white"}`}
                style={row.mono ? { fontFamily: "var(--font-mono)" } : undefined}>
                {row.value}
              </span>
            </div>
          ))}
        </div>

        <div>
          <p className="text-xs font-medium mb-2" style={{ color: "#64748b" }}>Descrição</p>
          <p className="text-sm leading-relaxed" style={{ color: "#94a3b8" }}>
            {ticket.description || "Sem descrição informada."}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium mb-3" style={{ color: "#64748b" }}>Histórico</p>
          <div className="space-y-3">
            {[
              { time: "08:32", msg: "Chamado aberto pelo usuário", accent: "#3b82f6" },
              { time: "08:45", msg: "Chamado recebido pela equipe de TI", accent: "#475569" },
              { time: "09:10", msg: "Analista assumiu o atendimento", accent: "#06b6d4" },
            ].map((ev, i) => (
              <div key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="w-2 h-2 rounded-full mt-1 shrink-0" style={{ background: ev.accent }} />
                  {i < 2 && <div className="w-px flex-1 mt-1" style={{ background: "#1e2535" }} />}
                </div>
                <div className="pb-1">
                  <p className="text-sm" style={{ color: "#94a3b8" }}>{ev.msg}</p>
                  <p className="text-xs mt-0.5" style={{ color: "#475569", fontFamily: "var(--font-mono)" }}>{ev.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium mb-2" style={{ color: "#64748b" }}>Adicionar Nota</p>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Descreva o atendimento realizado..."
            className="w-full text-sm px-3 py-2.5 rounded-xl outline-none resize-none"
            style={{ background: "#141720", border: "1px solid #252a3a", color: "#e2e8f0", fontFamily: "var(--font-sans)" }}
          />
        </div>
      </div>

      {role === "analista" && (
      <div className="px-4 pb-6 pt-3 space-y-2" style={{ borderTop: "1px solid #1e2535" }}>
        {error && <p className="text-sm" style={{ color: "#f87171" }} role="alert">{error}</p>}
        <button disabled={busy || ticket.status !== "aberto" && ticket.status !== "aguardando"} onClick={() => act("assumir")}
          className="w-full py-3 rounded-2xl text-sm font-semibold"
          style={{ background: "#3b82f6", color: "#fff", opacity: ticket.status === "aberto" || ticket.status === "aguardando" ? 1 : 0.4 }}>
          Assumir Chamado
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button className="py-2.5 rounded-2xl text-sm"
            style={{ background: "#141720", border: "1px solid #252a3a", color: "#94a3b8" }}>
            Transferir
          </button>
          <button disabled={busy || ticket.status === "resolvido"} onClick={() => act("resolver")}
            className="py-2.5 rounded-2xl text-sm"
            style={{ background: "#22c55e15", border: "1px solid #22c55e30", color: "#4ade80", opacity: ticket.status === "resolvido" ? 0.4 : 1 }}>
            {ticket.status === "resolvido" ? "Resolvido" : "Resolver ✓"}
          </button>
        </div>
      </div>
    )}
    </div>
  );
}

// ── Client Detail ─────────────────────────────────────────────────────────────

function ClientDetail({ client, onBack, headerExtra }: { client: Client; onBack?: () => void; headerExtra?: React.ReactNode }) {
  const [selectedTicketId, setSelectedTicket] = useState<string | null>(null);
  const [filter, setFilter] = useState("todos");
  const selectedTicket = client.tickets.find((t) => t.id === selectedTicketId) ?? null;

  if (selectedTicket) return <TicketDetail ticket={selectedTicket} onBack={() => setSelectedTicket(null)} />;

  const filtered = client.tickets.filter(
    (t) =>
      filter === "todos" ||
      (filter === "abertos" && (t.status === "aberto" || t.status === "em andamento")) ||
      (filter === "aguardando" && t.status === "aguardando")
  );

  const statusCounts = {
    aberto: client.tickets.filter((t) => t.status === "aberto").length,
    andamento: client.tickets.filter((t) => t.status === "em andamento").length,
    aguardando: client.tickets.filter((t) => t.status === "aguardando").length,
  };

  return (
    <div className="flex flex-col h-full" style={{ background: "#0d0f14" }}>
      {/* header */}
      <div className="px-4 pt-4 pb-4 border-b" style={{ borderColor: "#1e2535" }}>
        <div className="flex items-center gap-3 mb-4">
          {onBack && (
            <button
              onClick={onBack}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-sm shrink-0"
              style={{ background: "#141720", border: "1px solid #252a3a", color: "#94a3b8" }}
            >
              ←
            </button>
          )}
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
            style={{ background: client.color + "20", color: client.color, border: `1px solid ${client.color}30` }}
          >
            {client.initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-base font-bold text-white leading-tight truncate">{client.name}</p>
            <p className="text-xs mt-0.5" style={{ color: "#64748b" }}>{client.segment} · {client.contact}</p>
          </div>
          {headerExtra}
        </div>

        {/* mini stats */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Abertos", value: statusCounts.aberto, color: "#3b82f6" },
            { label: "Em Andamento", value: statusCounts.andamento, color: "#06b6d4" },
            { label: "Aguardando", value: statusCounts.aguardando, color: "#f59e0b" },
          ].map((s) => (
            <div key={s.label} className="rounded-xl p-3 text-center"
              style={{ background: s.color + "10", border: `1px solid ${s.color}20` }}>
              <p className="text-lg font-bold" style={{ color: s.color, fontFamily: "var(--font-mono)" }}>{s.value}</p>
              <p className="text-xs mt-0.5" style={{ color: "#64748b" }}>{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* filtros */}
      <div className="flex gap-2 px-4 py-3 shrink-0">
        {["todos", "abertos", "aguardando"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="text-xs px-3 py-1.5 rounded-xl capitalize transition-all"
            style={
              filter === f
                ? { background: "#3b82f620", color: "#60a5fa", border: "1px solid #3b82f640" }
                : { background: "#141720", color: "#64748b", border: "1px solid #1e2535" }
            }
          >
            {f === "todos" ? "Todos" : f === "abertos" ? "Em Aberto" : "Aguardando"}
          </button>
        ))}
        <span className="ml-auto text-xs self-center" style={{ color: "#475569", fontFamily: "var(--font-mono)" }}>
          {filtered.length} chamado{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* lista */}
      <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-2">
        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-4xl mb-3">✓</p>
            <p className="text-sm font-medium text-white mb-1">Nenhum chamado encontrado</p>
            <p className="text-xs" style={{ color: "#64748b" }}>Tudo em ordem por aqui.</p>
          </div>
        )}
        {filtered.map((ticket) => {
          const p = PRIORITY[ticket.priority];
          const s = STATUS[ticket.status];
          return (
            <button
              key={ticket.id}
              onClick={() => setSelectedTicket(ticket.id)}
              className="w-full text-left rounded-2xl p-4 transition-all"
              style={{ background: "#141720", border: "1px solid #1e2535" }}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className={`w-2 h-2 rounded-full shrink-0 ${p.dot}`} />
                <span className="text-xs" style={{ color: "#475569", fontFamily: "var(--font-mono)" }}>{ticket.code}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ml-auto ${s.bg} ${s.text}`}>{s.label}</span>
              </div>
              <p className="text-sm font-medium text-white leading-snug mb-2">{ticket.title}</p>
              <div className="flex items-center justify-between">
                <span className="text-xs" style={{ color: "#64748b" }}>{ticket.user} · {ticket.dept}</span>
                {ticket.status !== "resolvido" && (
                  <span className="text-xs" style={{ color: ticket.slaOk ? "#22c55e" : "#ef4444", fontFamily: "var(--font-mono)" }}>
                    ⏱ {ticket.sla}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Tabs ───────────────────────────────────────────────────────────────────────

const PUNCH_STEPS = [
  { type: "entrada", label: "Entrada" },
  { type: "saida_almoco", label: "Ida para o almoço" },
  { type: "volta_almoco", label: "Volta do almoço" },
  { type: "saida", label: "Saída" },
];
const PRESENCE = [
  { id: "online", label: "Online", color: "#22c55e" },
  { id: "break", label: "Break", color: "#f59e0b" },
  { id: "offline", label: "Offline", color: "#64748b" },
];
const fmtMin = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}min`;

function PontoPanel() {
  const ponto = useContext(PontoContext);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [presence, setPresence] = useState(ponto?.presence ?? "offline");
  const todayStr = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  const [f, setF] = useState({ type: "", date: todayStr, time: "", note: "" });

  useEffect(() => {
    // If the page stays open past midnight (Brasília), reload the data so a new day starts fresh.
    const spDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const check = () => { if (ponto && spDay() !== ponto.day) router.refresh(); };
    const t = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", check); };
  }, [ponto, router]);

  if (!ponto) return null;
  // One journey per day: after the 4th punch the button stays locked until the next day.
  const done = new Map(ponto.today.map((p) => [p.type, p]));
  const next = PUNCH_STEPS.find((s) => !done.has(s.type));
  const missing = PUNCH_STEPS.filter((s) => !done.has(s.type));
  const field = { background: "#0d0f14", border: "1px solid #252a3a", color: "#e2e8f0" };

  async function call(url: string, body: object) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error ?? "Não foi possível concluir."); setBusy(false); return false; }
      router.refresh();
      setBusy(false);
      return true;
    } catch {
      setError("Falha de conexão.");
      setBusy(false);
      return false;
    }
  }

  async function bater() {
    if (await call("/app-ponto", { action: "bater" })) {
      // Punching mirrors the status: entry/return -> online, lunch -> break, exit -> offline.
      const map: Record<string, string> = { entrada: "online", saida_almoco: "break", volta_almoco: "online", saida: "offline" };
      if (next) setPresence(map[next.type]);
    }
  }
  async function changePresence(id: string) {
    const prev = presence;
    setPresence(id);
    if (!(await call("/app-presenca", { status: id }))) setPresence(prev);
  }
  async function incluir(e: React.FormEvent) {
    e.preventDefault();
    if (await call("/app-ponto", { action: "incluir", ...f })) {
      setAdding(false);
      setF({ type: "", date: todayStr, time: "", note: "" });
    }
  }

  return (
    <div className="mx-4 mb-5 rounded-2xl p-4" style={{ background: "#141720", border: "1px solid #1e2535" }}>
      <p className="text-xs font-semibold mb-3" style={{ color: "#64748b" }}>MEU STATUS</p>
      <div className="grid grid-cols-3 gap-2 mb-5">
        {PRESENCE.map((o) => (
          <button key={o.id} onClick={() => changePresence(o.id)} disabled={busy}
            className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm"
            style={presence === o.id
              ? { background: o.color + "22", border: `1px solid ${o.color}`, color: "#fff", fontWeight: 600 }
              : { background: "#0d0f14", border: "1px solid #252a3a", color: "#94a3b8" }}>
            <span className="w-2 h-2 rounded-full" style={{ background: o.color }} />
            {o.label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold" style={{ color: "#64748b" }}>PONTO DE HOJE</p>
        <p className="text-xs" style={{ color: "#94a3b8", fontFamily: "var(--font-mono)" }}>
          {fmtMin(ponto.workedMinutes)}{ponto.pendingMinutesNote ? " + pendente" : ""}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        {PUNCH_STEPS.map((s) => {
          const p = done.get(s.type);
          return (
            <div key={s.type} className="rounded-xl px-3 py-2" style={{ background: "#0d0f14", border: `1px solid ${p ? "#22c55e40" : "#1e2535"}` }}>
              <p className="text-xs" style={{ color: "#64748b" }}>{s.label}</p>
              <p className="text-base" style={{ color: p ? "#fff" : "#334155", fontFamily: "var(--font-mono)", fontWeight: 600 }}>{p ? p.time : "--:--"}</p>
              {p && p.status === "pendente" && <p style={{ color: "#fbbf24", fontSize: 10 }}>aguardando aprovação</p>}
            </div>
          );
        })}
      </div>

      <button onClick={bater} disabled={busy || !next} className="w-full py-4 rounded-2xl text-white text-base"
        style={{ background: next ? "linear-gradient(135deg,#3b82f6,#06b6d4)" : "#1c2030", fontWeight: 700, opacity: busy ? 0.6 : 1, color: next ? "#fff" : "#64748b" }}>
        {next ? `Bater ponto · ${next.label}` : "Jornada concluída · libera amanhã"}
      </button>
      {error && <p className="text-sm mt-2" style={{ color: "#f87171" }} role="alert">{error}</p>}

      <button onClick={() => { setAdding(true); setError(""); setF((v) => ({ ...v, type: missing[0]?.type ?? "" })); }}
        className="w-full mt-2 py-3 rounded-2xl text-sm" style={{ background: "#0d0f14", border: "1px solid #252a3a", color: "#e2e8f0", fontWeight: 600 }}>
        Incluir batida
      </button>

      {ponto.recent.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold" style={{ color: "#64748b" }}>BATIDAS INCLUÍDAS</p>
          {ponto.recent.map((r, i) => {
            const st = r.status === "aprovado" ? ["Aprovada", "#4ade80"] : r.status === "recusado" ? ["Recusada", "#f87171"] : ["Pendente", "#fbbf24"];
            return (
              <div key={i} className="flex items-center justify-between rounded-xl px-3 py-2" style={{ background: "#0d0f14", border: "1px solid #1e2535" }}>
                <div className="min-w-0">
                  <p className="text-sm text-white truncate">{PUNCH_STEPS.find((s) => s.type === r.type)?.label}</p>
                  <p className="text-xs" style={{ color: "#64748b", fontFamily: "var(--font-mono)" }}>{r.date.split("-").reverse().join("/")} · {r.time}</p>
                </div>
                <span className="text-xs shrink-0" style={{ color: st[1], fontWeight: 600 }}>{st[0]}</span>
              </div>
            );
          })}
        </div>
      )}

      {adding && (
        <div className="absolute inset-0 z-30 flex items-end" style={{ background: "rgba(0,0,0,0.6)" }} onClick={() => setAdding(false)}>
          <form onSubmit={incluir} onClick={(e) => e.stopPropagation()} className="w-full rounded-t-3xl px-5 pt-5 pb-8 space-y-3 max-h-full overflow-y-auto"
            style={{ background: "#141720", borderTop: "1px solid #252a3a" }}>
            <p className="text-base font-bold text-white">Incluir batida esquecida</p>
            <p className="text-xs" style={{ color: "#64748b" }}>Fica pendente até ser aprovada. Enquanto isso, não entra no cálculo das horas.</p>
            <label className="block text-xs" style={{ color: "#64748b" }}>Tipo da batida</label>
            <select required value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} className="w-full p-3 rounded-xl outline-none" style={field}>
              {PUNCH_STEPS.map((s) => <option key={s.type} value={s.type}>{s.label}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs mb-1" style={{ color: "#64748b" }}>Data</label>
                <input type="date" required max={todayStr} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className="w-full p-3 rounded-xl outline-none" style={{ ...field, colorScheme: "dark" }} />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: "#64748b" }}>Horário</label>
                <input type="time" required value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} className="w-full p-3 rounded-xl outline-none" style={{ ...field, colorScheme: "dark", fontFamily: "var(--font-mono)" }} />
              </div>
            </div>
            <label className="block text-xs" style={{ color: "#64748b" }}>Justificativa</label>
            <textarea required rows={3} maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className="w-full p-3 rounded-xl outline-none resize-none" style={field} placeholder="Ex.: esqueci de bater ao sair para o almoço" />
            {error && <p className="text-sm" style={{ color: "#f87171" }} role="alert">{error}</p>}
            <button type="submit" disabled={busy} className="w-full py-3.5 rounded-2xl text-white" style={{ background: "#3b82f6", fontWeight: 700, opacity: busy ? 0.6 : 1 }}>
              {busy ? "Enviando..." : "Enviar para aprovação"}
            </button>
            <button type="button" onClick={() => setAdding(false)} className="w-full py-2 text-sm" style={{ color: "#64748b" }}>Cancelar</button>
          </form>
        </div>
      )}
    </div>
  );
}

function Dashboard({ onClientSelect }: { onClientSelect: (c: Client) => void }) {
  const CLIENTS = useContext(ClientsContext);
  const totalOpen = CLIENTS.reduce((a, c) => a + c.tickets.filter((t) => t.status === "aberto").length, 0);
  const totalProgress = CLIENTS.reduce((a, c) => a + c.tickets.filter((t) => t.status === "em andamento").length, 0);
  const totalCritical = CLIENTS.reduce((a, c) => a + c.tickets.filter((t) => !t.slaOk).length, 0);
  const totalTickets = CLIENTS.reduce((a, c) => a + c.tickets.length, 0);

  const urgent = CLIENTS.filter((c) => c.tickets.some((t) => !t.slaOk));

  return (
    <div className="flex flex-col h-full overflow-y-auto" style={{ background: "#0d0f14" }}>
      <div className="px-4 pt-4 pb-4">
        <p className="text-xs mb-0.5" style={{ color: "#475569" }}>Sexta-feira, 04 set 2026</p>
        <h1 className="text-xl font-bold text-white">Bom dia, Analista 👋</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 px-4 mb-5">
        {[
          { label: "Chamados Abertos", value: totalOpen, color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
          { label: "Em Andamento", value: totalProgress, color: "text-cyan-400", bg: "bg-cyan-500/10", border: "border-cyan-500/20" },
          { label: "SLA Crítico", value: totalCritical, color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20" },
          { label: "Total Geral", value: totalTickets, color: "text-slate-300", bg: "bg-slate-500/10", border: "border-slate-500/20" },
        ].map((s) => (
          <div key={s.label} className={`rounded-2xl p-4 border ${s.bg} ${s.border}`}>
            <p className="text-xs mb-1" style={{ color: "#64748b" }}>{s.label}</p>
            <p className={`text-3xl font-bold ${s.color}`} style={{ fontFamily: "var(--font-mono)" }}>{s.value}</p>
          </div>
        ))}
      </div>

      {urgent.length > 0 && (
        <div className="mx-4 mb-5 rounded-2xl p-4" style={{ background: "#ef444415", border: "1px solid #ef444430" }}>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-red-400">⚠</span>
            <p className="text-sm font-semibold text-red-300">Atenção imediata necessária</p>
          </div>
          {urgent.map((c) => (
            <button
              key={c.id}
              onClick={() => onClientSelect(c)}
              className="flex items-center gap-2 w-full text-left mt-1"
            >
              <span className="text-xs" style={{ color: "#ef4444" }}>→</span>
              <span className="text-xs" style={{ color: "#fca5a5" }}>{c.name}</span>
              <span className="ml-auto text-xs" style={{ color: "#ef4444", fontFamily: "var(--font-mono)" }}>
                {criticalCount(c.tickets)} SLA crítico
              </span>
            </button>
          ))}
        </div>
      )}

      <PontoPanel />

      <div className="h-6" />
    </div>
  );
}

function Clientes({ initialClient }: { initialClient?: Client | null }) {
  const CLIENTS = useContext(ClientsContext);
  const [selected, setSelected] = useState<Client | null>(initialClient ?? null);
  const [search, setSearch] = useState("");

  if (selected) return <ClientDetail client={selected} onBack={() => setSelected(null)} />;

  const filtered = CLIENTS.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.segment.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full overflow-y-auto" style={{ background: "#0d0f14" }}>
      <div className="px-4 pt-4 pb-4">
        <h1 className="text-xl font-bold text-white">Clientes</h1>
        <p className="text-xs mt-0.5" style={{ color: "#64748b" }}>{CLIENTS.length} empresas cadastradas</p>
      </div>

      <div className="px-4 mb-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente ou segmento..."
          className="w-full text-sm px-4 py-2.5 rounded-xl outline-none"
          style={{ background: "#141720", border: "1px solid #252a3a", color: "#e2e8f0", fontFamily: "var(--font-sans)" }}
        />
      </div>

      <div className="px-4 pb-6 space-y-2">
        {filtered.map((c) => {
          const open = c.tickets.filter((t) => t.status === "aberto" || t.status === "em andamento").length;
          const hasCritical = c.tickets.some((t) => !t.slaOk);
          const hp = c.tickets.length > 0 ? highestPriority(c.tickets) : null;

          return (
            <button
              key={c.id}
              onClick={() => setSelected(c)}
              className="w-full text-left rounded-2xl p-4 transition-all"
              style={{ background: "#141720", border: `1px solid ${hasCritical ? "#ef444430" : "#1e2535"}` }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center text-sm font-bold shrink-0"
                  style={{ background: c.color + "20", color: c.color, border: `1px solid ${c.color}30` }}
                >
                  {c.initials}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-white truncate">{c.name}</p>
                    {hasCritical && (
                      <span className="shrink-0 text-xs px-1.5 py-0.5 rounded-full" style={{ background: "#ef444420", color: "#f87171" }}>
                        SLA
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: "#64748b" }}>{c.segment} · {c.contact}</p>
                </div>

                <div className="text-right shrink-0">
                  {c.tickets.length > 0 ? (
                    <>
                      <p
                        className="text-lg font-bold leading-none"
                        style={{ color: hasCritical ? "#ef4444" : c.color, fontFamily: "var(--font-mono)" }}
                      >
                        {c.tickets.length}
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: "#475569" }}>
                        {open} aberto{open !== 1 ? "s" : ""}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs px-2 py-1 rounded-full" style={{ background: "#22c55e15", color: "#4ade80" }}>
                      OK
                    </p>
                  )}
                </div>
              </div>

              {c.tickets.length > 0 && hp && (
                <div className="flex items-center gap-1.5 mt-3 pt-3" style={{ borderTop: "1px solid #1e2535" }}>
                  <span className={`w-1.5 h-1.5 rounded-full ${PRIORITY[hp].dot}`} />
                  <span className="text-xs" style={{ color: "#64748b" }}>
                    Maior prioridade:{" "}
                    <span className={PRIORITY[hp].text}>{PRIORITY[hp].label}</span>
                  </span>
                  <span className="ml-auto text-xs" style={{ color: "#475569" }}>
                    {c.tickets.map((t) => t.category).filter((v, i, a) => a.indexOf(v) === i).slice(0, 2).join(", ")}
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FilaGeral({ initialClientId = null }: { initialClientId?: string | null }) {
  const CLIENTS = useContext(ClientsContext);
  const [selectedId, setSelectedId] = useState<string | null>(initialClientId);
  const [search, setSearch] = useState("");
  const isPending = (t: Ticket) => t.status !== "resolvido";
  const selected = CLIENTS.find((c) => c.id === selectedId) ?? null;
  const [openTicketId, setOpenTicketId] = useState<string | null>(null);
  const openTicket = selected?.tickets.find((t) => t.id === openTicketId) ?? null;

  if (openTicket) return <TicketDetail ticket={openTicket} onBack={() => setOpenTicketId(null)} />;

  if (!selected) {
    const totalPending = CLIENTS.reduce((a, c) => a + c.tickets.filter(isPending).length, 0);
    return (
      <div className="flex flex-col h-full overflow-y-auto" style={{ background: "#0d0f14" }}>
        <div className="px-4 pt-4 pb-4">
          <h1 className="text-xl font-bold text-white">Fila Geral</h1>
          <p className="text-xs mt-0.5" style={{ color: "#64748b" }}>
            Selecione o cliente · {totalPending} chamados aguardando
          </p>
        </div>
        <div className="px-4 pb-6 space-y-2">
          {CLIENTS.map((c) => {
            const pend = c.tickets.filter(isPending);
            const crit = pend.filter((t) => !t.slaOk).length;
            return (
              <button key={c.id} onClick={() => { setSelectedId(c.id); setSearch(""); }}
                className="w-full text-left rounded-2xl p-4 flex items-center gap-3"
                style={{ background: "#141720", border: "1px solid #1e2535" }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
                  style={{ background: c.color + "20", color: c.color, border: `1px solid ${c.color}30` }}>{c.initials}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{c.name}</p>
                  <p className="text-xs" style={{ color: "#64748b" }}>{c.segment}</p>
                </div>
                {crit > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "#ef444420", color: "#f87171" }}>{crit} crítico{crit > 1 ? "s" : ""}</span>
                )}
                <span className="text-sm font-bold shrink-0" style={{ color: pend.length ? "#60a5fa" : "#475569", fontFamily: "var(--font-mono)" }}>{pend.length}</span>
                <span style={{ color: "#475569" }}>›</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const q = search.toLowerCase();
  const filtered = selected.tickets.filter(isPending).filter(
    (t) =>
      t.code.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      t.user.toLowerCase().includes(q) ||
      t.dept.toLowerCase().includes(q)
  );
  // Group by department; critical SLA tickets first inside each group.
  const groups = Array.from(
    filtered.reduce((m, t) => {
      const k = t.dept.trim() || "Sem departamento";
      m.set(k, [...(m.get(k) ?? []), t]);
      return m;
    }, new Map<string, Ticket[]>())
  )
    .map(([dept, list]) => ({ dept, list: [...list].sort((a, b) => Number(a.slaOk) - Number(b.slaOk)) }))
    .sort((a, b) => a.dept.localeCompare(b.dept, "pt-BR"));

  const card = (t: Ticket, crit: boolean) => {
    const p = PRIORITY[t.priority];
    const s = STATUS[t.status];
    return (
      <button key={t.id} onClick={() => setOpenTicketId(t.id)} className="w-full text-left rounded-2xl p-4"
        style={crit ? { background: "#ef444410", border: "1px solid #ef444430" } : { background: "#141720", border: "1px solid #1e2535" }}>
        <div className="flex items-center gap-2 mb-1.5">
          <span className={`w-2 h-2 rounded-full shrink-0 ${p.dot}`} />
          <span className="text-sm font-semibold text-white" style={{ fontFamily: "var(--font-mono)" }}>{t.code}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full ml-auto ${s.bg} ${s.text}`}>{s.label}</span>
        </div>
        <p className="text-sm font-medium text-white mb-1">{t.title}</p>
        <div className="flex items-center justify-between">
          <span className="text-xs" style={{ color: "#94a3b8" }}>{[t.user, t.dept].filter(Boolean).join(" · ")}</span>
          <span className="text-xs shrink-0" style={{ color: crit ? "#ef4444" : "#22c55e", fontFamily: "var(--font-mono)" }}>⏱ {t.sla}</span>
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto" style={{ background: "#0d0f14" }}>
      <div className="px-4 pt-4 pb-4 flex items-center gap-3">
        <button onClick={() => setSelectedId(null)} aria-label="Voltar"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-sm shrink-0"
          style={{ background: "#141720", border: "1px solid #252a3a", color: "#94a3b8" }}>←</button>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-white truncate">{selected.name}</h1>
          <p className="text-xs mt-0.5" style={{ color: "#64748b" }}>Fila · {selected.tickets.filter(isPending).length} chamados aguardando</p>
        </div>
      </div>

      <div className="px-4 mb-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por código (ex.: A0008-0001), título ou colaborador..."
          className="w-full text-sm px-4 py-2.5 rounded-xl outline-none"
          style={{ background: "#141720", border: "1px solid #252a3a", color: "#e2e8f0", fontFamily: "var(--font-sans)" }} />
      </div>

      <div className="px-4 pb-6 space-y-5">
        {groups.map((g) => (
          <section key={g.dept}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold uppercase" style={{ color: "#60a5fa" }}>{g.dept}</p>
              <span className="text-xs" style={{ color: "#64748b", fontFamily: "var(--font-mono)" }}>{g.list.length}</span>
            </div>
            <div className="space-y-2">{g.list.map((t) => card(t, !t.slaOk))}</div>
          </section>
        ))}
        {filtered.length === 0 && (
          <p className="text-sm text-center py-8" style={{ color: "#475569" }}>Nenhum chamado aguardando para este cliente.</p>
        )}
      </div>
    </div>
  );
}

function Relatorios() {
  const CLIENTS = useContext(ClientsContext);
  const [cliente, setCliente] = useState("");
  const [chamado, setChamado] = useState("");
  const [obs, setObs] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const field = { background: "#141720", border: "1px solid #252a3a", color: "#e2e8f0", fontFamily: "var(--font-sans)" };

  const company = CLIENTS.find((c) => c.id === cliente);
  const code = chamado.trim();
  const matchingTicket = code ? company?.tickets.find((t) => t.code.toUpperCase() === code.toUpperCase()) ?? null : null;
  const ticket = matchingTicket?.status === "resolvido" ? matchingTicket : null;
  const p = ticket ? PRIORITY[ticket.priority] : null;
  const st = ticket ? STATUS[ticket.status] : null;

  async function enviar() {
    if (!ticket) return;
    setSending(true);
    setError("");
    setSent(false);
    setWhatsappUrl("");
    try {
      const res = await fetch("/app-relatorio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: ticket.code, observation: obs }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error ?? "Não foi possível enviar.");
      } else {
        setSent(true);
        setObs("");
        if (typeof d.warning === "string" && d.warning) setError(d.warning);
        if (typeof d.whatsappUrl === "string" && d.whatsappUrl.startsWith("https://api.whatsapp.com/send?")) {
          setWhatsappUrl(d.whatsappUrl);
        }
      }
    } catch {
      setError("Falha de conexão. Tente novamente.");
    }
    setSending(false);
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto" style={{ background: "#0d0f14" }}>
      <div className="px-4 pt-4 pb-4">
        <h1 className="text-xl font-bold text-white">Relatório do Dia</h1>
      </div>

      <div className="px-4 space-y-4 pb-8">
        <div>
          <label className="block text-xs font-medium mb-1.5" style={{ color: "#64748b" }}>Cliente</label>
          <select value={cliente} onChange={(e) => { setCliente(e.target.value); setSent(false); setError(""); setWhatsappUrl(""); }}
            className="w-full text-sm px-3 py-3 rounded-xl outline-none"
            style={{ ...field, color: cliente ? "#e2e8f0" : "#475569" }}>
            <option value="">Selecionar cliente...</option>
            {CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1.5" style={{ color: "#64748b" }}>Número do chamado</label>
          <input value={chamado} onChange={(e) => { setChamado(e.target.value.toUpperCase()); setSent(false); setError(""); setWhatsappUrl(""); }} placeholder="Ex.: A0000-0001"
            autoCapitalize="characters" maxLength={20}
            className="w-full text-sm px-3 py-3 rounded-xl outline-none"
            style={{ ...field, fontFamily: "var(--font-mono)" }} />
        </div>

        {code && !ticket && (
          <p className="text-sm" style={{ color: "#94a3b8" }}>
            {!company
              ? "Selecione o cliente para buscar o chamado."
              : matchingTicket
                ? "O relatório só pode ser criado depois que o chamado for resolvido."
                : "Nenhum chamado com esse número neste cliente."}
          </p>
        )}

        {ticket && p && st && (
          <>
            <div className="rounded-2xl overflow-hidden" style={{ background: "#141720", border: "1px solid #1e2535" }}>
              <div className="px-4 pt-4 pb-3 flex items-start gap-3" style={{ borderBottom: "1px solid #1e2535" }}>
                <div className="flex-1 min-w-0">
                  <p className="text-xs" style={{ color: "#3b82f6", fontFamily: "var(--font-mono)" }}>{ticket.code}</p>
                  <p className="text-sm font-semibold text-white leading-snug">{ticket.title}</p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full shrink-0 ${st.bg} ${st.text}`}>{st.label}</span>
              </div>
              {[
                { label: "Solicitante", value: ticket.user },
                { label: "Departamento", value: ticket.dept },
                { label: "Prioridade", value: p.label, color: p.text },
                { label: "Aberto", value: ticket.created },
                { label: "Analista", value: ticket.analyst || "—" },
              ].map((row, i, arr) => (
                <div key={row.label} className="flex items-center justify-between px-4 py-2.5"
                  style={{ borderBottom: i < arr.length - 1 ? "1px solid #1e2535" : "none" }}>
                  <span className="text-xs" style={{ color: "#64748b" }}>{row.label}</span>
                  <span className={`text-xs font-medium ${row.color ?? "text-white"}`}>{row.value || "—"}</span>
                </div>
              ))}
              {ticket.description && (
                <div className="px-4 py-3" style={{ borderTop: "1px solid #1e2535" }}>
                  <p className="text-xs mb-1" style={{ color: "#64748b" }}>Descrição</p>
                  <p className="text-sm" style={{ color: "#94a3b8" }}>{ticket.description}</p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "#64748b" }}>Observação (o que foi feito)</label>
              <textarea value={obs} onChange={(e) => { setObs(e.target.value); setSent(false); setWhatsappUrl(""); }} rows={5} maxLength={3000}
                placeholder="Descreva o que foi feito neste chamado..."
                className="w-full text-sm px-3 py-3 rounded-xl outline-none resize-none" style={field} />
            </div>

            {error && <p className="text-sm" style={{ color: "#f87171" }} role="alert">{error}</p>}
            {sent && <p className="text-sm text-green-400" role="status">Relatório salvo na área do cliente.</p>}

            <button onClick={enviar} disabled={sending || !obs.trim()}
              className="w-full rounded-2xl bg-gradient-to-br from-green-500 to-green-600 py-4 text-base font-bold text-white disabled:opacity-50">
              {sending ? "Salvando..." : "Salvar relatório"}
            </button>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center rounded-2xl border border-green-500/40 bg-green-500/10 py-4 text-base font-bold text-green-400"
              >
                Abrir WhatsApp
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ── Root ───────────────────────────────────────────────────────────────────────

const TABS = [
  { id: "dashboard", label: "Dashboard", icon: "⊞" },
  { id: "fila", label: "Fila Geral", icon: "⊡" },
  { id: "avaliacoes", label: "Avaliações", icon: "★" },
  { id: "relatorios", label: "Relatórios", icon: "◎" },
];


function Stars({ value, onChange, size = 28 }: { value: number; onChange?: (n: number) => void; size?: number }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} onClick={() => onChange?.(n)} aria-label={`${n} estrelas`}
          style={{ fontSize: size, lineHeight: 1, color: n <= value ? "#fbbf24" : "#334155" }}>★</button>
      ))}
    </div>
  );
}

function ReviewPrompt() {
  const router = useRouter();
  const [pending, setPending] = useState<{ id: string; code: string; title: string; analyst: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [seen] = useState(() => new Set<string>());
  const [service, setService] = useState(0);
  const [analyst, setAnalyst] = useState(0);
  const [improvements, setImprovements] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [thanks, setThanks] = useState(false);

  async function load() {
    try {
      const res = await fetch("/app-avaliacoes", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = data.pending as typeof pending;
      setPending(list);
      const fresh = list.filter((p) => !seen.has(p.id));
      if (fresh.length) {
        fresh.forEach((p) => seen.add(p.id));
        setOpen(true);
        router.refresh();
      }
    } catch {}
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = pending[0];

  async function send() {
    if (!current) return;
    if (!service || !analyst) { setError("Dê uma nota de 1 a 5 para o atendimento e para o analista."); return; }
    setSending(true);
    setError("");
    try {
      const res = await fetch("/app-avaliacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket: current.id, serviceRating: service, analystRating: analyst, improvements }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error ?? "Não foi possível enviar."); setSending(false); return; }
      setService(0); setAnalyst(0); setImprovements("");
      setThanks(true);
      setTimeout(() => setThanks(false), 2500);
      setSending(false);
      setOpen(false);
      await load();
    } catch {
      setError("Falha de conexão.");
      setSending(false);
    }
  }

  if (!current && !thanks) return null;
  return (
    <>
      {thanks && (
        <div className="absolute top-2 left-3 right-3 z-40 rounded-2xl px-4 py-3 text-sm text-white" style={{ background: "#16a34a" }} role="status">
          Obrigado! Sua avaliação foi enviada ao analista.
        </div>
      )}
      {current && !open && (
        <button onClick={() => setOpen(true)} className="absolute top-2 left-3 right-3 z-40 rounded-2xl px-4 py-3 text-left flex items-center gap-3"
          style={{ background: "#fbbf24", color: "#1c1917" }} role="status">
          <span className="text-xl">★</span>
          <span className="flex-1 text-sm" style={{ fontWeight: 600 }}>
            Chamado {current.code} finalizado. Toque para avaliar{pending.length > 1 ? ` (${pending.length})` : ""}
          </span>
        </button>
      )}
      {current && open && (
        <div className="absolute inset-0 z-50 flex flex-col" style={{ background: "#0d0f14" }}>
          <div className="px-5 pt-16 pb-3 border-b" style={{ borderColor: "#1e2535" }}>
            <p className="text-xs" style={{ color: "#22d3ee", fontFamily: "var(--font-mono)" }}>{current.code} · finalizado</p>
            <p className="text-lg font-bold text-white mt-1">Como foi o atendimento?</p>
            <p className="text-sm truncate" style={{ color: "#64748b" }}>{current.title}</p>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
            <div>
              <p className="text-sm text-white mb-2" style={{ fontWeight: 600 }}>Atendimento</p>
              <Stars value={service} onChange={setService} size={36} />
            </div>
            <div>
              <p className="text-sm text-white mb-2" style={{ fontWeight: 600 }}>Analista · {current.analyst}</p>
              <Stars value={analyst} onChange={setAnalyst} size={36} />
            </div>
            <div>
              <p className="text-sm text-white mb-2" style={{ fontWeight: 600 }}>O que podemos melhorar? <span style={{ color: "#64748b", fontWeight: 400 }}>(opcional)</span></p>
              <textarea rows={4} maxLength={1000} value={improvements} onChange={(e) => setImprovements(e.target.value)}
                className="w-full p-3 rounded-xl outline-none resize-none text-sm"
                style={{ background: "#141720", border: "1px solid #252a3a", color: "#e2e8f0" }} placeholder="Conte o que poderia ter sido melhor..." />
            </div>
            {error && <p className="text-sm" style={{ color: "#f87171" }} role="alert">{error}</p>}
          </div>
          <div className="px-5 pb-6 pt-3 space-y-2" style={{ borderTop: "1px solid #1e2535" }}>
            <button onClick={send} disabled={sending} className="w-full py-4 rounded-2xl text-white"
              style={{ background: "linear-gradient(135deg,#06b6d4,#3b82f6)", fontWeight: 700, opacity: sending ? 0.6 : 1 }}>
              {sending ? "Enviando..." : "Enviar avaliação"}
            </button>
            <p className="text-xs text-center" style={{ color: "#64748b" }}>A avaliação é obrigatória para continuar.</p>
          </div>
        </div>
      )}
    </>
  );
}

function Avaliacoes() {
  const r = useContext(ReviewsContext);
  if (!r) return null;
  const max = Math.max(1, ...r.analystCounts.map((c) => c.count), ...r.serviceCounts.map((c) => c.count));
  const Block = ({ title, avg, rows }: { title: string; avg: number; rows: { star: number; count: number }[] }) => (
    <div className="rounded-2xl p-4" style={{ background: "#141720", border: "1px solid #1e2535" }}>
      <div className="flex items-baseline justify-between mb-3">
        <p className="text-sm text-white" style={{ fontWeight: 600 }}>{title}</p>
        <p style={{ color: "#fbbf24", fontFamily: "var(--font-mono)", fontSize: 13 }}>{r.total ? avg.toFixed(1) : "–"} ★</p>
      </div>
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.star} className="flex items-center gap-3">
            <span className="w-8 text-xs" style={{ color: "#94a3b8" }}>{row.star} ★</span>
            <div className="flex-1 h-2 rounded-full" style={{ background: "#1c2030" }}>
              <div className="h-2 rounded-full" style={{ width: `${(row.count / max) * 100}%`, background: "#fbbf24" }} />
            </div>
            <span className="w-6 text-right text-xs text-white" style={{ fontFamily: "var(--font-mono)" }}>{row.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div className="flex flex-col h-full" style={{ background: "#0d0f14" }}>
      <div className="px-4 pt-4 pb-3 border-b" style={{ borderColor: "#1e2535" }}>
        <p className="text-xl font-bold text-white">Avaliações</p>
        <p className="text-xs mt-0.5" style={{ color: "#64748b" }}>{r.total} {r.total === 1 ? "avaliação recebida" : "avaliações recebidas"}</p>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        <Block title="Nota do analista" avg={r.avgAnalyst} rows={r.analystCounts} />
        <Block title="Nota do atendimento" avg={r.avgService} rows={r.serviceCounts} />
        <div>
          <p className="text-xs font-medium mb-2" style={{ color: "#64748b" }}>A MELHORAR</p>
          {r.notes.length === 0 ? (
            <p className="text-sm" style={{ color: "#475569" }}>Nenhuma observação recebida ainda.</p>
          ) : (
            <div className="space-y-2">
              {r.notes.map((n) => (
                <div key={n.id} className="rounded-2xl p-4" style={{ background: "#141720", border: "1px solid #1e2535" }}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs" style={{ color: "#22d3ee", fontFamily: "var(--font-mono)" }}>{n.ticketCode}</span>
                    <Stars value={n.analystRating} size={12} />
                  </div>
                  <p className="text-sm" style={{ color: "#e2e8f0" }}>{n.text}</p>
                  <p className="text-xs mt-2" style={{ color: "#64748b" }}>{[n.author, n.clientName, n.date].filter(Boolean).join(" · ")}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ChiefRanking({ ranking }: { ranking: RankingEntry[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const presenceColor: Record<string, string> = { online: "#22c55e", break: "#f59e0b", offline: "#64748b" };
  const medal = ["#fbbf24", "#cbd5e1", "#d97706"];
  return (
    <div className="h-full overflow-y-auto px-4 py-4">
        <h1 className="text-xl font-bold text-white">Ranking dos analistas</h1>
        <p className="text-xs mt-1 mb-4" style={{ color: "#64748b" }}>
          Posição pelas avaliações: 5★ (+2) e 4★ (+1) sobem; 2★ (−1) e 1★ (−2) descem.
        </p>
        {ranking.length === 0 && <p className="text-sm" style={{ color: "#475569" }}>Nenhum analista cadastrado.</p>}
        <div className="space-y-2">
          {ranking.map((a, i) => {
            const isOpen = open === a.id;
            const max = Math.max(1, ...a.counts.map((c) => c.count));
            return (
              <div key={a.id} className="rounded-2xl overflow-hidden" style={{ background: "#141720", border: "1px solid #1e2535" }}>
                <button onClick={() => setOpen(isOpen ? null : a.id)} aria-expanded={isOpen} className="w-full flex items-center gap-3 p-4 text-left">
                  <span className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                    style={{ background: (medal[i] ?? "#334155") + "25", color: medal[i] ?? "#94a3b8", fontFamily: "var(--font-mono)" }}>{i + 1}º</span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: presenceColor[a.presence] ?? "#64748b" }} />
                      <span className="text-sm font-semibold text-white truncate">{a.name}</span>
                    </span>
                    <span className="block text-xs mt-0.5" style={{ color: "#64748b" }}>
                      {a.resolved} atendidos · {a.reviews} {a.reviews === 1 ? "avaliação" : "avaliações"}
                    </span>
                  </span>
                  <span className="text-right shrink-0">
                    <span className="block text-sm font-bold" style={{ color: "#fbbf24", fontFamily: "var(--font-mono)" }}>{a.reviews ? a.avg.toFixed(1) : "–"} ★</span>
                    <span className="block text-xs" style={{ color: a.score >= 0 ? "#4ade80" : "#f87171", fontFamily: "var(--font-mono)" }}>{a.score > 0 ? "+" : ""}{a.score} pts</span>
                  </span>
                  <span style={{ color: "#475569" }}>{isOpen ? "⌄" : "›"}</span>
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-1 space-y-2" style={{ borderTop: "1px solid #1e2535" }}>
                    <p className="text-xs font-semibold pt-3" style={{ color: "#64748b" }}>AVALIAÇÕES RECEBIDAS</p>
                    {a.counts.map((c) => (
                      <div key={c.star} className="flex items-center gap-3">
                        <span className="w-8 text-xs" style={{ color: "#94a3b8" }}>{c.star} ★</span>
                        <div className="flex-1 h-2 rounded-full" style={{ background: "#1c2030" }}>
                          <div className="h-2 rounded-full" style={{ width: `${(c.count / max) * 100}%`, background: c.star >= 4 ? "#22c55e" : c.star === 3 ? "#fbbf24" : "#ef4444" }} />
                        </div>
                        <span className="w-6 text-right text-xs text-white" style={{ fontFamily: "var(--font-mono)" }}>{c.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
  );
}

const STATUS_COLOR: Record<string, string> = { online: "#22c55e", break: "#f59e0b", offline: "#475569" };
const STATUS_LABEL: Record<string, string> = { online: "Online", break: "Break", offline: "Offline" };
type DayAnalysisView = {
  id: string; name: string; presence: string;
  punches: { type: string; time: string; source: string; status: string; journey: number }[];
  workedMinutes: number; onlineMinutes: number; breakMinutes: number; offlineMinutes: number; onlineInShift: number;
  flags: string[];
  segments: { status: string; from: string; to: string; minutes: number; fromPct: number; widthPct: number }[];
};

function ChiefHorarios() {
  const todayStr = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  const [date, setDate] = useState(todayStr);
  const [data, setData] = useState<DayAnalysisView[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/app-gestao?date=${date}`, { cache: "no-store" });
        const d = await res.json();
        if (cancelled) return;
        if (!res.ok) setError(d.error ?? "Erro ao carregar.");
        else { setData(d.analysts); setError(""); }
      } catch { if (!cancelled) setError("Falha de conexão."); }
    }
    setData(null);
    load();
    const t = date === todayStr ? setInterval(load, 30000) : undefined;
    return () => { cancelled = true; if (t) clearInterval(t); };
  }, [date, todayStr]);

  return (
    <div className="h-full overflow-y-auto px-4 py-4">
      <div className="flex items-center justify-between gap-3 mb-1">
        <h1 className="text-xl font-bold text-white">Horários</h1>
        <input type="date" value={date} max={todayStr} onChange={(e) => e.target.value && setDate(e.target.value)}
          className="text-sm px-3 py-2 rounded-xl outline-none"
          style={{ background: "#141720", border: "1px solid #252a3a", color: "#e2e8f0", colorScheme: "dark" }} />
      </div>
      <p className="text-xs mb-4" style={{ color: "#64748b" }}>Ponto batido x tempo online, em break e offline</p>
      {error && <p className="text-sm" style={{ color: "#f87171" }} role="alert">{error}</p>}
      {!data && !error && <p className="text-sm" style={{ color: "#475569" }}>Carregando...</p>}
      <div className="space-y-3">
        {data?.map((a) => {
          const ok = a.flags.length === 1 && a.flags[0] === "Horários conferem";
          return (
            <div key={a.id} className="rounded-2xl p-4" style={{ background: "#141720", border: "1px solid #1e2535" }}>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full" style={{ background: STATUS_COLOR[a.presence] }} />
                <p className="text-sm font-semibold text-white flex-1 truncate">{a.name}</p>
                <span className="text-xs" style={{ color: "#94a3b8" }}>{STATUS_LABEL[a.presence]} agora</span>
              </div>

              <p className="text-xs font-semibold mb-2" style={{ color: "#64748b" }}>PONTO BATIDO</p>
              {(() => {
                const ids = Array.from(new Set(a.punches.map((x) => x.journey)));
                if (ids.length === 0) ids.push(1);
                return ids.map((j) => (
                  <div key={j} className="mb-3">
                    {ids.length > 1 && <p className="mb-1" style={{ color: "#94a3b8", fontSize: 10 }}>Jornada {j}</p>}
                    <div className="grid grid-cols-4 gap-1.5">
                      {PUNCH_STEPS.map((s) => {
                        const p = a.punches.find((x) => x.type === s.type && x.journey === j);
                        return (
                          <div key={s.type} className="rounded-lg px-1.5 py-1.5 text-center" style={{ background: "#0d0f14", border: `1px solid ${p ? (p.status === "pendente" ? "#f59e0b50" : "#22c55e40") : "#1e2535"}` }}>
                            <p style={{ color: "#64748b", fontSize: 9 }}>{s.label.replace("Ida para o ", "Ida ").replace("Volta do ", "Volta ")}</p>
                            <p className="text-sm" style={{ color: p ? "#fff" : "#334155", fontFamily: "var(--font-mono)", fontWeight: 600 }}>{p ? p.time : "--:--"}</p>
                            {p?.status === "pendente" && <p style={{ color: "#fbbf24", fontSize: 8 }}>pendente</p>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ));
              })()}

              <p className="text-xs font-semibold mb-2" style={{ color: "#64748b" }}>LINHA DO DIA (STATUS)</p>
              <div className="relative h-3 rounded-full overflow-hidden mb-1" style={{ background: "#0d0f14" }}>
                {a.segments.map((s, i) => (
                  <div key={i} className="absolute top-0 h-3" style={{ left: `${s.fromPct}%`, width: `${s.widthPct}%`, background: STATUS_COLOR[s.status] }} />
                ))}
              </div>
              <div className="flex justify-between mb-3" style={{ color: "#475569", fontSize: 9, fontFamily: "var(--font-mono)" }}>
                <span>00h</span><span>06h</span><span>12h</span><span>18h</span><span>24h</span>
              </div>
              {a.segments.filter((s) => s.status !== "offline").length > 0 ? (
                <div className="space-y-1 mb-3">
                  {a.segments.filter((s) => s.status !== "offline").map((s, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <span className="w-2 h-2 rounded-full" style={{ background: STATUS_COLOR[s.status] }} />
                      <span style={{ color: "#e2e8f0", fontFamily: "var(--font-mono)" }}>{s.from}–{s.to}</span>
                      <span style={{ color: "#94a3b8" }}>{STATUS_LABEL[s.status]}</span>
                      <span className="ml-auto" style={{ color: "#64748b" }}>{fmtMin(s.minutes)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs mb-3" style={{ color: "#475569" }}>Sem períodos online ou em break neste dia.</p>
              )}

              <div className="grid grid-cols-3 gap-2 mb-3">
                {[
                  { l: "Horas batidas", v: fmtMin(a.workedMinutes), c: "#e2e8f0" },
                  { l: "Online", v: fmtMin(a.onlineMinutes), c: "#4ade80" },
                  { l: "Break", v: fmtMin(a.breakMinutes), c: "#fbbf24" },
                ].map((m) => (
                  <div key={m.l} className="rounded-lg px-2 py-2" style={{ background: "#0d0f14", border: "1px solid #1e2535" }}>
                    <p style={{ color: "#64748b", fontSize: 9 }}>{m.l}</p>
                    <p className="text-xs" style={{ color: m.c, fontFamily: "var(--font-mono)", fontWeight: 600 }}>{m.v}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                {a.flags.map((f, i) => (
                  <p key={i} className="text-xs rounded-lg px-3 py-2"
                    style={ok ? { background: "#22c55e15", color: "#4ade80" } : f.includes("Horários") ? { color: "#4ade80" } : { background: "#f59e0b15", color: "#fbbf24" }}>
                    {ok ? "✓ " : "⚠ "}{f}
                  </p>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChiefAprovacoes({ approvals }: { approvals: ApprovalEntry[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const pending = approvals.filter((a) => a.status === "pendente");
  const decided = approvals.filter((a) => a.status !== "pendente").slice(0, 10);

  async function decide(id: string, decision: "aprovado" | "recusado") {
    setBusy(id);
    setError("");
    try {
      const res = await fetch("/app-gestao/aprovar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, decision }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setError(d.error ?? "Não foi possível registrar.");
      else router.refresh();
    } catch { setError("Falha de conexão."); }
    setBusy(null);
  }

  const row = (a: ApprovalEntry, isPending: boolean) => (
    <div key={a.id} className="rounded-2xl p-4" style={{ background: "#141720", border: "1px solid #1e2535" }}>
      <div className="flex items-center justify-between mb-1">
        <p className="text-sm font-semibold text-white truncate">{a.analyst}</p>
        {!isPending && <span className="text-xs shrink-0" style={{ color: a.status === "aprovado" ? "#4ade80" : "#f87171", fontWeight: 600 }}>{a.status === "aprovado" ? "Aprovada" : "Recusada"}</span>}
      </div>
      <p className="text-sm" style={{ color: "#e2e8f0" }}>{PUNCH_STEPS.find((s) => s.type === a.type)?.label} · <span style={{ fontFamily: "var(--font-mono)" }}>{a.time}</span></p>
      <p className="text-xs" style={{ color: "#64748b", fontFamily: "var(--font-mono)" }}>{a.date.split("-").reverse().join("/")}</p>
      {a.note && <p className="text-xs mt-2 rounded-lg px-3 py-2" style={{ background: "#0d0f14", color: "#94a3b8" }}>“{a.note}”</p>}
      <div className="grid grid-cols-2 gap-2 mt-3">
        <button disabled={busy === a.id || a.status === "aprovado"} onClick={() => decide(a.id, "aprovado")} className="py-2.5 rounded-xl text-sm"
          style={{ background: "#22c55e20", border: "1px solid #22c55e50", color: "#4ade80", fontWeight: 600, opacity: a.status === "aprovado" ? 0.4 : 1 }}>Aprovar</button>
        <button disabled={busy === a.id || a.status === "recusado"} onClick={() => decide(a.id, "recusado")} className="py-2.5 rounded-xl text-sm"
          style={{ background: "#ef444420", border: "1px solid #ef444450", color: "#f87171", fontWeight: 600, opacity: a.status === "recusado" ? 0.4 : 1 }}>Desaprovar</button>
      </div>
    </div>
  );

  return (
    <div className="h-full overflow-y-auto px-4 py-4">
      <h1 className="text-xl font-bold text-white">Aprovações</h1>
      <p className="text-xs mt-1 mb-4" style={{ color: "#64748b" }}>Batidas de ponto incluídas manualmente pelos analistas</p>
      {error && <p className="text-sm mb-3" style={{ color: "#f87171" }} role="alert">{error}</p>}
      <p className="text-xs font-semibold mb-2" style={{ color: "#fbbf24" }}>PENDENTES ({pending.length})</p>
      <div className="space-y-2 mb-5">
        {pending.length === 0 && <p className="text-sm" style={{ color: "#475569" }}>Nenhuma batida aguardando aprovação.</p>}
        {pending.map((a) => row(a, true))}
      </div>
      {decided.length > 0 && (
        <>
          <p className="text-xs font-semibold mb-2" style={{ color: "#64748b" }}>JÁ DECIDIDAS</p>
          <div className="space-y-2">{decided.map((a) => row(a, false))}</div>
        </>
      )}
    </div>
  );
}

export function ChiefApp({ userName, ranking, approvals }: { userName: string; ranking: RankingEntry[]; approvals: ApprovalEntry[] }) {
  const router = useRouter();
  const [tab, setTab] = useState("ranking");
  const pendingCount = approvals.filter((a) => a.status === "pendente").length;
  const tabs = [
    { id: "ranking", label: "Ranking", icon: "★" },
    { id: "horarios", label: "Horários", icon: "◷" },
    { id: "aprovacoes", label: "Aprovações", icon: "✓" },
  ];
  return (
    <div className="flex flex-col mx-auto h-full" style={{ maxWidth: 430, background: "#0d0f14", overflow: "hidden" }}>
      <TopBar name={userName} role="chefe" onLogout={() => logout(router)} />
      <div className="flex-1 overflow-hidden">
        {tab === "ranking" && <ChiefRanking ranking={ranking} />}
        {tab === "horarios" && <ChiefHorarios />}
        {tab === "aprovacoes" && <ChiefAprovacoes approvals={approvals} />}
      </div>
      <nav className="shrink-0 grid grid-cols-3 px-2 pb-2 pt-2" style={{ background: "#0d0f14", borderTop: "1px solid #1e2535" }}>
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className="flex flex-col items-center gap-1 py-1.5 rounded-xl relative"
            style={tab === t.id ? { color: "#c084fc" } : { color: "#475569" }}>
            <span className="text-lg leading-none">{t.icon}</span>
            <span style={{ fontSize: 10 }}>{t.label}</span>
            {t.id === "aprovacoes" && pendingCount > 0 && (
              <span className="absolute top-0 right-6 min-w-4 h-4 px-1 rounded-full flex items-center justify-center text-white" style={{ background: "#ef4444", fontSize: 9 }}>{pendingCount}</span>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
}

async function logout(router: ReturnType<typeof useRouter>) {
  await fetch("/app-auth/logout", { method: "POST" });
  router.refresh();
}

function ForgotFlow({ role, initialEmail, onBack, onDone }: { role: "analista" | "cliente" | "chefe"; initialEmail: string; onBack: () => void; onDone: () => void }) {
  const [step, setStep] = useState<"email" | "code" | "new">("email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const field = { background: "#141720", border: "1px solid #252a3a", color: "#e2e8f0" };

  async function call(url: string, body: object) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role, email, ...body }) });
      const d = await res.json().catch(() => ({}));
      setLoading(false);
      if (!res.ok) { setError(d.error ?? "Não foi possível concluir."); return null; }
      return d;
    } catch {
      setLoading(false);
      setError("Falha de conexão. Tente novamente.");
      return null;
    }
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (await call("/app-auth/esqueci", {})) setStep("code");
  }
  async function checkCode(e: React.FormEvent) {
    e.preventDefault();
    const d = await call("/app-auth/verificar", { code });
    if (d) { setToken(d.token); setStep("new"); }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) { setError("A senha deve ter pelo menos 8 caracteres."); return; }
    if (pw !== pw2) { setError("As senhas não conferem."); return; }
    if (await call("/app-auth/redefinir", { token, password: pw })) onDone();
  }

  const primary = { background: "#3b82f6", fontWeight: 600, opacity: loading ? 0.6 : 1 };
  return (
    <div className="flex flex-col gap-3">
      {step === "email" && (
        <form onSubmit={sendCode} className="flex flex-col gap-3">
          <p className="text-sm" style={{ color: "#94a3b8" }}>Informe seu e-mail. Enviaremos um código de 6 dígitos.</p>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full p-3 rounded-xl outline-none" style={field} placeholder="voce@empresa.com.br" />
          {error && <p className="text-sm" style={{ color: "#f87171" }} role="alert">{error}</p>}
          <button type="submit" disabled={loading} className="p-3.5 rounded-xl text-white" style={primary}>{loading ? "Enviando..." : "Enviar código"}</button>
        </form>
      )}
      {step === "code" && (
        <form onSubmit={checkCode} className="flex flex-col gap-3">
          <p className="text-sm" style={{ color: "#94a3b8" }}>Se o e-mail estiver cadastrado, enviamos um código de 6 dígitos. Ele vale por 10 minutos.</p>
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="w-full p-3 rounded-xl outline-none text-center" style={{ ...field, fontFamily: "var(--font-mono)", fontSize: 28, letterSpacing: 10 }} placeholder="000000" />
          {error && <p className="text-sm" style={{ color: "#f87171" }} role="alert">{error}</p>}
          <button type="submit" disabled={loading || code.length !== 6} className="p-3.5 rounded-xl text-white" style={{ ...primary, opacity: loading || code.length !== 6 ? 0.6 : 1 }}>{loading ? "Verificando..." : "Verificar código"}</button>
          <button type="button" onClick={() => { setStep("email"); setCode(""); setError(""); }} className="text-sm" style={{ color: "#60a5fa" }}>Reenviar código</button>
        </form>
      )}
      {step === "new" && (
        <form onSubmit={save} className="flex flex-col gap-3">
          <p className="text-sm" style={{ color: "#94a3b8" }}>Código confirmado. Defina sua nova senha.</p>
          <input type="password" required autoComplete="new-password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} className="w-full p-3 rounded-xl outline-none" style={field} placeholder="Nova senha (mín. 8 caracteres)" />
          <input type="password" required autoComplete="new-password" minLength={8} value={pw2} onChange={(e) => setPw2(e.target.value)} className="w-full p-3 rounded-xl outline-none" style={field} placeholder="Repita a nova senha" />
          {error && <p className="text-sm" style={{ color: "#f87171" }} role="alert">{error}</p>}
          <button type="submit" disabled={loading} className="p-3.5 rounded-xl text-white" style={primary}>{loading ? "Salvando..." : "Salvar nova senha"}</button>
        </form>
      )}
      <button type="button" onClick={onBack} className="p-2" style={{ color: "#64748b", fontSize: 13 }}>‹ Voltar ao login</button>
    </div>
  );
}

export function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<"choose" | "analista" | "cliente" | "chefe">("choose");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [notice, setNotice] = useState("");
  const field = { background: "#141720", border: "1px solid #252a3a", color: "#e2e8f0" };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "choose") return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/app-auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role: mode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Não foi possível entrar.");
        setLoading(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Falha de conexão. Tente novamente.");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-full px-6 py-10 overflow-y-auto" style={{ background: "#0d0f14" }}>
      <div className="flex-1 flex flex-col justify-center">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white mb-6"
          style={{ background: "linear-gradient(135deg,#3b82f6,#06b6d4)", fontSize: 26 }}>⊡</div>
        <h1 className="text-white" style={{ fontSize: 28, fontWeight: 700 }}>Central de Chamados</h1>
        <p className="mt-2 mb-8" style={{ color: "#64748b", fontSize: 14 }}>
          {mode === "choose" ? "Como você deseja entrar?" : mode === "analista" ? "Acesso do analista" : mode === "chefe" ? "Acesso do chefe" : "Acesso do cliente"}
        </p>

        {mode === "choose" ? (
          <div className="flex flex-col gap-3">
            <button onClick={() => setMode("analista")} className="text-left p-4 rounded-2xl flex items-center gap-4"
              style={{ background: "#3b82f6", color: "white" }}>
              <span className="text-2xl">◎</span>
              <span className="flex-1">
                <span className="block" style={{ fontWeight: 600 }}>Entrar como Analista</span>
                <span className="block" style={{ fontSize: 12, opacity: 0.8 }}>Dashboard, clientes, fila e relatórios</span>
              </span>
              <span>›</span>
            </button>
            <button onClick={() => setMode("cliente")} className="text-left p-4 rounded-2xl flex items-center gap-4" style={field}>
              <span className="text-2xl" style={{ color: "#06b6d4" }}>◈</span>
              <span className="flex-1">
                <span className="block" style={{ fontWeight: 600 }}>Entrar como Cliente</span>
                <span className="block" style={{ fontSize: 12, color: "#64748b" }}>Acompanhe os chamados da sua empresa</span>
              </span>
              <span style={{ color: "#64748b" }}>›</span>
            </button>
            <button onClick={() => setMode("chefe")} className="text-left p-4 rounded-2xl flex items-center gap-4" style={field}>
              <span className="text-2xl" style={{ color: "#c084fc" }}>★</span>
              <span className="flex-1">
                <span className="block" style={{ fontWeight: 600 }}>Entrar como Chefe</span>
                <span className="block" style={{ fontSize: 12, color: "#64748b" }}>Ranking e desempenho dos analistas</span>
              </span>
              <span style={{ color: "#64748b" }}>›</span>
            </button>
          </div>
        ) : forgot ? (
          <ForgotFlow role={mode} initialEmail={email}
            onBack={() => setForgot(false)}
            onDone={() => { setForgot(false); setPassword(""); setNotice("Senha alterada. Entre com a nova senha."); }} />
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-3">
            {notice && <p className="text-sm" style={{ color: "#4ade80" }} role="status">{notice}</p>}
            <label className="text-xs" style={{ color: "#64748b" }}>E-mail</label>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full p-3 rounded-xl outline-none" style={field} placeholder="voce@empresa.com.br" />
            <label className="text-xs" style={{ color: "#64748b" }}>Senha</label>
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 rounded-xl outline-none" style={field} placeholder="••••••••" />
            {error && <p className="text-sm" style={{ color: "#f87171" }} role="alert">{error}</p>}
            <button type="button" onClick={() => { setForgot(true); setError(""); setNotice(""); }} className="text-sm text-left" style={{ color: "#60a5fa" }}>
              Esqueci minha senha
            </button>
            <button type="submit" disabled={loading} className="p-3.5 rounded-xl text-white mt-2"
              style={{ background: mode === "analista" ? "#3b82f6" : mode === "chefe" ? "#a855f7" : "#06b6d4", fontWeight: 600, opacity: loading ? 0.6 : 1 }}>
              {loading ? "Entrando..." : "Entrar"}
            </button>
            <button type="button" onClick={() => { setMode("choose"); setError(""); }} className="p-2" style={{ color: "#64748b", fontSize: 13 }}>
              ‹ Voltar
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function NewTicket({ analysts, onClose }: { analysts: Analyst[]; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({ title: "", description: "", dept: "", priority: "média", analyst: analysts[0]?.id ?? "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState("");
  const field = { background: "#141720", border: "1px solid #252a3a", color: "#e2e8f0" };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((v) => ({ ...v, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/app-chamados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Não foi possível abrir o chamado.");
      else { setCode(data.code); router.refresh(); }
    } catch {
      setError("Falha de conexão. Tente novamente.");
    }
    setLoading(false);
  }

  return (
    <div className="absolute inset-0 z-20 flex flex-col" style={{ background: "#0d0f14" }}>
      <div className="flex items-center gap-3 px-4 pt-14 pb-3 border-b" style={{ borderColor: "#1e2535" }}>
        <button onClick={onClose} className="w-8 h-8 rounded-xl" style={{ background: "#141720", border: "1px solid #252a3a", color: "#94a3b8" }}>←</button>
        <p className="text-base font-bold text-white">Novo chamado</p>
      </div>
      {code ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 gap-3">
          <p style={{ color: "#94a3b8", fontSize: 13 }}>Chamado aberto. Informe este número ao analista:</p>
          <p className="text-3xl font-bold text-white" style={{ fontFamily: "var(--font-mono)" }}>{code}</p>
          <button onClick={onClose} className="mt-4 px-6 py-3 rounded-xl text-white" style={{ background: "#06b6d4", fontWeight: 600 }}>Concluir</button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
          <label className="text-xs" style={{ color: "#64748b" }}>Analista</label>
          <select required value={f.analyst} onChange={set("analyst")} className="p-3 rounded-xl outline-none" style={field}>
            {analysts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.presence === "online" ? " · online" : a.presence === "break" ? " · em break" : " · offline"}</option>)}
          </select>
          <label className="text-xs" style={{ color: "#64748b" }}>Título</label>
          <input required maxLength={160} value={f.title} onChange={set("title")} className="p-3 rounded-xl outline-none" style={field} placeholder="Ex.: Computador não liga" />
          <label className="text-xs" style={{ color: "#64748b" }}>Descrição</label>
          <textarea rows={4} maxLength={2000} value={f.description} onChange={set("description")} className="p-3 rounded-xl outline-none resize-none" style={field} />
          <label className="text-xs" style={{ color: "#64748b" }}>Departamento</label>
          <input required maxLength={80} value={f.dept} onChange={set("dept")} className="p-3 rounded-xl outline-none" style={field} placeholder="Ex.: Financeiro" />
          <label className="text-xs" style={{ color: "#64748b" }}>Prioridade</label>
          <select value={f.priority} onChange={set("priority")} className="p-3 rounded-xl outline-none" style={field}>
            {["crítica", "alta", "média", "baixa"].map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
          </select>
          {error && <p className="text-sm" style={{ color: "#f87171" }} role="alert">{error}</p>}
          <button type="submit" disabled={loading || !f.analyst} className="p-3.5 rounded-xl text-white mt-2" style={{ background: "#06b6d4", fontWeight: 600, opacity: loading ? 0.6 : 1 }}>
            {loading ? "Abrindo..." : "Abrir chamado"}
          </button>
        </form>
      )}
    </div>
  );
}

function MonthlyBadge({ stats }: { stats: MonthlyStats }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Chamados abertos no mês"
        className="shrink-0 flex flex-col items-center px-3 py-1.5 rounded-xl"
        style={{ background: "#06b6d420", border: "1px solid #06b6d440" }}>
        <span className="text-lg font-bold leading-none" style={{ color: "#22d3ee", fontFamily: "var(--font-mono)" }}>{stats.total}</span>
        <span style={{ color: "#67e8f9", fontSize: 9, marginTop: 2 }}>no mês</span>
      </button>
      {open && (
        <div className="absolute inset-0 z-30 flex items-end" style={{ background: "rgba(0,0,0,0.6)" }} onClick={() => setOpen(false)}>
          <div className="w-full rounded-t-3xl px-5 pt-5 pb-8" style={{ background: "#141720", borderTop: "1px solid #252a3a" }} onClick={(e) => e.stopPropagation()}>
            <p className="text-base font-bold text-white">Chamados abertos por você</p>
            <p className="text-xs mb-4 capitalize" style={{ color: "#64748b" }}>{stats.monthLabel} · zera todo fim de mês</p>
            <div className="space-y-2">
              {stats.byAnalyst.map((a) => (
                <div key={a.name} className="flex items-center justify-between px-4 py-3 rounded-xl" style={{ background: "#0d0f14", border: "1px solid #1e2535" }}>
                  <span className="text-sm text-white">{a.name}</span>
                  <span className="text-sm font-bold" style={{ color: a.count ? "#22d3ee" : "#475569", fontFamily: "var(--font-mono)" }}>{a.count}</span>
                </div>
              ))}
              <div className="flex items-center justify-between px-4 pt-2">
                <span className="text-xs" style={{ color: "#64748b" }}>Total</span>
                <span className="text-sm font-bold text-white" style={{ fontFamily: "var(--font-mono)" }}>{stats.total}</span>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="w-full mt-5 py-3 rounded-2xl text-sm" style={{ background: "#1c2030", color: "#94a3b8" }}>Fechar</button>
          </div>
        </div>
      )}
    </>
  );
}

function TopBar({ name, role, onLogout }: { name: string; role: "analista" | "cliente" | "chefe"; onLogout: () => void }) {
  return (
    <div className="shrink-0 flex items-center gap-3 px-4 pt-8 pb-3" style={{ borderBottom: "1px solid #1e2535", background: "#0d0f14" }}>
      <div className="w-10 h-10 rounded-full flex items-center justify-center text-base font-bold shrink-0"
        style={{ background: role === "analista" ? "#3b82f625" : role === "chefe" ? "#a855f725" : "#06b6d425", color: role === "analista" ? "#60a5fa" : role === "chefe" ? "#c084fc" : "#22d3ee" }}>
        {(name.trim()[0] ?? "?").toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-base font-semibold text-white leading-tight truncate">{name}</p>
        <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>{role === "analista" ? "Analista de T.I." : role === "chefe" ? "Chefe" : "Colaborador"}</p>
      </div>
      <button onClick={onLogout} className="shrink-0 px-4 py-2 rounded-xl text-sm"
        style={{ background: "#141720", border: "1px solid #334155", color: "#e2e8f0", fontWeight: 600 }}>
        Sair
      </button>
    </div>
  );
}

function ClientReports({ reports }: { reports: CustomerReport[] }) {
  return (
    <div className="h-full overflow-y-auto bg-[#0d0f14] px-4 py-4">
      <h1 className="text-xl font-bold text-white">Relatórios</h1>
      <p className="mt-1 mb-4 text-xs text-slate-500">Relatórios dos seus chamados finalizados</p>
      {reports.length === 0 ? (
        <div className="rounded-2xl border border-[#1e2535] bg-[#141720] px-5 py-8 text-center">
          <p className="text-sm font-medium text-white">Nenhum relatório recebido</p>
          <p className="mt-2 text-xs text-slate-500">Quando um analista concluir o relatório de um chamado resolvido, ele aparecerá aqui.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <article key={report.id} className="overflow-hidden rounded-2xl border border-[#1e2535] bg-[#141720]">
              <div className="border-b border-[#1e2535] px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-cyan-400">{report.ticketCode}</span>
                  <span className="rounded-full bg-green-500/10 px-2 py-1 text-xs text-green-400">Finalizado</span>
                </div>
                <p className="text-sm font-semibold text-white mt-1">{report.title}</p>
              </div>
              <div className="px-4 py-3 space-y-2">
                {[
                  ["Solicitante", report.requester || "—"],
                  ["Departamento", report.department || "—"],
                  ["Prioridade", PRIORITY[report.priority]?.label || report.priority],
                  ["Analista", report.analystName],
                  ["Resolvido em", report.resolvedAt],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-4">
                    <span className="text-xs text-slate-500">{label}</span>
                    <span className="text-xs text-right text-white">{value}</span>
                  </div>
                ))}
              </div>
              {report.description && (
                <div className="border-t border-[#1e2535] px-4 py-3">
                  <p className="mb-1 text-xs text-slate-500">Descrição do chamado</p>
                  <p className="whitespace-pre-wrap text-sm text-slate-400">{report.description}</p>
                </div>
              )}
              <div className="border-t border-[#1e2535] bg-green-500/[0.03] px-4 py-3">
                <p className="mb-1 text-xs font-semibold text-green-400">O que foi feito</p>
                <p className="whitespace-pre-wrap text-sm text-white">{report.resolution}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function ClientPortal({ client, userName, analysts, monthly, reports }: { client: Client; userName: string; analysts: Analyst[]; monthly: MonthlyStats; reports: CustomerReport[] }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<"chamados" | "relatorios">("chamados");
  return (
    <div className="flex flex-col mx-auto h-full relative" style={{ maxWidth: 430, background: "#0d0f14", overflow: "hidden" }}>
      <TopBar name={userName} role="cliente" onLogout={() => logout(router)} />
      <div className="flex-1 overflow-hidden">
        {tab === "chamados"
          ? <ClientDetail client={client} headerExtra={<MonthlyBadge stats={monthly} />} />
          : <ClientReports reports={reports} />}
      </div>
      {tab === "chamados" && (
        <div className="shrink-0 border-t border-[#1e2535] bg-[#0d0f14] px-4 pt-3 pb-3">
          <button onClick={() => setCreating(true)}
            className="w-full rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-500 py-4 text-base font-bold text-white">
            + Novo chamado
          </button>
        </div>
      )}
      <nav className="grid shrink-0 grid-cols-2 border-t border-[#1e2535] bg-[#0d0f14] px-2 pt-2 pb-2">
        {[
          { id: "chamados" as const, label: "Chamados", icon: "⊡" },
          { id: "relatorios" as const, label: "Relatórios", icon: "◎" },
        ].map((item) => (
          <button key={item.id} onClick={() => setTab(item.id)}
            className={`flex flex-col items-center gap-1 rounded-xl py-1.5 ${tab === item.id ? "text-cyan-400" : "text-slate-600"}`}>
            <span className="text-lg leading-none">{item.icon}</span>
            <span className="text-[9px]">{item.label}</span>
          </button>
        ))}
      </nav>
      <ReviewPrompt />
      {creating && <NewTicket analysts={analysts} onClose={() => setCreating(false)} />}
    </div>
  );
}

function AnalystApp() {
  const router = useRouter();
  const userName = useContext(UserNameContext);
  const CLIENTS = useContext(ClientsContext);
  const [tab, setTab] = useState("dashboard");
  const [pendingClient, setPendingClient] = useState<Client | null>(null);

  const totalCritical = CLIENTS.reduce((a, c) => a + c.tickets.filter((t) => !t.slaOk).length, 0);

  function goToClient(c: Client) {
    setPendingClient(c);
    setTab("fila");
  }

  return (
    <div className="flex flex-col mx-auto relative h-full"
      style={{ maxWidth: 430, background: "#0d0f14", overflow: "hidden" }}>
      <TopBar name={userName} role="analista" onLogout={() => logout(router)} />
      <div className="flex-1 overflow-hidden">
        {tab === "dashboard" && <Dashboard onClientSelect={goToClient} />}
                {tab === "fila" && <FilaGeral initialClientId={pendingClient?.id ?? null} key={pendingClient?.id ?? "fila"} />}
        {tab === "avaliacoes" && <Avaliacoes />}
        {tab === "relatorios" && <Relatorios />}
      </div>

      <nav className="shrink-0 grid grid-cols-4 px-2 pb-2 pt-2"
        style={{ background: "#0d0f14", borderTop: "1px solid #1e2535" }}>
        {TABS.map((t) => (
          <button key={t.id} onClick={() => { setTab(t.id); if (t.id !== "fila") setPendingClient(null); }}
            className="flex flex-col items-center gap-1 py-1.5 rounded-xl relative transition-all"
            style={tab === t.id ? { color: "#60a5fa" } : { color: "#475569" }}>
            <span className="text-lg leading-none">{t.icon}</span>
            <span style={{ fontSize: 9 }}>{t.label}</span>
            {t.id === "fila" && totalCritical > 0 && (
              <span className="absolute top-1 right-3 w-4 h-4 rounded-full flex items-center justify-center text-white"
                style={{ background: "#ef4444", fontSize: 8, fontFamily: "var(--font-mono)" }}>
                {totalCritical}
              </span>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
}

export default function HelpDesk({
  role, userName, userId = "", clients, analysts = [], monthly, reviews = null, ponto = null, customerReports = [],
}: { ponto?: PontoData | null; role: "analista" | "cliente"; userName: string; userId?: string; clients: Client[]; analysts?: Analyst[]; monthly: MonthlyStats; reviews?: ReviewsSummary | null; customerReports?: CustomerReport[] }) {
  return (
    <RoleContext.Provider value={role}>
      <ClientsContext.Provider value={clients}>
      <UserNameContext.Provider value={userName}>
      <UserIdContext.Provider value={userId}>
      <PontoContext.Provider value={ponto}>
      <ReviewsContext.Provider value={reviews}>
        {role === "cliente" && clients[0] ? (
          <ClientPortal client={clients[0]} userName={userName} analysts={analysts} monthly={monthly} reports={customerReports} />
        ) : role === "cliente" ? (
          <p className="p-6 text-sm" style={{ color: "#94a3b8" }}>Nenhuma empresa vinculada à sua conta.</p>
        ) : (
          <AnalystApp />
        )}
      </ReviewsContext.Provider>
      </PontoContext.Provider>
      </UserIdContext.Provider>
      </UserNameContext.Provider>
      </ClientsContext.Provider>
    </RoleContext.Provider>
  );
}
