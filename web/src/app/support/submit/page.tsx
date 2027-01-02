"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Send, CheckCircle2 } from "lucide-react";

export default function SupportSubmitPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reporter, setReporter] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; urgency?: string } | null>(null);

  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("vornet_reporter");
    if (saved && !reporter) setReporter(saved);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          reporter_name: reporter || null,
          device_id: null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to create ticket");
        return;
      }
      try {
        if (reporter) localStorage.setItem("vornet_reporter", reporter);
      } catch {}
      setDone({
        id: data.ticket?.id ?? data.id ?? "",
        urgency: data.ai_processing?.urgency,
      });
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <h1 className="mt-3 text-xl font-bold text-slate-900">Ticket Submitted!</h1>
          <p className="mt-1 text-sm text-slate-600">
            Our team will follow up. AI has already classified your report.
          </p>
          {done.urgency && (
            <p className="mt-2 text-xs text-slate-500">
              Priority: <span className="font-semibold uppercase">{done.urgency}</span>
            </p>
          )}
          <div className="mt-5 flex justify-center gap-2">
            <button
              onClick={() => router.push("/support/tickets")}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
            >
              View My Tickets
            </button>
            <button
              onClick={() => {
                setDone(null);
                setTitle("");
                setDescription("");
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Submit Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:py-8">
      <h1 className="text-2xl font-bold text-slate-900">Submit Support Ticket</h1>
      <p className="mt-1 text-sm text-slate-500">
        Describe your issue and our AI will automatically classify it and route
        it to the right support channel.
      </p>

      <form
        onSubmit={submit}
        className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="bg-red-600 px-5 py-3">
          <p className="text-sm font-bold text-white">New Support Request</p>
        </div>

        <div className="space-y-4 p-4 md:p-5">
          <div className="rounded-xl bg-red-50 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-red-700">
              Submitting as
            </p>
            <input
              value={reporter}
              onChange={(e) => setReporter(e.target.value)}
              placeholder="Your name / email"
              className="mt-1 w-full bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-red-400/60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Issue Summary *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Brief description of your issue"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-red-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Detailed Description *
            </label>
            <textarea
              required
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Please provide as much detail as possible about the issue, including when it started, what you were doing, error messages, etc."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-red-400"
            />
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>AI Classification Notice</strong> &mdash; Your ticket will be
              automatically analyzed and routed to the appropriate support channel.
            </span>
          </div>

          {err && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{err}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {loading ? "Analyzing..." : "Submit Ticket"}
          </button>
        </div>
      </form>
    </div>
  );
}