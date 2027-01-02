"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, ChevronRight } from "lucide-react";

type Ticket = {
  id: string;
  reference_id: string | null;
  title: string;
  status: string;
  urgency_final: string | null;
  urgency_ai: string | null;
  created_at: string;
  resolved_at: string | null;
};

function fmtDate(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("en-US", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

export default function SupportMyTicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [reporter, setReporter] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("vornet_reporter") || "";
    setReporter(saved);
  }, []);

  useEffect(() => {
    if (!reporter) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`/api/tickets?reporter=${encodeURIComponent(reporter)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setTickets(d.tickets ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [reporter]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold text-slate-900">My Tickets</h1>
      <p className="mt-1 text-sm text-slate-500">
        History of tickets you have submitted.
      </p>

      {!reporter ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm text-slate-600">No reporter identity found yet.</p>
          <Link
            href="/support/submit"
            className="mt-3 inline-block rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Submit Your First Ticket
          </Link>
        </div>
      ) : loading ? (
        <p className="mt-6 text-sm text-slate-400">Loading...</p>
      ) : tickets.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <FileText className="h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-600">No tickets yet</p>
          <Link
            href="/support/submit"
            className="mt-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Submit Ticket
          </Link>
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {tickets.map((t) => (
            <li key={t.id}>
              <Link
                href={`/support/tickets/${t.id}`}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-red-300 hover:bg-red-50/40"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {t.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {t.reference_id || `TKT-${t.id.slice(0, 8).toUpperCase()}`} ·{" "}
                    {fmtDate(t.created_at)}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                  {t.status.replace("_", " ")}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}