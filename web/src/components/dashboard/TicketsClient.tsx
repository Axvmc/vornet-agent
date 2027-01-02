"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus, Search, RefreshCw, Download, Filter, ChevronRight, ChevronLeft,
  CheckCircle2, Clock, AlertTriangle, CircleDot, XCircle, Sparkles, Bot,
  UserCheck, Wifi, WifiOff, Play, Pause, FileText, ExternalLink
} from "lucide-react";
import { TicketCreateModal } from "./TicketCreateModal";

export type TicketRow = {
  id: string;
  reference_id: string | null;
  title: string;
  description: string;
  reporter_name: string | null;
  device_id: string | null;
  device_name: string | null;
  status: string;
  urgency_ai: string | null;
  urgency_final: string | null;
  category: string | null;
  confidence: number | null;
  ai_reasoning: string | null;
  ai_reply: string | null;
  auto_resolved: boolean | null;
  replied_at: string | null;
  reviewed_at: string | null;
  created_at: string;
  resolved_at: string | null;
  last_updated?: string | null;
};

type Stats = {
  total: number;
  resolved: number;
  needs_human: number;
  open: number;
  auto_resolved: number;
};

const STATUS_META: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  open: { label: "Open", color: "text-blue-700", bg: "bg-blue-50", dot: "bg-blue-500" },
  needs_review: { label: "Needs Review", color: "text-amber-700", bg: "bg-amber-50", dot: "bg-amber-500" },
  in_progress: { label: "In Progress", color: "text-violet-700", bg: "bg-violet-50", dot: "bg-violet-500" },
  waiting_reply: { label: "Waiting Reply", color: "text-cyan-700", bg: "bg-cyan-50", dot: "bg-cyan-500" },
  resolved: { label: "Resolved", color: "text-emerald-700", bg: "bg-emerald-50", dot: "bg-emerald-500" },
  closed: { label: "Closed", color: "text-slate-500", bg: "bg-slate-100", dot: "bg-slate-400" },
};

const URGENCY_META: Record<string, { label: string; color: string; bg: string }> = {
  critical: { label: "CRITICAL", color: "text-red-700", bg: "bg-red-100" },
  high: { label: "HIGH", color: "text-orange-700", bg: "bg-orange-100" },
  medium: { label: "MEDIUM", color: "text-amber-700", bg: "bg-amber-100" },
  low: { label: "LOW", color: "text-slate-600", bg: "bg-slate-100" },
};

function fmtDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function refId(t: TicketRow): string {
  if (t.reference_id) return t.reference_id;
  return "TKT-" + t.id.slice(0, 8).toUpperCase();
}

function aiTraceBadge(t: TicketRow) {
  if (t.auto_resolved) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
        <Bot className="h-3 w-3" /> AI Auto-Solved
      </span>
    );
  }
  if (t.status === "needs_review" && t.urgency_ai) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
        <UserCheck className="h-3 w-3" /> Escalated to Human
      </span>
    );
  }
  if (t.replied_at && t.ai_reply) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
        <Sparkles className="h-3 w-3" /> AI Replied
      </span>
    );
  }
  if (t.urgency_ai) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
        <Sparkles className="h-3 w-3" /> AI Triaged
      </span>
    );
  }
  return null;
}

