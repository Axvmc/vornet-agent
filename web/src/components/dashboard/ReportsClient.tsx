"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search, RefreshCw, Download, Server, Ticket, Activity,
  AlertTriangle, CheckCircle2, Clock, TrendingUp, Filter
} from "lucide-react";

type DeviceRow = {
  id: string; name: string; ip: string; vendor: string; site: string;
  status: string; device_type: string; interface_count: number;
  total_rx_errors: number; avg_utilization: number; worst_rx_errors: number;
};
type TicketRow = {
  id: string; reference_id: string | null; title: string; status: string;
  urgency: string | null; auto_resolved: boolean | null;
  created_at: string; device_name: string | null;
};
type LogRow = {
  id: string; task_type: string; status: string;
  summary: string | null; started_at: string | null;
};
type TicketSummary = {
  total?: number; resolved?: number; auto_resolved?: number;
  needs_review?: number; open?: number; critical?: number; high?: number;
};
type LogSummary = {
  total?: number; success?: number; failed?: number;
  config_applied?: number; config_rejected?: number;
  ticket_triage?: number; ticket_auto_reply?: number;
};
type ReportData = {
  period: string;
  devices: DeviceRow[];
  ticket_summary: TicketSummary;
  log_summary: LogSummary;
  tickets: TicketRow[];
  logs: LogRow[];
  generated_at: string;
};

type FilterKey = "device" | "ticket" | "logs";
type PeriodKey = "7d" | "30d" | "90d";

const STATUS_BADGE: Record<string, string> = {
  up: "bg-emerald-100 text-emerald-700",
  warning: "bg-amber-100 text-amber-700",
  down: "bg-rose-100 text-rose-700",
  pending: "bg-slate-100 text-slate-600",
  open: "bg-blue-100 text-blue-700",
  needs_review: "bg-amber-100 text-amber-700",
  in_progress: "bg-violet-100 text-violet-700",
  waiting_reply: "bg-cyan-100 text-cyan-700",
  resolved: "bg-emerald-100 text-emerald-700",
  closed: "bg-slate-100 text-slate-600",
  success: "bg-emerald-100 text-emerald-700",
  completed: "bg-emerald-100 text-emerald-700",
  applied: "bg-emerald-100 text-emerald-700",
  failed: "bg-rose-100 text-rose-700",
  rejected: "bg-rose-100 text-rose-700",
  error: "bg-rose-100 text-rose-700",
  rolled_back: "bg-amber-100 text-amber-700",
};

function fmtDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export function ReportsClient() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKey>("device");
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/reports?period=${period}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setData(json);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal memuat laporan");
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 15000);
    return () => clearInterval(t);
  }, [load]);

  const devices = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.devices;
    return data.devices.filter((d) =>
      `${d.name} ${d.ip} ${d.site} ${d.vendor} ${d.status}`.toLowerCase().includes(q)
    );
  }, [data, search]);

  const tickets = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.tickets;
    return data.tickets.filter((t) =>
      `${t.title} ${t.reference_id ?? ""} ${t.device_name ?? ""} ${t.status}`.toLowerCase().includes(q)
    );
  }, [data, search]);

  const logs = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.logs;
    return data.logs.filter((l) =>
      `${l.task_type} ${l.status} ${l.summary ?? ""}`.toLowerCase().includes(q)
    );
  }, [data, search]);

  function downloadCsv() {
    if (!data) return;
    let rows: string[][] = [];
    if (filter === "device") {
      rows = [
        ["Name", "IP", "Vendor", "Site", "Type", "Status", "Interfaces", "Total RX Err", "Avg Util %", "Worst RX"],
        ...devices.map((d) => [
          d.name, d.ip, d.vendor, d.site, d.device_type, d.status,
          String(d.interface_count), String(d.total_rx_errors),
          String(d.avg_utilization), String(d.worst_rx_errors),
        ]),
      ];
    } else if (filter === "ticket") {
      rows = [
        ["Reference", "Title", "Device", "Status", "Urgency", "Auto Resolved", "Created"],
        ...tickets.map((t) => [
          t.reference_id ?? t.id.slice(0, 8), t.title, t.device_name ?? "-",
          t.status, t.urgency ?? "-", t.auto_resolved ? "yes" : "no", t.created_at,
        ]),
      ];
    } else {
      rows = [
        ["Time", "Type", "Status", "Summary"],
        ...logs.map((l) => [l.started_at ?? "-", l.task_type, l.status, l.summary ?? "-"]),
      ];
    }
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vornet-report-${filter}-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const ts = data?.ticket_summary ?? {};
  const ls = data?.log_summary ?? {};
  const devicesUp = data?.devices.filter((d) => d.status === "up").length ?? 0;
  const devicesTotal = data?.devices.length ?? 0;
  const autoPct = ts.total && ts.auto_resolved ? Math.round((ts.auto_resolved / ts.total) * 100) : 0;
  const successRate = ls.total ? Math.round(((ls.success ?? 0) / ls.total) * 100) : 0;

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-6">
        {/* HEADER */}
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Reports & Analytics</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Data realtime dari Neon — device, ticket, AI activity
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as PeriodKey)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="7d">7 hari terakhir</option>
              <option value="30d">30 hari terakhir</option>
              <option value="90d">90 hari terakhir</option>
            </select>
            <button
              onClick={load}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              onClick={downloadCsv}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              Download CSV
            </button>
          </div>
        </div>

        {/* KPI BAR */}
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Server className="h-3.5 w-3.5" /> Active Devices
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {devicesUp}<span className="ml-1 text-sm font-normal text-slate-400">/ {devicesTotal}</span>
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Device up / total</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5" /> Tickets Resolved
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {ts.resolved ?? 0}<span className="ml-1 text-sm font-normal text-slate-400">/ {ts.total ?? 0}</span>
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              <span className="font-semibold text-emerald-600">{autoPct}%</span> auto-resolved by AI
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Activity className="h-3.5 w-3.5" /> AI Actions
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{ls.total ?? 0}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              <span className="font-semibold text-emerald-600">{successRate}%</span> success rate
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <AlertTriangle className="h-3.5 w-3.5" /> Needs Review
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{ts.needs_review ?? 0}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              {(ts.critical ?? 0)} critical · {(ts.high ?? 0)} high
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Search + Filter Tabs */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari device, tiket, atau log..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            {(
              [
                { k: "device", label: "Device", icon: Server },
                { k: "ticket", label: "Ticket", icon: Ticket },
                { k: "logs", label: "Logs", icon: Activity },
              ] as const
            ).map((f) => {
              const Icon = f.icon;
              const active = filter === f.k;
              return (
                <button
                  key={f.k}
                  onClick={() => setFilter(f.k)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* CONTENT */}
        {loading && !data ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-400">
            Memuat laporan...
          </div>
        ) : filter === "device" ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Server className="h-4 w-4 text-slate-500" />
                Device Summary
              </h2>
              <span className="text-xs text-slate-500">{devices.length} device</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2">Name</th>
                    <th className="px-4 py-2">IP</th>
                    <th className="px-4 py-2">Vendor</th>
                    <th className="px-4 py-2">Site</th>
                    <th className="px-4 py-2">Type</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2 text-right">Interfaces</th>
                    <th className="px-4 py-2 text-right">RX Errors</th>
                    <th className="px-4 py-2 text-right">Avg Util</th>
                  </tr>
                </thead>
                <tbody>
                  {devices.length === 0 ? (
                    <tr><td colSpan={9} className="p-8 text-center text-slate-400">Belum ada device</td></tr>
                  ) : devices.map((d) => (
                    <tr key={d.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-medium text-slate-900">{d.name}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">{d.ip}</td>
                      <td className="px-4 py-3 text-slate-600">{d.vendor}</td>
                      <td className="px-4 py-3 text-slate-600">{d.site}</td>
                      <td className="px-4 py-3 text-slate-600">{d.device_type}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[d.status] ?? "bg-slate-100 text-slate-600"}`}>
                          {d.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{d.interface_count}</td>
                      <td className={`px-4 py-3 text-right font-mono ${d.total_rx_errors > 0 ? "text-rose-600 font-semibold" : "text-slate-600"}`}>
                        {d.total_rx_errors}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{d.avg_utilization}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : filter === "ticket" ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Ticket className="h-4 w-4 text-slate-500" />
                Ticket Summary
              </h2>
              <span className="text-xs text-slate-500">{tickets.length} tiket</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2">Ref</th>
                    <th className="px-4 py-2">Title</th>
                    <th className="px-4 py-2">Device</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">Urgency</th>
                    <th className="px-4 py-2">AI</th>
                    <th className="px-4 py-2">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.length === 0 ? (
                    <tr><td colSpan={7} className="p-8 text-center text-slate-400">Belum ada tiket pada periode ini</td></tr>
                  ) : tickets.map((t) => (
                    <tr key={t.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                        {t.reference_id ?? t.id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 max-w-[240px] truncate">{t.title}</td>
                      <td className="px-4 py-3 text-slate-600">{t.device_name ?? "-"}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[t.status] ?? "bg-slate-100 text-slate-600"}`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 uppercase text-[10px] font-semibold">{t.urgency ?? "-"}</td>
                      <td className="px-4 py-3">
                        {t.auto_resolved ? (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Auto-Solved
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Manual</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-[11px]">{fmtDate(t.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Activity className="h-4 w-4 text-slate-500" />
                AI Activity Log
              </h2>
              <span className="text-xs text-slate-500">{logs.length} entri</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2">Time</th>
                    <th className="px-4 py-2">Type</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr><td colSpan={4} className="p-8 text-center text-slate-400">Belum ada log pada periode ini</td></tr>
                  ) : logs.map((l) => (
                    <tr key={l.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500 text-[11px]">{fmtDate(l.started_at)}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-700">{l.task_type}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[l.status] ?? "bg-slate-100 text-slate-600"}`}>
                          {l.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-[420px] truncate">{l.summary ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="mt-3 text-center text-[11px] text-slate-400">
          Data realtime dari Neon · auto-refresh tiap 15 detik · terakhir diperbarui {data ? fmtDate(data.generated_at) : "-"}
        </p>
      </div>
    </div>
  );
}