"use client";
// Wajib karena pakai hooks React (useState/useEffect) -> jalan di sisi browser.

import React, { useState, useEffect } from "react";
// useState  -> nyimpen data dinamis (summary, loading, input)
// useEffect -> jalanin kode sekali waktu komponen pertama kali tampil
// (useRef & useCallback sudah tidak dibutuhkan karena fitur auto-scroll chat dihapus)

import { Client } from "@langchain/langgraph-sdk";
// SDK resmi LangGraph -> buat ngobrol sama backend AI

import { useRouter } from "next/navigation";
// useRouter -> buat pindah halaman (ke /dashboard/chat)

/* =========================================================================
   [1] KONFIGURASI URL API (lewat proxy Next.js)
   ========================================================================= */
const apiUrl =
  typeof window !== "undefined"
    ? `${window.location.origin}${process.env.NEXT_PUBLIC_API_URL ?? "/api"}`
    : "http://localhost:3000/api";
// Kenapa pakai window.location.origin + "/api"?
// -> Biar browser manggil proxy Next.js (bukan langsung ke 127.0.0.1:2024).
// -> Aman dari CORS, dan API key tetap di server.

const client = new Client({ apiUrl });

/* =========================================================================
   [2] HELPER: NYERAGAMKAN ISI PESAN AI JADI STRING
   ========================================================================= */
function extractText(content: unknown): string {
  // Pesan dari backend kadang:
  //  - string biasa: "Halo"
  //  - array block: [{ type:"text", text:"..." }]
  //  - object lain
  // Fungsi ini nyederhanain semua jadi string biasa buat ditampilkan.

  if (typeof content === "string") return content;

  if (Array.isArray(content)) {
    return content
      .map((c: any) =>
        typeof c === "string" ? c : c?.text ?? c?.content ?? ""
      )
      .join("");
  }

  if (content == null) return "";
  return JSON.stringify(content);
}

/* =========================================================================
   [3] KOMPONEN UTAMA: KARTU RINGKASAN AI DI DASHBOARD
   ========================================================================= */
export function ChatPanel() {
  const router = useRouter();
  // Dipakai buat pindah halaman ke /dashboard/chat

  /* ------------------------- STATE REAKTIF ------------------------- */
  const [summary, setSummary] = useState<string>("");
  // Teks ringkasan AI yang ditampilkan di kartu (dari pesan AI terakhir)

  const [latestThreadId, setLatestThreadId] = useState<string | null>(null);
  // ID thread terakhir, dipakai buat tombol "Lanjutkan Analisis"

  const [loadingSummary, setLoadingSummary] = useState(true);
  // Status loading waktu ngambil ringkasan dari backend

  const [input, setInput] = useState("");
  // Isi kotak input cepat di bawah kartu

  /* =========================================================================
     [4] AMBIL RINGKASAN DARI THREAD TERAKHIR (sekali waktu komponen mount)
     ========================================================================= */
  useEffect(() => {
    async function loadSummary() {
      try {
        // (a) Cari 1 thread yang paling terakhir diupdate
        const threads = await client.threads.search({ limit: 1 });
        if (!threads || threads.length === 0) {
          // Kalau belum pernah ada chat sama sekali -> biarin kosong
          setLoadingSummary(false);
          return;
        }

        const t = threads[0] as any;
        setLatestThreadId(t.thread_id);

        // (b) Ambil state (pesan-pesan) dari thread tersebut
        const state = await client.threads.getState(t.thread_id);
        const allMessages: any[] = (state?.values as any)?.messages ?? [];

        // (c) Ambil pesan AI yang PALING TERAKHIR
        //     (dibalik dulu biar bisa pakai .find dari akhir)
        const lastAi = [...allMessages]
          .reverse()
          .find((m) => m?.type === "ai");

        if (lastAi) {
          const text = extractText(lastAi.content).trim();
          // Potong kalau kepanjangan biar muat di kartu
          setSummary(text.length > 240 ? text.slice(0, 240) + "…" : text);
        }
      } catch (e) {
        // Kalau backend lagi mati / error -> silent aja (biar UI nggak crash)
        console.error("Gagal memuat ringkasan AI:", e);
      } finally {
        setLoadingSummary(false);
      }
    }

    loadSummary();
  }, []);
  // Dependency array kosong = jalan SEKALI saat komponen pertama muncul

  /* =========================================================================
     [5] QUICK ASK: KIRIM PERTANYAAN CEPAT -> LANGSUNG KE HALAMAN CHAT
     ========================================================================= */
  function handleQuickAsk(e: React.FormEvent) {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;

    // Redirect ke /dashboard/chat?q=<teks>
    // Di VornetChat nanti kita auto-kirim pertanyaan ini.
    router.push(`/dashboard/chat?q=${encodeURIComponent(q)}`);
  }

  /* =========================================================================
     [6] TOMBOL "LANJUTKAN ANALISIS" -> BUKA THREAD TERAKHIR DI HALAMAN CHAT
     ========================================================================= */
  function openLatestThread() {
    if (!latestThreadId) return;
    router.push(`/dashboard/chat?threadId=${latestThreadId}`);
  }

  /* =========================================================================
     [7] TAMPILAN UI (kartu ringkasan + quick input)
     ========================================================================= */
  return (
    <div className="flex h-80 flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-[0_4px_16px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_8px_24px_-6px_rgba(15,23,42,0.12)] transition-shadow">

      {/* --- Header kartu --- */}
      <div className="flex items-center gap-2 border-b border-neutral-200 px-4 py-3">
        <span className="text-sm font-bold text-red-600">✱ Vornet</span>
        <span className="text-[10px] text-neutral-400">AI</span>
      </div>

      {/* --- Isi ringkasan --- */}
      <div className="flex-1 overflow-auto p-3 text-sm">
        {loadingSummary ? (
          // State 1: masih loading ngambil ringkasan
          <p className="text-xs text-neutral-400">Memuat ringkasan AI...</p>
        ) : summary ? (
          // State 2: ada ringkasan
          <>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-neutral-700">
              {summary}
            </p>

            {latestThreadId && (
              // Tombol buat lanjut ngobrol di halaman chat penuh
              <button
                onClick={openLatestThread}
                className="mt-2 text-[11px] font-semibold text-red-600 hover:underline"
              >
                Lanjutkan Analisis →
              </button>
            )}
          </>
        ) : (
          // State 3: belum pernah ada chat
          <p className="text-xs text-neutral-400">
            Halo! Tanyakan kondisi jaringan di sini.
          </p>
        )}
      </div>

      {/* --- Input pertanyaan cepat --- */}
      <form
        onSubmit={handleQuickAsk}
        className="border-t border-neutral-200 p-2"
      >
        <div className="flex items-center gap-2 rounded-full border border-neutral-200 px-3 py-1.5">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Kirim Pesan..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button
            type="submit"
            className="rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white"
          >
            ➤
          </button>
        </div>
      </form>
    </div>
  );
}