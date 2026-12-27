"use client";

import React, { useMemo } from "react";
import { ShieldCheck, Monitor, X, Check, AlertTriangle } from "lucide-react";

export type PendingApproval = {
  type?: string;
  device_id?: string;
  reason?: string;
  diff?: string;
  question?: string;
};

type Props = {
  approval: PendingApproval;
  loading?: boolean;
  onApprove: () => void;
  onReject: () => void;
};

function extractInterface(diff: string, reason: string) {
  const m =
    diff.match(/interface\s+([a-zA-Z0-9/_.-]+)/i) ||
    reason.match(/interface\s+([a-zA-Z0-9/_.-]+)/i) ||
    (diff + " " + reason).match(/\b(ether\d+|Gi\d+\/\d+|Fa\d+\/\d+)\b/i);
  return m && m[1] ? m[1] : "-";
}

function formatTime(d: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export function ApprovalCard({
  approval,
  loading = false,
  onApprove,
  onReject,
}: Props) {
  const diffLines = useMemo(() => {
    const raw = (approval.diff || "").trim();
    if (!raw) return ["(tidak ada diff)"];
    return raw.split("\n");
  }, [approval.diff]);

  const interfaceName = useMemo(
    () => extractInterface(approval.diff || "", approval.reason || ""),
    [approval.diff, approval.reason]
  );

  const submittedAt = useMemo(() => formatTime(new Date()), []);
  const deviceLabel = approval.device_id || "-";
  const reasonText =
    approval.reason ||
    approval.question ||
    "Perubahan konfigurasi memerlukan persetujuan operator.";

  return (
    <div className="fixed bottom-6 right-6 z-[100] w-[420px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-blue-200 bg-white shadow-2xl ring-1 ring-black/5 animate-in fade-in slide-in-from-bottom-4 duration-300">
      {/* HEADER */}
      <div className="flex items-start gap-3 border-b border-blue-100 bg-blue-50/70 px-4 py-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-blue-600" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
              Configuration Approval
            </span>
          </div>
          <h3 className="text-base font-extrabold leading-tight text-neutral-900">
            Approval Required
          </h3>
          <p className="text-[11px] text-neutral-500">
            {submittedAt} WIB
          </p>
        </div>
      </div>

      {/* BODY */}
      <div className="max-h-[65vh] space-y-3 overflow-y-auto p-4 text-xs">
        {/* Device + Alasan */}
        <div className="rounded-xl bg-neutral-100 p-3">
          <div className="flex items-center gap-2 text-neutral-700">
            <Monitor className="h-4 w-4 shrink-0 text-neutral-500" />
            <span className="font-semibold">Device:</span>
            <span className="truncate font-mono text-[11px]">{deviceLabel}</span>
          </div>
          <div className="mt-2">
            <p className="text-[11px] font-semibold text-neutral-700">Alasan:</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-600">
              {reasonText}
            </p>
          </div>
        </div>

        {/* Diff ringkas */}
        <div>
          <p className="mb-1.5 text-[11px] font-bold text-neutral-700">
            Perubahan Konfigurasi (Diff)
          </p>
          <div className="max-h-36 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-950 p-2.5 font-mono text-[11px] leading-5 text-neutral-100">
            {diffLines.map((line, idx) => {
              let cls = "text-neutral-300";
              if (line.startsWith("+") && !line.startsWith("+++")) {
                cls = "text-emerald-400 bg-emerald-950/40 rounded px-1";
              } else if (line.startsWith("-") && !line.startsWith("---")) {
                cls = "text-rose-400 bg-rose-950/40 rounded px-1";
              } else if (line.startsWith("@@")) {
                cls = "text-blue-400 font-semibold";
              } else if (line.startsWith("---") || line.startsWith("+++")) {
                cls = "text-neutral-500";
              }
              return (
                <div key={idx} className={`whitespace-pre-wrap break-all ${cls}`}>
                  {line}
                </div>
              );
            })}
          </div>
        </div>

        {/* Meta risiko + interface */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-neutral-100 p-2.5">
          <div>
            <p className="text-[10px] font-semibold uppercase text-neutral-500">
              Interface
            </p>
            <p className="font-mono text-[11px] font-semibold text-neutral-800">
              {interfaceName}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase text-neutral-500">
              Risiko
            </p>
            <span className="inline-flex items-center gap-1 rounded bg-yellow-200 px-2 py-0.5 text-[10px] font-bold text-yellow-900">
              <AlertTriangle className="h-3 w-3" />
              Rendah
            </span>
          </div>
        </div>
      </div>

      {/* FOOTER ACTIONS */}
      <div className="flex items-center justify-end gap-2 border-t border-neutral-100 bg-white px-4 py-3">
        <button
          type="button"
          onClick={onReject}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-full bg-red-500 px-4 py-1.5 text-xs font-bold text-white shadow hover:bg-red-600 disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" />
          Reject
        </button>
        <button
          type="button"
          onClick={onApprove}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-5 py-1.5 text-xs font-bold text-white shadow hover:bg-blue-700 disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          Approve
        </button>
      </div>
    </div>
  );
}