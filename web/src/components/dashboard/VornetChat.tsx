"use client";
import { Send } from "lucide-react";

// Wajib di Next.js App Router karena komponen ini pakai hook React (useState/useEffect).

/* =========================================================================
   [1] IMPORT LIBRARY & HOOK
   ========================================================================= */
import { ApprovalCard } from "./ApprovalCard";
import { Markdown } from "./Markdown";
import React, { useEffect, useRef, useState, useCallback } from "react";
import { Client } from "@langchain/langgraph-sdk";
// SDK resmi LangGraph: bikin thread, ambil state, stream jawaban, resume interrupt.
import { useRouter, useSearchParams } from "next/navigation";
// useRouter: ubah URL; useSearchParams: baca ?threadId= & ?q=.

/* =========================================================================
   [2] TIPE DATA
   ========================================================================= */
type Msg = { role: "user" | "ai"; content: string };
type ThreadItem = { thread_id: string; title?: string; updated_at?: string };
type PendingApproval = {
  type?: string;
  device_id?: string;
  reason?: string;
  diff?: string;
  question?: string;
};

/* =========================================================================
   [3] KONFIGURASI API (lewat proxy Next.js /api)
   ========================================================================= */
const apiUrl =
  typeof window !== "undefined"
    ? `${window.location.origin}${process.env.NEXT_PUBLIC_API_URL ?? "/api"}`
    : "http://localhost:3000/api";

const client = new Client({ apiUrl });

/* =========================================================================
   [4] HELPER: NORMALISASI TEKS PESAN AI
   ========================================================================= */
function extractText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((c: any) => (typeof c === "string" ? c : c?.text ?? c?.content ?? ""))
      .join("");
  }
  if (content == null) return "";
  return JSON.stringify(content);
}

/* =========================================================================
   [5] HELPER: AMBIL INTERRUPT HANYA DARI EVENT "updates"
   ========================================================================= */
function extractInterruptFromUpdate(data: any): PendingApproval | null {
  if (!data || typeof data !== "object") return null;
  const entries = Array.isArray(data) ? data : Object.values(data);

  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;

    const intr = (entry as any).__interrupt__;
    if (Array.isArray(intr) && intr.length > 0) {
      const val = intr[0]?.value ?? intr[0];
      if (val && typeof val === "object" && (val.type === "config_approval" || val.device_id)) {
        return val as PendingApproval;
      }
    }

    for (const v of Object.values(entry as object)) {
      if (v && typeof v === "object" && "__interrupt__" in (v as any)) {
        const arr = (v as any).__interrupt__;
        if (Array.isArray(arr) && arr.length > 0) {
          const val = arr[0]?.value ?? arr[0];
          if (val && typeof val === "object" && (val.type === "config_approval" || val.device_id)) {
            return val as PendingApproval;
          }
        }
      }
    }
  }
  return null;
}

/* =========================================================================
   [6] KOMPONEN UTAMA VORNET CHAT
   ========================================================================= */