export function TicketsClient() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, resolved: 0, needs_human: 0, open: 0, auto_resolved: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [urgencyFilter, setUrgencyFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [live, setLive] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const pageSize = 8;
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (urgencyFilter !== "all") params.set("urgency", urgencyFilter);
      if (q.trim()) params.set("q", q.trim());

      const qs = params.toString();
      const endpoint = qs ? `/api/tickets?${qs}` : "/api/tickets";

      const res = await fetch(endpoint, { cache: "no-store" });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        console.error("[TicketsClient] fetch failed:", res.status, endpoint, body);
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      setTickets(data.tickets ?? []);
      setStats(data.stats ?? { total: 0, resolved: 0, needs_human: 0, open: 0, auto_resolved: 0 });
      setError(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, urgencyFilter, q]);

  useEffect(() => {
    const t = setTimeout(() => load(), 200);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    if (!live) return;
    tickRef.current = setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 4000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [live, load]);

  const totalPages = Math.max(1, Math.ceil(tickets.length / pageSize));
  const pageTickets = useMemo(() => {
    const start = (page - 1) * pageSize;
    return tickets.slice(start, start + pageSize);
  }, [tickets, page]);

  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function downloadCsv() {
    const rows = [
      ["Reference ID", "Date", "Last Updated", "Subject", "Reporter", "Device", "Status", "Priority", "AI Trace", "Auto Resolved"],
      ...tickets.map((t) => [
        refId(t),
        fmtDate(t.created_at),
        fmtDate(t.last_updated ?? t.resolved_at ?? t.replied_at ?? t.created_at),
        t.title.replace(/"/g, '""'),
        t.reporter_name ?? "-",
        t.device_name ?? "-",
        t.status,
        (t.urgency_final ?? t.urgency_ai ?? "-").toUpperCase(),
        t.auto_resolved ? "AI Auto-Solved" : (t.status === "needs_review" ? "Escalated to Human" : (t.urgency_ai ? "AI Triaged" : "-")),
        t.auto_resolved ? "yes" : "no",
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c)}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vornet-tickets-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-6">
        {/* ===== Header ===== */}
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Support Ticket</h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              <span>Dashboard</span>
              <ChevronRight className="h-3 w-3" />
              <span className="font-medium text-slate-700">Support Ticket</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLive((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                live
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-500"
              }`}
              title={live ? "Realtime aktif (polling 4s)" : "Realtime paused"}
            >
              {live ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {live ? "LIVE" : "Paused"}
            </button>
            <button
              onClick={() => load()}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100"
              title="Refresh"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <Link
              href="/support/submit"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              title="Buka portal publik (Open Ticket)"
            >
              Public Portal
              <ExternalLink className="h-3 w-3" />
            </Link>
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Submit a ticket
            </button>
          </div>
        </div>

        {/* ===== KPI Bar ===== */}
        <div className="mb-5 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900">{stats.total}</p>
              <p className="text-xs text-slate-500">Total Tickets</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900">{stats.resolved}</p>
              <p className="text-xs text-slate-500">
                Resolved {stats.auto_resolved > 0 && <span className="font-semibold text-emerald-600">({stats.auto_resolved} by AI)</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900">{stats.needs_human}</p>
              <p className="text-xs text-slate-500">Needs Human Review</p>
            </div>
          </div>
        </div>

        {/* ===== Toolbar ===== */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search for an entry (ID, judul, pelapor...)"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="bg-transparent text-xs font-medium text-slate-700 outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="open">Open</option>
              <option value="needs_review">Needs Review</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_reply">Waiting Reply</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
            <span className="mx-1 h-4 w-px bg-slate-200" />
            <select
              value={urgencyFilter}
              onChange={(e) => { setUrgencyFilter(e.target.value); setPage(1); }}
              className="bg-transparent text-xs font-medium text-slate-700 outline-none"
            >
              <option value="all">Semua Priority</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <button
            onClick={downloadCsv}
            className="ml-auto flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </div>
        )}

        {/* ===== Mobile Card View ===== */}
        <div className="space-y-3 md:hidden">
          {loading && tickets.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
              Memuat tickets...
            </div>
          ) : tickets.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <FileText className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-600">Belum ada ticket</p>
            </div>
          ) : (
            pageTickets.map((t) => {
              const sMeta = STATUS_META[t.status] ?? STATUS_META.open;
              const urg = t.urgency_final ?? t.urgency_ai;
              const uMeta = urg ? URGENCY_META[urg] : null;
              return (
                <Link
                  key={t.id}
                  href={`/dashboard/tickets/${t.id}`}
                  className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[10px] font-semibold text-slate-500">
                        {refId(t)}
                      </p>
                      <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                        {t.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {t.reporter_name || "Anonim"}
                        {t.device_name ? ` ${"\u00B7"} ${t.device_name}` : ""}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1 rounded-full ${sMeta.bg} ${sMeta.color} px-2 py-0.5 text-[10px] font-semibold`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${sMeta.dot}`} />
                      {sMeta.label}
                    </span>
                    {uMeta && (
                      <span className={`rounded-full ${uMeta.bg} ${uMeta.color} px-2 py-0.5 text-[10px] font-bold tracking-wide`}>
                        {uMeta.label}
                      </span>
                    )}
                    {aiTraceBadge(t)}
                  </div>
                  <p className="mt-2 text-[10px] text-slate-400">
                    {fmtDate(t.created_at)} {String.fromCharCode(183)} Updated {fmtDate(t.last_updated ?? t.resolved_at ?? t.replied_at ?? t.created_at)}
                  </p>
                </Link>
              );
            })
          )}
          {tickets.length > 0 && (
            <div className="flex items-center justify-between px-1 py-2 text-xs text-slate-500">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-40"
              >
                Prev
              </button>
              <span>
                Page {page} / {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>

        {/* ===== Desktop Table ===== */}
        <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:block">
          {loading && tickets.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400">Memuat tickets...</div>
          ) : tickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 p-16 text-center">
              <FileText className="h-10 w-10 text-slate-300" />
              <p className="text-sm font-medium text-slate-600">Belum ada ticket</p>
              <p className="text-xs text-slate-400">
                Klik "Submit a ticket" — AI akan langsung analisis & auto-reply jika prioritasnya medium/low.
              </p>
            </div>
          ) : (
            <>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="w-8 px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={selected.size > 0 && selected.size === pageTickets.length}
                        onChange={(e) => {
                          if (e.target.checked) setSelected(new Set(pageTickets.map((t) => t.id)));
                          else setSelected(new Set());
                        }}
                        className="rounded border-slate-300"
                      />
                    </th>
                    <th className="px-3 py-2.5">Reference ID</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Last Updated</th>
                    <th className="px-3 py-2.5">Subject</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Priority</th>
                    <th className="px-3 py-2.5">AI Trace</th>
                    <th className="w-8 px-3 py-2.5"></th>
                  </tr>
                </thead>
                <tbody>
                  {pageTickets.map((t) => {
                    const sMeta = STATUS_META[t.status] ?? STATUS_META.open;
                    const urg = t.urgency_final ?? t.urgency_ai;
                    const uMeta = urg ? URGENCY_META[urg] : null;
                    return (
                      <tr key={t.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            checked={selected.has(t.id)}
                            onChange={() => toggleSelect(t.id)}
                            className="rounded border-slate-300"
                          />
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] font-semibold text-slate-700">
                          {refId(t)}
                        </td>
                        <td className="px-3 py-3 text-slate-600">{fmtDate(t.created_at)}</td>
                        <td className="px-3 py-3 text-slate-600">
                          {fmtDate(t.last_updated ?? t.resolved_at ?? t.replied_at ?? t.created_at)}
                        </td>
                        <td className="max-w-[260px] px-3 py-3">
                          <Link
                            href={`/dashboard/tickets/${t.id}`}
                            className="block truncate font-medium text-slate-900 hover:text-blue-600"
                          >
                            {t.title}
                          </Link>
                          <p className="mt-0.5 truncate text-[11px] text-slate-400">
                            {t.reporter_name || "Anonim"}
                            {t.device_name ? ` ${"\u00B7"} ${t.device_name}` : ""}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <span className={`inline-flex items-center gap-1.5 rounded-full ${sMeta.bg} ${sMeta.color} px-2 py-0.5 text-[10px] font-semibold`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${sMeta.dot}`} />
                            {sMeta.label}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          {uMeta ? (
                            <span className={`rounded-full ${uMeta.bg} ${uMeta.color} px-2 py-0.5 text-[10px] font-bold tracking-wide`}>
                              {uMeta.label}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {aiTraceBadge(t) ?? <span className="text-[11px] text-slate-400">-</span>}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <Link
                            href={`/dashboard/tickets/${t.id}`}
                            className="inline-flex items-center rounded-md p-1 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
                <span>
                  Showing {(page - 1) * pageSize + 1} {String.fromCharCode(8211)} {Math.min(page * pageSize, tickets.length)} from {tickets.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="rounded-md border border-slate-200 p-1 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  {Array.from({ length: totalPages }).slice(0, 5).map((_, i) => {
                    const p = i + 1;
                    return (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`h-7 w-7 rounded-md text-xs font-semibold ${
                          page === p
                            ? "bg-slate-900 text-white"
                            : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                  {totalPages > 5 && <span className="px-1">...</span>}
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="rounded-md border border-slate-200 p-1 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {showCreate && (
        <TicketCreateModal
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            load();
          }}
        />
      )}
    </div>
  );
}