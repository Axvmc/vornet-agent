"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Bot, User, FileText } from "lucide-react";
import { TicketThread } from "@/components/TicketThread";

type TicketDetail = {
  id: string;
  reference_id: string | null;
  title: string;
  description: string;
  status: string;
  urgency_ai: string | null;
  urgency_final: string | null;
  ai_reasoning: string | null;
  ai_reply: string | null;
  auto_resolved: boolean | null;
  created_at: string;
  resolved_at: string | null;
  reporter_name: string | null;
};

export default function SupportTicketDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [t, setT] = useState<TicketDetail | null>(null);
  const [viewer, setViewer] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("vornet_reporter") || "";
      setViewer(saved);
    } catch {}
    fetch(`/api/tickets/${id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setT(d.ticket ?? d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="p-8 text-sm text-slate-400">Memuat...</p>;
  if (!t) return <p className="p-8 text-sm text-rose-600">Ticket tidak ditemukan.</p>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Link
        href="/support/tickets"
        className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke My Tickets
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] text-slate-500">
              {t.reference_id || `TKT-${t.id.slice(0, 8).toUpperCase()}`}
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900">{t.title}</h1>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase text-slate-700">
            {t.status.replace("_", " ")}
          </span>
        </div>

        <div className="mt-4 space-y-4 text-sm">
          <div>
            <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-500">
              <FileText className="h-3.5 w-3.5" /> Deskripsi
            </p>
            <p className="whitespace-pre-wrap text-slate-700">{t.description}</p>
          </div>

          {t.ai_reasoning && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-500">
                <Bot className="h-3.5 w-3.5" /> AI Reasoning
              </p>
              <p className="text-xs text-slate-700">{t.ai_reasoning}</p>
            </div>
          )}

          {t.ai_reply && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
              <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase text-blue-700">
                <Bot className="h-3.5 w-3.5" /> AI Reply
              </p>
              <p className="whitespace-pre-wrap text-xs text-blue-900">{t.ai_reply}</p>
            </div>
          )}

          {t.reporter_name && (
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <User className="h-3.5 w-3.5" /> Dilaporkan oleh {t.reporter_name}
            </p>
          )}
        </div>
      </div>

      <TicketThread
        ticketId={t.id}
        viewerRole="user"
        viewerName={viewer || t.reporter_name || "Reporter"}
      />
    </div>
  );
}