export function VornetChat() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlThreadId = searchParams.get("threadId");
  const urlQuery = searchParams.get("q");

  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const [profile, setProfile] = useState<{ full_name?: string; avatar_url?: string } | null>(null);
  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setProfile(d?.profile ?? null))
      .catch(() => {});
  }, []);

  const bottomRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);
  const resolvingApprovalRef = useRef(false);
  const lastAutoSentQuery = useRef<string | null>(null);

  /* ------------------------- LOAD LIST THREAD ------------------------- */
  const refreshThreads = useCallback(async () => {
    try {
      const res = await client.threads.search({ limit: 20 });
      const mapped: ThreadItem[] = (res as any[])
        .map((t) => {
          const raw =
            t.metadata?.title ||
            t.values?.title ||
            t.values?.messages?.[0]?.content ||
            "";
          const title =
            typeof raw === "string" && raw.trim()
              ? raw.trim().slice(0, 40)
              : t.thread_id.slice(0, 8);
          return { thread_id: t.thread_id, title, updated_at: t.updated_at };
        })
        .sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""));
      setThreads(mapped);
    } catch (e) {
      console.error("Gagal load threads:", e);
    }
  }, []);

  useEffect(() => {
    refreshThreads();
  }, [refreshThreads]);

  /* ------------------------- AUTO SCROLL ------------------------- */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pendingApproval]);

  /* ------------------------- EKSTRAK INTERRUPT AKTIF DARI STATE ------------------------- */
  function extractPendingInterrupt(state: any): PendingApproval | null {
    const direct = state?.interrupts;
    if (Array.isArray(direct) && direct.length > 0) {
      const val = direct[0]?.value ?? direct[0];
      if (val && typeof val === "object") return val as PendingApproval;
    }

    const tasks = state?.tasks;
    if (Array.isArray(tasks)) {
      for (const task of tasks) {
        const ints = task?.interrupts;
        if (Array.isArray(ints) && ints.length > 0) {
          const val = ints[0]?.value ?? ints[0];
          if (val && typeof val === "object") return val as PendingApproval;
        }
      }
    }
    return null;
  }

  /* ------------------------- BUKA HISTORY THREAD ------------------------- */
  const openThread = useCallback(
    async (id: string) => {
      if (!id) return;
      setThreadId(id);
      setLoadingHistory(true);
      setMessages([]);
      setPendingApproval(null);
      router.replace(`/dashboard/chat?threadId=${id}`);

      try {
        const state = await client.threads.getState(id);
        const rawMessages: any[] = (state?.values as any)?.messages ?? [];

        const mapped: Msg[] = rawMessages
          .filter((m) => m?.type === "human" || m?.type === "ai")
          .map((m) => ({
            role: m.type === "human" ? ("user" as const) : ("ai" as const),
            content: extractText(m.content),
          }))
          .filter((m) => m.content.trim().length > 0);

        setMessages(mapped);
        setPendingApproval(extractPendingInterrupt(state));
      } catch (e) {
        console.error("Gagal membuka history:", e);
        setMessages([{ role: "ai", content: "Gagal memuat riwayat percakapan ini." }]);
      } finally {
        setLoadingHistory(false);
      }
    },
    [router]
  );

   useEffect(() => {
    if (!urlThreadId) return;
    // Jangan buka ulang thread yang baru saja dibuat/dipilih (cegah race saat streaming)
    if (urlThreadId === threadId || sendingRef.current) return;
    openThread(urlThreadId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlThreadId]);

  /* ------------------------- NEW CHAT ------------------------- */
  async function newChat() {
    setThreadId(null);
    setMessages([]);
    setInput("");
    setPendingApproval(null);
    router.replace("/dashboard/chat");
  }

  /* =========================================================================
     [7] BACA STREAM
     ========================================================================= */
  async function consumeStream(stream: AsyncIterable<any>) {
    let aiText = "";

    for await (const chunk of stream) {
      if (chunk.event === "messages/partial" || chunk.event === "messages") {
        const content = (chunk.data as any)?.[0]?.content;
        const textPart = extractText(content);
        if (textPart) {
          aiText = textPart;
          setMessages((m) => {
            const copy = [...m];
            const last = copy[copy.length - 1];
            if (last?.role === "ai") {
              copy[copy.length - 1] = { role: "ai", content: aiText };
            } else {
              copy.push({ role: "ai", content: aiText });
            }
            return copy;
          });
        }
      }

      if (chunk.event === "updates" && !resolvingApprovalRef.current) {
        const payload = extractInterruptFromUpdate(chunk.data);
        if (payload) setPendingApproval(payload);
      }

      if (chunk.event === "error") {
        const msg =
          typeof chunk.data === "string"
            ? chunk.data
            : chunk.data?.message ?? JSON.stringify(chunk.data);
        console.error("Stream error:", chunk.data);
        setMessages((m) => [
          ...m,
          { role: "ai", content: `ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¸ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â AI berhenti karena error: ${msg}` },
        ]);
      }
    }

    return { aiText };
  }

  /* =========================================================================
     [8] KIRIM PESAN
     ========================================================================= */
  async function send(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || loading || sendingRef.current) return;

    sendingRef.current = true;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setLoading(true);

    try {
      let tid = threadId;

      if (!tid) {
        const t = await client.threads.create();
        tid = t.thread_id;
        setThreadId(tid);
        router.replace(`/dashboard/chat?threadId=${tid}`);

        setThreads((prev) => [
          {
            thread_id: tid!,
            title: text.slice(0, 40),
            updated_at: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      const stream = client.runs.stream(tid, "agent", {
        input: { messages: [{ role: "user", content: text }] },
        streamMode: ["messages", "updates"],
      });

      await consumeStream(stream);

      // [FIX INTERRUPT] Setelah stream selesai, cek state thread:
      // pastikan interrupt yang menggantung tetap terbaca tanpa perlu refresh page.
      try {
        const state = await client.threads.getState(tid);
        const pending = extractPendingInterrupt(state);
        if (pending) setPendingApproval(pending);
      } catch (e) {
        console.error("Gagal cek state setelah send:", e);
      }

      refreshThreads();
    } catch (e: any) {
      setMessages((m) => [
        ...m,
        { role: "ai", content: `Error: ${e?.message ?? "gagal terhubung"}` },
      ]);
    } finally {
      sendingRef.current = false;
      setLoading(false);
    }
  }

  /* =========================================================================
     [9] RESUME APPROVAL
     ========================================================================= */
  async function resumeApproval(decision: "approved" | "rejected") {
    if (!threadId || sendingRef.current || loading) return;

    sendingRef.current = true;
    resolvingApprovalRef.current = true;
    setLoading(true);

    setMessages((m) => [
      ...m,
      { role: "user", content: decision === "approved" ? "Approved" : "Rejected" },
    ]);
    setPendingApproval(null);

    try {
      const stream = client.runs.stream(threadId, "agent", {
        command: { resume: decision },
        streamMode: ["messages", "updates"],
      });

      await consumeStream(stream);

      // [FIX INTERRUPT] Cek apakah masih ada interrupt berikutnya (misal approval bertahap).
      // Kalau tidak ada, set null sehingga kartu approval hilang.
      try {
        const state = await client.threads.getState(threadId);
        const pending = extractPendingInterrupt(state);
        setPendingApproval(pending);
      } catch (e) {
        console.error("Gagal cek state setelah resume:", e);
        setPendingApproval(null);
      }

      refreshThreads();
    } catch (e: any) {
      setMessages((m) => [
        ...m,
        { role: "ai", content: `Error resume approval: ${e?.message ?? e}` },
      ]);
    } finally {
      resolvingApprovalRef.current = false;
      sendingRef.current = false;
      setLoading(false);
    }
  }

  /* =========================================================================
     [10] AUTO-SEND DARI ?q= / QUICK ASK DASHBOARD
     ========================================================================= */
   useEffect(() => {
    if (typeof window === "undefined") return;
    if (loading || sendingRef.current) return;

    const quickFromStorage = sessionStorage.getItem("vornet_quick_ask");
    const q = quickFromStorage || urlQuery;
    if (!q) return;

    if (lastAutoSentQuery.current === q) return;
    lastAutoSentQuery.current = q;

    if (quickFromStorage) sessionStorage.removeItem("vornet_quick_ask");

    // JANGAN router.replace di sini ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â send() sudah otomatis update URL ke ?threadId=<id>
    // setelah thread baru dibuat. Kalau di-replace di sini, URL jadi polos sebelum
    // threadId ter-set ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¾ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ thread hilang saat refresh & memicu race dengan openThread().
    send(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQuery]);

  /* =========================================================================
     [11] TAMPILAN UI ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â FIX SCROLL LAYOUT
     ========================================================================= */
   return (
    <div className="flex h-[calc(100vh-4rem)] w-full min-h-0 overflow-hidden">
      {/* ================= SIDEBAR KIRI ================= */}
      <aside className="flex h-full w-60 shrink-0 flex-col overflow-hidden border-r border-neutral-200 bg-white p-3">
        
<div className="mb-4 flex shrink-0 items-center gap-2">
  <img src="/vornet-ai-avatar.webp" alt="Vornet AI" className="h-8 w-8 rounded-full object-cover" />
  <span className="text-lg font-bold text-red-600">Vornet</span>
  <span className="text-xs leading-none text-neutral-400 translate-y-[2px]">AI</span>
</div>

        <button
          onClick={newChat}
          className="mb-4 w-full shrink-0 rounded-full border border-neutral-300 py-1.5 text-xs font-medium hover:bg-neutral-50"
        >
          New Chat
        </button>

        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain text-sm">
          {threads.map((t) => (
            <button
              key={t.thread_id}
              onClick={() => openThread(t.thread_id)}
              className={`block w-full truncate rounded px-2 py-1 text-left hover:bg-neutral-100 ${
                t.thread_id === threadId ? "bg-neutral-100 font-medium" : ""
              }`}
            >
              {t.title || t.thread_id.slice(0, 8)}
            </button>
          ))}
        </div>

        <div className="mt-4 flex shrink-0 items-center gap-2 border-t border-neutral-200 pt-3 text-xs">
          <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-neutral-200 bg-white">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="avatar" className="h-full w-full object-cover" />
            ) : (
              <img src="/vornet-logo.webp" alt="Vornet" className="h-5 w-5 object-contain" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold">{profile?.full_name || "Admin Vornet"}</p>
            <p className="truncate text-neutral-400">Administrator</p>
          </div>
        </div>
      </aside>

      {/* ================= AREA CHAT UTAMA ================= */}
      <main className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-white">
        {messages.length === 0 && !loadingHistory && !pendingApproval && !loading ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-6">
            <h1 className="text-2xl font-semibold text-neutral-700">Selamat Datang</h1>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="flex w-full max-w-xl items-center gap-2 rounded-full border border-neutral-300 px-4 py-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Kirim Pesan"
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-900 text-white disabled:opacity-40"
              >
                  <Send className="h-4 w-4" />
                </button>
            </form>
          </div>
        ) : (
          <>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-6">
              {loadingHistory && (
                <p className="text-xs text-neutral-400">Memuat riwayat chat...</p>
              )}

{/*bubble chat render*/}
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={
                    m.role === "user"
                      ? "ml-auto max-w-lg whitespace-pre-wrap rounded-2xl bg-neutral-100 px-4 py-2 text-sm"
                      : "mr-auto max-w-2xl text-sm text-neutral-800"
                  }
                >
                  {m.role === "user" ? m.content : <Markdown>{m.content}</Markdown>}
                </div>
              ))}

              {pendingApproval && (
                <ApprovalCard
                  approval={pendingApproval}
                  loading={loading}
                  onApprove={() => resumeApproval("approved")}
                  onReject={() => resumeApproval("rejected")}
                />
              )}

              {loading && (
                <p className="text-xs text-neutral-400">AI sedang berpikir...</p>
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="shrink-0 border-t border-neutral-200 p-3"
            >
              <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-full border border-neutral-300 px-4 py-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Kirim Pesan"
                  className="flex-1 bg-transparent text-sm outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-900 text-white disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}