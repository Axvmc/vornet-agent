"use client";

import React, { useEffect, useRef, useState } from "react";
import { Client } from "@langchain/langgraph-sdk";

type Msg = { role: "user" | "ai"; content: string };
type ThreadItem = { thread_id: string; title?: string; updated_at?: string };

const apiUrl =
  typeof window !== "undefined"
    ? `${window.location.origin}${process.env.NEXT_PUBLIC_API_URL ?? "/api"}`
    : "http://localhost:3000/api";

const client = new Client({ apiUrl });

export function VornetChat() {
  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // load daftar thread
useEffect(() => {
  client.threads.search({ limit: 20 }).then((res) => {
const mapped = (res as any[])
  .map((t) => {
    const raw =
      t.metadata?.title ||
      t.values?.title ||
      t.values?.messages?.[0]?.content ||
      "";
    return {
      thread_id: t.thread_id,
      title: typeof raw === "string" && raw.trim() ? raw.trim().slice(0, 40) : "New Chat",
    };
  })
  .filter((t) => t.title !== "New Chat"); // hapus yang tanpa judul
    setThreads(mapped);
  });
}, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function newChat() {
    setThreadId(null);
    setMessages([]);
  }

  async function openThread(id: string) {
    setThreadId(id);
    setMessages([]);
    // ambil histori state thread (opsional, bisa pakai client.threads.getHistory)
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setLoading(true);

    try {
      let tid = threadId;
      if (!tid) {
        const t = await client.threads.create();
        tid = t.thread_id;
        setThreadId(tid);
      }

      let aiText = "";
      const stream = client.runs.stream(tid, "agent", {
        input: { messages: [{ role: "user", content: text }] },
        streamMode: "messages",
      });

      for await (const chunk of stream) {
        if (chunk.event === "messages/partial") {
          const content = (chunk.data as any)?.[0]?.content;
          if (typeof content === "string") {
            aiText = content;
            setMessages((m) => {
              const copy = [...m];
              const last = copy[copy.length - 1];
              if (last?.role === "ai") copy[copy.length - 1] = { role: "ai", content: aiText };
              else copy.push({ role: "ai", content: aiText });
              return copy;
            });
          }
        }
      }
    } catch (e: any) {
      setMessages((m) => [...m, { role: "ai", content: `Error: ${e?.message}` }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <aside className="flex w-60 flex-col border-r border-neutral-200 bg-white p-3">
        <div className="mb-4 flex items-center gap-2">
          <span className="text-lg font-bold text-red-600">✱ Vornet</span>
        </div>
        <button
          onClick={newChat}
          className="mb-4 w-full rounded-full border border-neutral-300 py-1.5 text-xs font-medium hover:bg-neutral-50"
        >
          New Chat
        </button>
        <div className="flex-1 space-y-1 overflow-auto text-sm">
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
        <div className="mt-4 flex items-center gap-2 border-t border-neutral-200 pt-3 text-xs">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-200">👤</div>
          <div>
            <p className="font-semibold">AXVMC</p>
            <p className="text-neutral-400">Admin Vornet</p>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex flex-1 flex-col bg-white">
        {messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4">
            <h1 className="text-2xl font-semibold text-neutral-700">Selamat Datang</h1>
            <form
              onSubmit={(e) => { e.preventDefault(); send(); }}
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
                ➤
              </button>
            </form>
          </div>
        ) : (
          <>
<div className="flex flex-1 flex-col gap-3 overflow-auto p-6">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={
                    m.role === "user"
                      ? "ml-auto max-w-lg rounded-2xl bg-neutral-100 px-4 py-2 text-sm"
                      : "mr-auto max-w-2xl whitespace-pre-wrap text-sm text-neutral-800"
                  }
                >
                  {m.content}
                </div>
              ))}
              {loading && <p className="text-xs text-neutral-400">AI sedang berpikir...</p>}
              <div ref={bottomRef} />
            </div>
            <form
              onSubmit={(e) => { e.preventDefault(); send(); }}
              className="border-t border-neutral-200 p-3"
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
                  ➤
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}