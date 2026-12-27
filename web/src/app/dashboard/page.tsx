"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ChatPanel } from "@/components/dashboard/ChatPanel";

type Summary = {
  system_status_pct: number;
  device_uptime_pct: number;
  devices: { up: number; total: number };
  alerts: { critical: number; warning: number; info: number; total_open: number };
  tickets: { open: number; needs_review: number; total: number };
  last_ai_task?: { task_type: string; status: string; summary: string; created_at: string } | null;
};
type AlertRow = {
  id: string;
  device_id: string;
  device_name?: string;
  level: string;
  title: string;
  description?: string;
  status: string;
};
type DeviceRow = {
  id: string;
  name: string;
  status: string;
  site?: string;
  device_type?: string;
};

const severityLabel = (level: string) =>
  level === "critical" ? "Critical" : level === "warning" ? "Major" : "Info";
const dot = (level: string) =>
  level === "critical" ? "bg-red-500" : level === "warning" ? "bg-yellow-500" : "bg-green-500";

export default function OverviewPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const seenIds = useRef<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const [s, a, d] = await Promise.all([
        fetch("/api/dashboard/summary", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/alerts?status=open", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/devices", { cache: "no-store" }).then((r) => r.json()),
      ]);

      if (s && !s.error) setSummary(s);

      const nextAlerts: AlertRow[] = a?.alerts ?? [];
      const fresh = nextAlerts.filter((x) => !seenIds.current.has(x.id));

      if (seenIds.current.size > 0 && fresh.length > 0) {
        fresh.forEach((x) =>
          toast.warning(`Alert baru: ${severityLabel(x.level)} — ${x.title}`)
        );
      }
      seenIds.current = new Set(nextAlerts.map((x) => x.id));

      setAlerts(nextAlerts);
      setDevices(d?.devices ?? []);
    } catch {
      // diamkan
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  const stats = [
    {
      label: "System Status",
      value: summary ? `${summary.system_status_pct}%` : "--",
      sub: summary && summary.alerts.critical > 0 ? "Attention needed" : "Network Healthy",
      bar: summary?.system_status_pct ?? 0,
    },
    {
      label: "Device Uptime",
      value: summary ? `${summary.device_uptime_pct}%` : "--",
      sub: summary ? `${summary.devices.up}/${summary.devices.total} devices up` : "",
      bar: summary?.device_uptime_pct ?? 0,
    },
  ];

  return (
    <div className="p-4">
      <div className="mb-3 flex justify-end">
        <button onClick={load} className="rounded-full border px-3 py-1 text-xs hover:bg-neutral-50">
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        {/* Kolom kiri */}
        <div className="flex flex-col gap-4 lg:col-span-1">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs text-neutral-500">{s.label}</p>
              <p className={`text-3xl font-bold ${s.bar >= 80 ? "text-green-600" : "text-amber-600"}`}>
                {loading ? "..." : s.value}
              </p>
              <p className="text-xs text-neutral-400">{s.sub}</p>
              <div className="mt-2 h-1.5 w-full rounded bg-neutral-100">
                <div
                  className={`h-1.5 rounded ${s.bar >= 80 ? "bg-green-500" : "bg-amber-500"}`}
                  style={{ width: `${Math.min(100, Math.max(0, s.bar))}%` }}
                />
              </div>
            </div>
          ))}

          <div className="min-h-[320px] flex-1">
            <ChatPanel />
          </div>
        </div>

        {/* Kolom kanan */}
        <div className="flex flex-col gap-4 lg:col-span-3">
          {/* Topology ringkas dari devices */}
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Topology</h2>
              <Link href="/dashboard/topology" className="text-xs text-red-600 hover:underline">
                Lihat detail →
              </Link>
            </div>
            <div className="relative mt-3 min-h-64 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-4">
              <div className="mb-4 flex justify-center">
                <div className="rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs">
                  Internet / Cloud
                </div>
              </div>
              {devices.length === 0 ? (
                <p className="text-center text-xs text-neutral-400">Belum ada device terdaftar.</p>
              ) : (
                <div className="flex flex-wrap justify-center gap-3">
                  {devices.map((dev) => (
                    <div
                      key={dev.id}
                      className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-center text-xs"
                    >
                      <div className="font-semibold">{dev.name}</div>
                      <div className="text-[10px] text-neutral-400">
                        {dev.site || "-"} · {dev.device_type || "router"} · {dev.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Active Alerts live dari Neon */}
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">ACTIVE ALERT</h2>
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
                {alerts.length}
              </span>
            </div>

            {alerts.length === 0 ? (
              <p className="mt-3 text-xs text-neutral-400">Tidak ada alert terbuka.</p>
            ) : (
              <div className="mt-3 max-h-64 overflow-y-auto pr-1">
                <ul className="divide-y divide-neutral-100">
                  {alerts.map((a) => (
                    <li key={a.id} className="flex items-center gap-2 py-2 text-sm">
                      <span className={`inline-block h-2 w-2 rounded-full ${dot(a.level)}`} />
                      <span className="text-neutral-700">
                        {a.title} — {a.device_name || a.device_id?.slice(0, 8)}
                      </span>
                      <span className="ml-auto text-xs text-neutral-400">
                        {severityLabel(a.level)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>    
    </div>      
  );
}