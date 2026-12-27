"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search, X, Maximize2, Minimize2, RefreshCw,
  AlertTriangle, Info, XCircle, ChevronDown, ChevronRight,
  Terminal, Play, Pause, Copy, Check, ListFilter, CheckCircle2, ShieldCheck
} from "lucide-react";

type TaskRow = {
  id: string;
  task_type: string;
  status: string;
  summary: string | null;
  result: unknown;
  device_id: string | null;
  ticket_id: string | null;
  alert_id: string | null;
  started_at: string | null;
  completed_at: string | null;
};

type LogLevel = "error" | "warn" | "info";

type ResolutionInfo = {
  taskId: string;
  ts: string;
  label: string;
  taskType: string;
};

type LogEntry = {
  id: string;
  ts: string;
  level: LogLevel;
  label: string;
  message: string;
  raw: TaskRow;
  autoResolved?: ResolutionInfo;
  resolvedLevel?: "resolved";
};

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

function statusToLevel(status: string, taskType = ""): LogLevel {
  const s = (status || "").toLowerCase();
  const t = (taskType || "").toLowerCase();
  if (
    ["failed", "error", "rejected", "rolled_back"].includes(s) ||
    t.includes("rejected") ||
    t.includes("failed") ||
    t.includes("rollback")
  ) {
    return "error";
  }
  if (["awaiting_approval", "escalated", "started"].includes(s)) return "warn";
  return "info";
}

function statusIcon(level: LogLevel) {
  if (level === "error") return <XCircle className="h-3.5 w-3.5" />;
  if (level === "warn") return <AlertTriangle className="h-3.5 w-3.5" />;
  return <Info className="h-3.5 w-3.5" />;
}

