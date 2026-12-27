"use client";

import { useEffect, useState } from "react";
import { X, Plus, Loader2, FileText, Sparkles, Bot, UserCheck } from "lucide-react";

type Device = { id: string; name: string; vendor: string; site: string | null };

type AiResult = {
  ok?: boolean;
  urgency?: string;
  autoResolved?: boolean;
  escalated?: boolean;
  error?: string;
};

export function TicketCreateModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reporter, setReporter] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [aiStage, setAiStage] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiResult | null>(null);

  useEffect(() => {
    fetch("/api/devices", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setDevices(d.devices ?? []))
      .catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setAiResult(null);
    setLoading(true);
    setAiStage("Mengirim laporan & AI sedang menganalisis...");

    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          reporter_name: reporter || null,
          device_id: deviceId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Gagal membuat ticket");
        setLoading(false);
        setAiStage(null);
        return;
      }
      setAiResult(data.ai_processing ?? {});
      setAiStage(null);
      // Beri delay singkat agar user lihat hasil AI trace di modal
      setTimeout(() => onCreated(), 1400);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Network error");
      setLoading(false);
      setAiStage(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Submit a Ticket</h2>
              <p className="text-xs text-slate-500">AI akan langsung menganalisis laporan kamu</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            disabled={loading}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Judul <span className="text-red-500">*</span>
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Misal: Internet lambat di cabang Bandung"
              required
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400"
              disabled={loading}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Deskripsi <span className="text-red-500">*</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan gejala, kapan terjadi, dampaknya..."
              required
              rows={4}
              className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400"
              disabled={loading}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Pelapor</label>
              <input
                value={reporter}
                onChange={(e) => setReporter(e.target.value)}
                placeholder="Nama pelapor"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400"
                disabled={loading}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Perangkat terkait
              </label>
              <select
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400"
                disabled={loading}
              >
                <option value="">— Tidak terkait device —</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.vendor})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* AI Processing State */}
          {loading && aiStage && (
            <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs text-blue-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              <Sparkles className="h-3.5 w-3.5" />
              <span>{aiStage}</span>
            </div>
          )}

          {/* AI Result Trace */}
          {aiResult && (
            <div
              className={`rounded-lg border px-3 py-2.5 text-xs ${
                aiResult.autoResolved
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : aiResult.escalated
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {aiResult.autoResolved ? (
                  <>
                    <Bot className="h-3.5 w-3.5" />
                    AI Auto-Solved ({aiResult.urgency?.toUpperCase()})
                  </>
                ) : aiResult.escalated ? (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    Dieskalasi ke Human ({aiResult.urgency?.toUpperCase()})
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Ticket dibuat
                  </>
                )}
              </div>
              <p className="mt-1 leading-relaxed">
                {aiResult.autoResolved
                  ? "AI sudah menganalisis, membalas otomatis, dan menandai ticket selesai. Jejak AI tersimpan di Logs & detail ticket."
                  : aiResult.escalated
                  ? "Prioritas tinggi — AI hanya memberi analisa awal. Ticket masuk antrean human review."
                  : "Menunggu proses selanjutnya."}
              </p>
            </div>
          )}

          {err && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {err}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !title.trim() || !description.trim()}
            className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            {loading ? "AI Menganalisis..." : "Submit Ticket"}
          </button>
        </div>
      </form>
    </div>
  );
}