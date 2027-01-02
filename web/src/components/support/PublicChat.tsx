"use client";

import { useEffect, useRef, useState } from "react";
import { Client } from "@langchain/langgraph-sdk";
import { Send } from "lucide-react";

type Msg = { role: "user" | "ai"; content: string };

const apiUrl =
  typeof window !== "undefined"
    ? `${window.location.origin}${process.env.NEXT_PUBLIC_API_URL ?? "/api"}`
    : "http://localhost:3000/api";

const client = new Client({ apiUrl });
const ASSISTANT_ID = process.env.NEXT_PUBLIC_ASSISTANT_ID ?? "agent";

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

export function PublicChat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const threadIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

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
      let tid = threadIdRef.current;
      if (!tid) {
        const t = await client.threads.create();
        tid = t.thread_id;
        threadIdRef.current = tid;
      }

      const stream = client.runs.stream(tid, ASSISTANT_ID, {
        input: { messages: [{ role: "user", content: text }] },
        streamMode: ["messages"],
      });

      let aiText = "";
      for await (const chunk of stream as any) {
        if (chunk.event === "messages/partial" || chunk.event === "messages") {
          const content = chunk.data?.[0]?.content;
          const part = extractText(content);
          if (part) {
            aiText = part;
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
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-sm text-slate-400">
            Halo! Tanyakan kondisi jaringan di sini.
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={
                m.role === "user"
                  ? "max-w-[75%] whitespace-pre-wrap rounded-2xl bg-neutral-100 px-4 py-2 text-sm"
                  : "max-w-[75%] whitespace-pre-wrap rounded-2xl bg-white px-4 py-2 text-sm text-neutral-800 shadow-sm"
              }
            >
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <p className="text-xs text-neutral-400">AI sedang berpikir...</p>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="shrink-0 border-t border-slate-200 p-3"
      >
        <div className="flex items-center gap-2 rounded-full border border-slate-300 px-4 py-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Kirim Pesan..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-red-600 text-white disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}