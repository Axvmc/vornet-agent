"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Sparkles, Send, Loader2, AlertTriangle, CheckCircle2,
  Clock, CircleDot, XCircle, User, Server, Tag, Brain, MessageSquare,
  Trash2, Edit3, Bot, UserCheck, Activity, Wifi, WifiOff, RefreshCw
} from "lucide-react";
import { TicketThread } from "@/components/TicketThread";

type Ticket = {
  id: string;
  reference_id: string | null;
  title: string;
  description: string;
  reporter_name: string | null;
  device_id: string | null;
  device_name: string | null;
  device_ip: string | null;
  device_vendor: string | null;
  status: string;
  urgency_ai: string | null;
  urgency_final: string | null;
  category: string | null;
  confidence: number | null;
  ai_reasoning: string | null;
  ai_reply: string | null;
  auto_resolved: boolean | null;
  replied_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  resolved_at: string | null;
};

type AiTraceRow = {
  id: string;
  task_type: string;
  status: string;
  summary: string | null;
  result: unknown;
  started_at: string;
  completed_at: string | null;
};

const STATUSES = ["open", "needs_review", "in_progress", "waiting_reply", "resolved", "closed"];
const URGENCIES = ["critical", "high", "medium", "low"];

const STATUS_META: Record<string, { label: string; color: string; bg: string; icon: React.ComponentType<{ className?: string }> }> = {
  open: { label: "Open", color: "text-blue-700", bg: "bg-blue-50", icon: CircleDot },
  needs_review: { label: "Needs Review", color: "text-amber-700", bg: "bg-amber-50", icon: AlertTriangle },
  in_progress: { label: "In Progress", color: "text-violet-700", bg: "bg-violet-50", icon: Clock },
  waiting_reply: { label: "Waiting Reply", color: "text-cyan-700", bg: "bg-cyan-50", icon: Clock },
  resolved: { label: "Resolved", color: "text-emerald-700", bg: "bg-emerald-50", icon: CheckCircle2 },
  closed: { label: "Closed", color: "text-slate-500", bg: "bg-slate-100", icon: XCircle },
};

const URGENCY_META: Record<string, { label: string; color: string; bg: string }> = {
  critical: { label: "Critical", color: "text-red-700", bg: "bg-red-50" },
  high: { label: "High", color: "text-orange-700", bg: "bg-orange-50" },
  medium: { label: "Medium", color: "text-amber-700", bg: "bg-amber-50" },
  low: { label: "Low", color: "text-slate-600", bg: "bg-slate-100" },
};

function fmtDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtTime(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function TicketDetailClient({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [trace, setTrace] = useState<AiTraceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [triaging, setTriaging] = useState(false);
  const [generatingReply, setGeneratingReply] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [replyDraft, setReplyDraft] = useState("");
  const [editingReply, setEditingReply] = useState(false);
  const [live, setLive] = useState(true);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setTicket(data.ticket);
      setTrace(data.ai_trace ?? []);
      setReplyDraft((prev) => (editingReply ? prev : data.ticket.ai_reply ?? ""));
      setError(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load ticket");
    } finally {
      setLoading(false);
    }
  }, [ticketId, editingReply]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 4000);
    return () => clearInterval(t);
  }, [live, load]);

  async function runTriage() {
    setTriaging(true);
    setError(null);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/triage`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Triage gagal");
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Triage gagal");
    } finally {
      setTriaging(false);
    }
  }

  async function generateReply() {
    setGeneratingReply(true);
    setError(null);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generate reply gagal");
      setReplyDraft(data.ai_reply);
      setEditingReply(false);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Generate reply gagal");
    } finally {
      setGeneratingReply(false);
    }
  }

  async function sendReply() {
    if (!replyDraft.trim()) return;
    setSendingReply(true);
    setError(null);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", text: replyDraft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Send reply gagal");
      setEditingReply(false);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Send reply gagal");
    } finally {
      setSendingReply(false);
    }
  }

  async function updateField(field: string, value: unknown) {
    try {
      const res = await fetch(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await load(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Update gagal");
    }
  }

  async function approveTriage() {
    if (!ticket) return;
    await updateField("urgency_final", ticket.urgency_ai);
    await updateField("status", "in_progress");
  }

  async function deleteTicket() {
    if (!confirm(`Hapus ticket "${ticket?.title}"?`)) return;
    try {
      const res = await fetch(`/api/tickets/${ticketId}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.push("/dashboard/tickets");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Delete gagal");
    }
  }

  if (loading && !ticket) {
    return (
      <div className="flex min-h-full items-center justify-center bg-slate-50">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error && !ticket) {
    return (
      <div className="min-h-full bg-slate-50 p-6">
        <div className="mx-auto max-w-4xl rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle className="mr-2 inline h-4 w-4" />
          {error}
        </div>
      </div>
    );
  }

  if (!ticket) return null;

  const sMeta = STATUS_META[ticket.status] ?? STATUS_META.open;
  const StatusIcon = sMeta.icon;
  const urg = ticket.urgency_final ?? ticket.urgency_ai;
  const uMeta = urg ? URGENCY_META[urg] : null;
  const ref = ticket.reference_id || ("TKT-" + ticket.id.slice(0, 8).toUpperCase());

  const timeline = [
    { label: "Dibuat", time: ticket.created_at, done: true },
    { label: "AI Triage", time: ticket.urgency_ai ? ticket.created_at : null, done: !!ticket.urgency_ai },
    { label: "Review", time: ticket.reviewed_at, done: !!ticket.reviewed_at },
    { label: "Reply", time: ticket.replied_at, done: !!ticket.replied_at },
    { label: "Resolved", time: ticket.resolved_at, done: !!ticket.resolved_at },
  ];

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-6">
        {/* Header */}
        <div className="mb-5">
          <div className="flex items-center justify-between">
            <Link
              href="/dashboard/tickets"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Tickets
            </Link>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setLive((v) => !v)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                  live
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-white text-slate-500"
                }`}
              >
                {live ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {live ? "LIVE" : "Paused"}
              </button>
              <button
                onClick={() => load(true)}
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-100"
                title="Refresh"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-slate-500">{ref}</span>
                {ticket.auto_resolved && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    <Bot className="h-3 w-3" />
                    AI Auto-Solved
                  </span>
                )}
                {ticket.status === "needs_review" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                    <UserCheck className="h-3 w-3" />
                    Escalated to Human
                  </span>
                )}
              </div>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">{ticket.title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-full ${sMeta.bg} ${sMeta.color} px-2.5 py-1 text-xs font-semibold`}>
                  <StatusIcon className="h-3.5 w-3.5" />
                  {sMeta.label}
                </span>
                {uMeta && (
                  <span className={`rounded-full ${uMeta.bg} ${uMeta.color} px-2.5 py-1 text-xs font-semibold`}>
                    {uMeta.label}
                  </span>
                )}
                {ticket.category && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    <Tag className="h-3 w-3" />
                    {ticket.category}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={ticket.status}
                onChange={(e) => updateField("status", e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_META[s]?.label ?? s}
                  </option>
                ))}
              </select>
              <button
                onClick={deleteTicket}
                className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                title="Hapus ticket"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Main column */}
          <div className="space-y-5 lg:col-span-2">
            {/* Description */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <MessageSquare className="h-4 w-4 text-slate-500" />
                Deskripsi Masalah
              </h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {ticket.description}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {ticket.reporter_name || "Anonim"}
                </span>
                {ticket.device_name && (
                  <span className="flex items-center gap-1">
                    <Server className="h-3 w-3" />
                    {ticket.device_name}
                    {ticket.device_ip && ` Â· ${ticket.device_ip}`}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {fmtDate(ticket.created_at)}
                </span>
              </div>
            </section>

            {/* AI Triage */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Brain className="h-4 w-4 text-blue-600" />
                  AI Triage & Analysis
                </h2>
                <button
                  onClick={runTriage}
                  disabled={triaging}
                  className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                >
                  {triaging ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {ticket.urgency_ai ? "Re-triage" : "Triage dengan AI"}
                </button>
              </div>

              {!ticket.urgency_ai ? (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-500">
                  Belum ada triage. Klik <strong>Triage dengan AI</strong>.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Urgency (AI)</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 capitalize">{ticket.urgency_ai}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Kategori</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{ticket.category}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Confidence</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {ticket.confidence != null ? `${Math.round(ticket.confidence * 100)}%` : "-"}
                      </p>
                    </div>
                  </div>

                  {ticket.ai_reasoning && (
                    <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-blue-700">Alasan AI</p>
                      <p className="text-sm text-slate-700">{ticket.ai_reasoning}</p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <label className="text-xs font-medium text-slate-600">Urgency final:</label>
                    <select
                      value={ticket.urgency_final ?? ""}
                      onChange={(e) => updateField("urgency_final", e.target.value || null)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                    >
                      <option value="">â€” Belum ditentukan â€”</option>
                      {URGENCIES.map((u) => (
                        <option key={u} value={u}>{URGENCY_META[u].label}</option>
                      ))}
                    </select>
                    {!ticket.urgency_final && ticket.status === "needs_review" && (
                      <button
                        onClick={approveTriage}
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Setujui & Mulai
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* AI Reply / Trace */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Send className="h-4 w-4 text-emerald-600" />
                  Reply ke Pelapor
                </h2>
                <button
                  onClick={generateReply}
                  disabled={generatingReply || !ticket.urgency_ai}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                  title={!ticket.urgency_ai ? "Triage dulu sebelum generate reply" : ""}
                >
                  {generatingReply ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {ticket.ai_reply ? "Regenerate" : "Generate Reply"}
                </button>
              </div>

              {!ticket.ai_reply ? (
                <div className="space-y-3">
                  <textarea
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    rows={5}
                    placeholder="Tulis balasan langsung dari admin/teknisi ke pelapor, atau klik Generate AI untuk buat draft..."
                    className="w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-400">
                      Tiket high/critical bisa dibalas manual tanpa nunggu AI.
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={generateReply}
                        disabled={generatingReply || !ticket.urgency_ai}
                        className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                      >
                        {generatingReply ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                        Generate AI
                      </button>
                      <button
                        type="button"
                        onClick={sendReply}
                        disabled={sendingReply || !replyDraft.trim()}
                        className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {sendingReply ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                        Kirim Reply
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {ticket.auto_resolved && (
                    <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                      <Bot className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-semibold">AI sudah membalas & menyelesaikan ticket ini secara otomatis.</p>
                        <p className="mt-0.5 text-emerald-700/80">
                          Dikirim pada {fmtDate(ticket.replied_at)} Â· Diselesaikan pada {fmtDate(ticket.resolved_at)}
                        </p>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        {ticket.replied_at ? "Reply Terkirim" : "Draft Reply"}
                      </label>
                      <button
                        onClick={() => setEditingReply((v) => !v)}
                        className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                      >
                        <Edit3 className="h-3 w-3" />
                        {editingReply ? "Selesai Edit" : "Edit"}
                      </button>
                    </div>
                    {editingReply ? (
                      <textarea
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        rows={10}
                        className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400"
                      />
                    ) : (
                      <div className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                        {replyDraft}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-500">
                      {ticket.replied_at ? `Terkirim: ${fmtDate(ticket.replied_at)}` : "Belum terkirim"}
                    </span>
                    <button
                      onClick={sendReply}
                      disabled={sendingReply || !replyDraft.trim()}
                      className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {sendingReply ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      {ticket.replied_at ? "Kirim Ulang" : "Kirim Reply"}
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Sidebar */}
          <div className="space-y-5">
            {/* Timeline */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Timeline</h2>
              <ol className="space-y-3">
                {timeline.map((t, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                        t.done ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {t.done ? <CheckCircle2 className="h-3 w-3" /> : <CircleDot className="h-3 w-3" />}
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs font-medium ${t.done ? "text-slate-900" : "text-slate-400"}`}>{t.label}</p>
                      {t.time && <p className="text-[11px] text-slate-500">{fmtDate(t.time)}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {/* AI Activity Trace ("bekas AI") */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Activity className="h-4 w-4 text-blue-600" />
                Jejak AI (Audit)
              </h2>
              {trace.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada aktivitas AI untuk ticket ini.</p>
              ) : (
                <ol className="space-y-3">
                  {trace.map((tr) => (
                    <li key={tr.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                          {tr.task_type}
                        </span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          tr.status === "success" || tr.status === "completed"
                            ? "bg-emerald-100 text-emerald-700"
                            : tr.status === "escalated"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-slate-200 text-slate-600"
                        }`}>
                          {tr.status}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700">{tr.summary}</p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {fmtDate(tr.started_at)} Â· {fmtTime(tr.started_at)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* Metadata */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Metadata</h2>
              <dl className="space-y-2 text-xs">
                <div>
                  <dt className="text-slate-500">Reference ID</dt>
                  <dd className="font-mono text-[11px] font-semibold text-slate-700">{ref}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Ticket ID</dt>
                  <dd className="font-mono text-[10px] text-slate-700 break-all">{ticket.id}</dd>
                </div>
                {ticket.device_id && (
                  <div>
                    <dt className="text-slate-500">Device</dt>
                    <dd className="text-slate-700">
                      <Link href="/dashboard/devices" className="text-blue-600 hover:underline">
                        {ticket.device_name}
                      </Link>
                      {ticket.device_vendor && (
                        <span className="ml-1 text-slate-400">({ticket.device_vendor})</span>
                      )}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-slate-500">Dibuat</dt>
                  <dd className="text-slate-700">{fmtDate(ticket.created_at)}</dd>
                </div>
                {ticket.resolved_at && (
                  <div>
                    <dt className="text-slate-500">Selesai</dt>
                    <dd className="text-slate-700">{fmtDate(ticket.resolved_at)}</dd>
                  </div>
                )}
              </dl>
            </section>
          </div>
        </div>
      </div>

        <div className="mt-5">
          <TicketThread ticketId={ticket.id} viewerRole="admin" viewerName="Vornet Admin" />
        </div>
    </div>
  );
}