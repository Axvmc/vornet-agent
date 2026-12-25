"use client";

import React, { useState, useRef, useEffect } from "react";
import { Client } from "@langchain/langgraph-sdk";

type Msg = { role: "user" | "ai"; content: string };

export function ChatPanel() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

const apiUrl =
  typeof window !== "undefined"
    ? `${window.location.origin}${process.env.NEXT_PUBLIC_API_URL ?? "/api"}`
    : "http://localhost:3000/api";

const client = new Client({ apiUrl });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setLoading(true);

    try {
      let tid = threadId;
      if (!tid) {
        const thread = await client.threads.create();
        tid = thread.thread_id;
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
              if (last?.role === "ai") {
                copy[copy.length - 1] = { role: "ai", content: aiText };
              } else {
                copy.push({ role: "ai", content: aiText });
              }
              return copy;
            });
          }
        }
      }
    } catch (e: any) {
      setMessages((m) => [
        ...m,
        { role: "ai", content: `Error: ${e?.message ?? "gagal terhubung"}` },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-80 flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="flex items-center gap-2 border-b border-neutral-200 px-4 py-3">
        <span className="text-sm font-bold text-red-600">✱ Vornet</span>
        <span className="text-[10px] text-neutral-400">AI</span>
      </div>

      <div className="flex-1 space-y-3 overflow-auto p-3 text-sm">
        {messages.length === 0 && (
          <p className="text-xs text-neutral-400">
            Halo! Tanyakan kondisi jaringan di sini.
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={
              m.role === "user"
                ? "ml-6 rounded-lg bg-neutral-100 px-3 py-2 text-right"
                : "mr-6 whitespace-pre-wrap rounded-lg bg-red-50 px-3 py-2 text-neutral-800"
            }
          >
            {m.content}
          </div>
        ))}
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
            disabled={loading}
            className="rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white disabled:opacity-40"
          >
            ➤
          </button>
        </div>
      </form>
    </div>
  );
}