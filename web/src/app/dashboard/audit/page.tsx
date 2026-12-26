"use client";
import React, { useCallback, useEffect, useState } from "react";

type Task = {
  id: string;
  task_type: string;
  status: string;
  summary: string;
  result?: any;
  device_id?: string | null;
  ticket_id?: string | null;
  alert_id?: string | null;
  started_at: string;
  completed_at?: string | null;
};

const TYPE_LABEL: Record<string, string> = {
  config_applied: "Config Applied",
  config_rejected: "Config Rejected",
  human_terminal: "Human Terminal",
  device_added: "Device Added",
  config_rollback: "Rollback",
  config_noop: "No-op",
  alert_resolved: "Alert Resolved",
  alert_escalated: "Alert Escalated",
  ticket_triaged: "Ticket Triaged",
};

const STATUS_COLOR: Record<string, string> = {
  success: "bg-emerald-100 text-emerald-700",
  completed: "bg-blue-100 text-blue-700",
  rejected: "bg-rose-100 text-rose-700",
  failed: "bg-rose-100 text-rose-700",
  rolled_back: "bg-amber-100 text-amber-700",
  escalated: "bg-amber-100 text-amber-700",
};

function formatDate(iso: string) {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function detailOf(t: Task): string {
  const r = t.result;
  if (!r) return "-";
  if (typeof r === "string") return r;
  if (r.command) return `CMD: ${r.command} (${r.mode || "sim"})`;
  if (r.detail) return String(r.detail);
  if (r.reason) return String(r.reason);
  return JSON.stringify(r).slice(0, 160);
}

export default function AuditPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>("all");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const url = filterType === "all"
        ? "/api/ai-tasks?limit=100"
        : `/api/ai-tasks?limit=100&task_type=${encodeURIComponent(filterType)}`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      setTasks(data.tasks ?? []);
    } catch (e) {
      console.error("Load audit error:", e);
    } finally {
      setLoading(false);
    }
  }, [filterType]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = tasks.filter((t) => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return (
      t.task_type.toLowerCase().includes(s) ||
      t.status.toLowerCase().includes(s) ||
      t.summary.toLowerCase().includes(s) ||
      detailOf(t).toLowerCase().includes(s)
    );
  });

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Audit & Logs</h1>
          <p className="text-xs text-neutral-500">
            Riwayat aksi AI Agent dan aktivitas operator (live dari Neon)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari task, status, detail..."
            className="rounded-lg border px-3 py-1.5 text-xs w-56"
          />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-lg border px-2 py-1.5 text-xs"
          >
            <option value="all">Semua tipe</option>
            <option value="config_applied">Config Applied</option>
            <option value="config_rejected">Config Rejected</option>
            <option value="human_terminal">Human Terminal</option>
            <option value="device_added">Device Added</option>
          </select>
          <button
            onClick={load}
            className="rounded-full border px-3 py-1.5 text-xs hover:bg-neutral-50"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-neutral-50 text-[10px] uppercase text-neutral-500">
            <tr>
              <th className="px-3 py-2">Waktu</th>
              <th className="px-3 py-2">Tipe</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Ringkasan</th>
              <th className="px-3 py-2">Detail</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-neutral-400">
                  Memuat...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-neutral-400">
                  Belum ada log.
                </td>
              </tr>
            ) : (
              filtered.map((t) => (
                <tr key={t.id} className="border-b last:border-0 hover:bg-neutral-50">
                  <td className="px-3 py-2 whitespace-nowrap text-neutral-500">
                    {formatDate(t.started_at)}
                  </td>
                  <td className="px-3 py-2">
                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-700">
                      {TYPE_LABEL[t.task_type] || t.task_type}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        STATUS_COLOR[t.status] || "bg-neutral-100 text-neutral-700"
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-neutral-700">{t.summary || "-"}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-neutral-600 max-w-[340px] truncate">
                    {detailOf(t)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}