function fmtTime(iso: string | null): string {
  if (!iso) return "--:--:--";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function fmtShort(iso: string | null): string {
  if (!iso) return "--:--:--";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function prettyResult(r: unknown): string {
  if (r == null) return "";
  if (typeof r === "string") {
    try { return JSON.stringify(JSON.parse(r), null, 2); } catch { return r; }
  }
  try { return JSON.stringify(r, null, 2); } catch { return String(r); }
}

function resultToObject(r: unknown): Record<string, unknown> | null {
  if (r == null) return null;
  if (typeof r === "string") {
    try {
      const p = JSON.parse(r);
      return typeof p === "object" && p ? (p as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  if (typeof r === "object") return r as Record<string, unknown>;
  return null;
}

function extractDeviceKeys(row: TaskRow): Set<string> {
  const keys = new Set<string>();
  const add = (v: unknown) => {
    if (typeof v === "string" && v.trim()) keys.add(v.trim().toLowerCase());
  };

  add(row.device_id);

  const obj = resultToObject(row.result);
  if (obj) {
    add(obj.device_id);
    add(obj.deviceId);
    add(obj.target);
    add(obj.device);
    add(obj.device_name);
    add(obj.deviceName);
  }

  const texts = [row.summary ?? "", prettyResult(row.result)];
  for (const txt of texts) {
    const matches = txt.match(UUID_RE);
    if (matches) {
      for (const m of matches) keys.add(m.toLowerCase());
    }
  }
  return keys;
}

function isResolutionTask(row: TaskRow): boolean {
  const s = (row.status || "").toLowerCase();
  const t = (row.task_type || "").toLowerCase();

  // Task error bukan penyelesai
  if (["failed", "error", "rejected", "rolled_back"].includes(s)) return false;
  if (t.includes("rejected") || t.includes("failed")) return false;

  // human_terminal jangan dianggap auto-resolve config error
  if (t === "human_terminal" || t.includes("terminal")) return false;

  const successStatus = ["applied", "success", "completed", "resolved", "closed", "verified"];
  if (!successStatus.includes(s)) return false;

  const resolutionTypes = [
    "config_applied",
    "config_change",
    "propose_and_apply_config_change",
    "apply_config",
    "alert_resolved",
    "resolve_alert",
    "ticket_resolved",
    "ticket_closed",
    "reply_ticket",
  ];
  return resolutionTypes.some((x) => t === x || t.includes(x));
}

function timeMs(row: TaskRow): number {
  const iso = row.completed_at || row.started_at;
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export function LogsClient() {
  const [rows, setRows] = useState<TaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState<"all" | LogLevel | "resolved">("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [allExpanded, setAllExpanded] = useState(false);
  const [live, setLive] = useState(true);
  const [copied, setCopied] = useState(false);
  const [hiddenErrors, setHiddenErrors] = useState(false);
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/ai-tasks?limit=200", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const arr: TaskRow[] = Array.isArray(json)
        ? json
        : (json.tasks ?? json.rows ?? json.data ?? []);
      setRows(arr);
      setError(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load logs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => load(true), 5000);
    return () => clearInterval(t);
  }, [live, load]);

  useEffect(() => {
    if (!typeMenuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setTypeMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [typeMenuOpen]);

  // ===== Build entries + auto-resolve korelasi =====
  const entries: LogEntry[] = useMemo(() => {
    const base: LogEntry[] = rows.map((r) => {
      const level = statusToLevel(r.status, r.task_type);
      const label = `${r.task_type?.replace(/_/g, " ").toUpperCase() ?? "TASK"} / ${(r.status ?? "").toUpperCase()}`;
      const msg = r.summary || "(no summary)";
      return { id: r.id, ts: fmtTime(r.started_at), level, label, message: msg, raw: r };
    });

    const resolvers = rows.filter(isResolutionTask);
    const resolverMeta = resolvers.map((r) => ({
      row: r,
      time: timeMs(r),
      keys: extractDeviceKeys(r),
      label: `${r.task_type?.replace(/_/g, " ").toUpperCase() ?? "TASK"} / ${(r.status ?? "").toUpperCase()}`,
    }));

    return base.map((entry) => {
      if (entry.level !== "error") return entry;

      const errTime = timeMs(entry.raw);
      const errKeys = extractDeviceKeys(entry.raw);

      // Cari resolver setelah error, di device yang sama (atau alert/ticket sama)
      let candidate = resolverMeta.find((res) => {
        if (res.row.id === entry.raw.id) return false;
        if (res.time < errTime) return false;
        if (entry.raw.alert_id && res.row.alert_id && entry.raw.alert_id === res.row.alert_id) return true;
        if (entry.raw.ticket_id && res.row.ticket_id && entry.raw.ticket_id === res.row.ticket_id) return true;
        for (const k of errKeys) {
          if (res.keys.has(k)) return true;
        }
        return false;
      });

      if (!candidate) {
        // fallback: kalau error tidak punya device key, cek apakah ada config_applied setelahnya secara global? Jangan—biar aman tidak false positive
        return entry;
      }

      // Ambil resolver paling baru kalau ada beberapa
      candidate = resolverMeta
        .filter((res) => {
          if (res.row.id === entry.raw.id) return false;
          if (res.time < errTime) return false;
          if (entry.raw.alert_id && res.row.alert_id && entry.raw.alert_id === res.row.alert_id) return true;
          if (entry.raw.ticket_id && res.row.ticket_id && entry.raw.ticket_id === res.row.ticket_id) return true;
          for (const k of errKeys) {
            if (res.keys.has(k)) return true;
          }
          return false;
        })
        .sort((a, b) => b.time - a.time)[0] ?? candidate;

      return {
        ...entry,
        autoResolved: {
          taskId: candidate.row.id,
          ts: fmtTime(candidate.row.started_at || candidate.row.completed_at),
          label: candidate.label,
          taskType: candidate.row.task_type,
        },
        resolvedLevel: "resolved" as const,
      };
    });
  }, [rows]);

  const taskTypes = useMemo(() => {
    const s = new Set<string>();
    for (const r of rows) if (r.task_type) s.add(r.task_type);
    return ["all", ...Array.from(s).sort()];
  }, [rows]);

  const counts = useMemo(() => {
    let error = 0;
    let warn = 0;
    let info = 0;
    let resolved = 0;
    for (const e of entries) {
      if (e.autoResolved) {
        resolved++;
        continue;
      }
      if (e.level === "error") error++;
      else if (e.level === "warn") warn++;
      else info++;
    }
    return { error, warn, info, resolved };
  }, [entries]);

  const activeErrors = useMemo(
    () => entries.filter((e) => e.level === "error" && !e.autoResolved),
    [entries]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (levelFilter === "resolved") {
        if (!e.autoResolved) return false;
      } else if (levelFilter !== "all") {
        if (e.autoResolved) return false;
        if (e.level !== levelFilter) return false;
      }
      if (typeFilter !== "all" && e.raw.task_type !== typeFilter) return false;
      if (q) {
        const hay = `${e.label} ${e.message} ${prettyResult(e.raw.result)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, search, levelFilter, typeFilter]);

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (allExpanded) {
      setExpanded(new Set());
      setAllExpanded(false);
    } else {
      setExpanded(new Set(filtered.map((e) => e.id)));
      setAllExpanded(true);
    }
  };

  const copyLogs = () => {
    const text = filtered
      .map((e) =>
        `[${fmtShort(e.raw.started_at)}] [${e.label}]${e.autoResolved ? " [AUTO-RESOLVED]" : ""} ${e.message}`
      )
      .join("\n");
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-6">
        {/* ===== Sticky Top ===== */}
        <div className="sticky top-0 z-30 -mx-4 mb-4 bg-slate-50/95 px-4 pb-3 pt-1 backdrop-blur md:-mx-6 md:px-6">
          {/* Header */}
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Logs</h1>
              <p className="mt-0.5 text-sm text-slate-500">
                Riwayat aksi AI Agent & operator — live dari database
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => load()}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                onClick={() => setLive((v) => !v)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  live
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-white text-slate-500 border border-slate-200"
                }`}
              >
                {live ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {live ? "Live Log" : "Paused"}
              </button>
            </div>
          </div>

          {/* Error Banner (hanya error AKTIF belum resolved) */}
          {counts.error > 0 && !hiddenErrors && (
            <div className="mb-3 overflow-hidden rounded-xl border border-red-200 bg-red-50">
              <div className="flex items-center justify-between border-b border-red-200/70 px-4 py-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
                  <AlertTriangle className="h-4 w-4" />
                  {counts.error} problem{counts.error > 1 ? "s" : ""} detected
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setLevelFilter("error")}
                    className="rounded-md bg-red-100 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-200"
                  >
                    Lihat Error
                  </button>
                  <button
                    onClick={() => setHiddenErrors(true)}
                    className="rounded-md p-1 text-red-500 hover:bg-red-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="divide-y divide-red-200/60">
                {activeErrors.slice(0, 3).map((e) => (
                  <div key={e.id} className="flex items-start gap-3 px-4 py-2 text-sm">
                    <span className="mt-0.5 text-red-500">{statusIcon("error")}</span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-red-800">{e.message}</p>
                      <p className="mt-0.5 text-xs text-red-500/80">{e.label} · {e.ts}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Banner hijau: kalau error sebelumnya udah auto-resolved */}
          {counts.error === 0 && counts.resolved > 0 && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <ShieldCheck className="h-4 w-4" />
                {counts.resolved} masalah sebelumnya sudah teratasi otomatis oleh AI
              </div>
              <button
                onClick={() => setLevelFilter("resolved")}
                className="rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-200"
              >
                Lihat Log Resolved
              </button>
            </div>
          )}

          {/* Search + Copy + Expand */}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search logs..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              onClick={copyLogs}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              onClick={toggleAll}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {allExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {allExpanded ? "Collapse" : "Expand"}
            </button>
          </div>

          {/* Filter Pills + Custom Dropdown */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Filter:</span>
            {(
              [
                { k: "all", label: "All", count: entries.length },
                { k: "error", label: "Error", count: counts.error },
                { k: "warn", label: "Warn", count: counts.warn },
                { k: "info", label: "Info", count: counts.info },
                ...(counts.resolved > 0
                  ? [{ k: "resolved" as const, label: "Resolved", count: counts.resolved }]
                  : []),
              ] as const
            ).map((p) => (
              <button
                key={p.k}
                onClick={() => setLevelFilter(p.k)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  levelFilter === p.k
                    ? p.k === "error"
                      ? "border-red-300 bg-red-50 text-red-700"
                      : p.k === "warn"
                      ? "border-amber-300 bg-amber-50 text-amber-700"
                      : p.k === "info"
                      ? "border-blue-300 bg-blue-50 text-blue-700"
                      : p.k === "resolved"
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                      : "border-slate-300 bg-slate-100 text-slate-700"
                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                }`}
              >
                {p.label}
                <span className="ml-1.5 opacity-60">{p.count}</span>
              </button>
            ))}

            <div className="relative ml-auto" ref={menuRef}>
              <button
                onClick={() => setTypeMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ListFilter className="h-3.5 w-3.5 text-slate-400" />
                {typeFilter === "all" ? "Semua tipe" : typeFilter}
                <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition ${typeMenuOpen ? "rotate-180" : ""}`} />
              </button>
              {typeMenuOpen && (
                <div className="absolute right-0 top-full z-50 mt-1.5 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                  <div className="max-h-64 overflow-y-auto py-1">
                    {taskTypes.map((t) => (
                      <button
                        key={t}
                        onClick={() => {
                          setTypeFilter(t);
                          setTypeMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs font-medium transition ${
                          typeFilter === t
                            ? "bg-blue-50 text-blue-700"
                            : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span>{t === "all" ? "Semua tipe" : t}</span>
                        {typeFilter === t && <Check className="h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ===== Log Viewer ===== */}
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Terminal className="h-3.5 w-3.5" />
              <span>vornet-agent · {filtered.length} entri</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-red-500" /> error
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" /> warn
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-blue-500" /> info
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> resolved
              </span>
            </div>
          </div>

          {loading && entries.length === 0 ? (
            <div className="flex items-center justify-center py-16 text-sm text-slate-500">
              Memuat log...
            </div>
          ) : error ? (
            <div className="flex items-center gap-2 px-4 py-8 text-sm text-red-400">
              <AlertTriangle className="h-4 w-4" />
              Gagal memuat log: {error}
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-16 text-center">
              <p className="text-sm text-slate-400">Tidak ada log yang cocok.</p>
              <p className="mt-1 text-xs text-slate-500">
                Coba ubah filter atau kata kunci pencarian.
              </p>
            </div>
          ) : (
            <div className="max-h-[600px] overflow-y-auto font-mono text-[13px] leading-relaxed">
              {filtered.map((e) => {
                const isOpen = expanded.has(e.id);
                const levelColor = e.autoResolved
                  ? "text-emerald-400"
                  : e.level === "error"
                  ? "text-red-400"
                  : e.level === "warn"
                  ? "text-amber-400"
                  : "text-blue-400";
                return (
                  <div
                    key={e.id}
                    className="group border-b border-white/[0.04] last:border-0 hover:bg-white/[0.03]"
                  >
                    <button
                      onClick={() => toggleExpand(e.id)}
                      className="flex w-full items-start gap-2 px-4 py-2 text-left"
                    >
                      <span className="mt-0.5 text-slate-600">
                        {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                      </span>
                      <span className="shrink-0 text-slate-500">[{fmtShort(e.raw.started_at)}]</span>
                      <span className={`shrink-0 font-semibold ${levelColor}`}>[{e.label}]</span>
                      {e.autoResolved && (
                        <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                          AUTO-RESOLVED ✓
                        </span>
                      )}
                      <span className={`min-w-0 flex-1 truncate ${e.autoResolved ? "text-slate-400 line-through decoration-emerald-500/50" : "text-slate-300"}`}>
                        {e.message}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="border-t border-white/[0.04] bg-black/40 px-4 py-3 pl-10">
                        {e.autoResolved && (
                          <div className="mb-3 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                            <div>
                              <p className="font-semibold">
                                Otomatis teratasi oleh task berikutnya di device yang sama
                              </p>
                              <p className="mt-0.5 text-emerald-400/80">
                                {e.autoResolved.label} · {e.autoResolved.ts} · ID: {e.autoResolved.taskId}
                              </p>
                            </div>
                          </div>
                        )}
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div>
                            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                              Metadata
                            </p>
                            <dl className="space-y-1 text-xs">
                              <div className="flex gap-2">
                                <dt className="w-20 text-slate-500">ID</dt>
                                <dd className="font-mono text-slate-300 break-all">{e.raw.id}</dd>
                              </div>
                              <div className="flex gap-2">
                                <dt className="w-20 text-slate-500">Tipe</dt>
                                <dd className="text-slate-300">{e.raw.task_type}</dd>
                              </div>
                              <div className="flex gap-2">
                                <dt className="w-20 text-slate-500">Status</dt>
                                <dd className="text-slate-300">{e.raw.status}</dd>
                              </div>
                              {e.raw.device_id && (
                                <div className="flex gap-2">
                                  <dt className="w-20 text-slate-500">Device</dt>
                                  <dd className="font-mono text-slate-300 break-all">{e.raw.device_id}</dd>
                                </div>
                              )}
                              <div className="flex gap-2">
                                <dt className="w-20 text-slate-500">Mulai</dt>
                                <dd className="text-slate-300">{fmtTime(e.raw.started_at)}</dd>
                              </div>
                              {e.raw.completed_at && (
                                <div className="flex gap-2">
                                  <dt className="w-20 text-slate-500">Selesai</dt>
                                  <dd className="text-slate-300">{fmtTime(e.raw.completed_at)}</dd>
                                </div>
                              )}
                            </dl>
                          </div>
                          {e.raw.result != null && (
                            <div>
                              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Result
                              </p>
                              <pre className="max-h-56 overflow-auto rounded-md bg-black/60 p-2 text-[11px] text-slate-300">
                                {prettyResult(e.raw.result)}
                              </pre>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <p className="mt-3 text-center text-[11px] text-slate-500">
          Menampilkan {filtered.length} dari {entries.length} entri · Auto-refresh tiap 5 detik saat Live Log aktif
        </p>
      </div>
    </div>
  );
}