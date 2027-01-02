"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send, Loader2, Bot, User, Shield, MessageSquare } from "lucide-react";

type Msg = {
  id: string;
  role: string;
  author_name: string | null;
  content: string;
  created_at: string;
};

function fmtTime(iso: string) {
  try {
    return new Date(iso).toLocaleString("en-US", {
      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

const ROLE_META: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; bubble: string; text: string }> = {
  user: {
    label: "You",
    icon: User,
    bubble: "bg-white border border-slate-200",
    text: "text-slate-800",
  },
  admin: {
    label: "Vornet Admin",
    icon: Shield,
    bubble: "bg-red-50 border border-red-200",
    text: "text-red-900",
  },
  ai: {
    label: "Vornet AI",
    icon: Bot,
    bubble: "bg-blue-50 border border-blue-200",
    text: "text-blue-900",
  },
  system: {
    label: "System",
    icon: MessageSquare,
    bubble: "bg-slate-100 border border-slate-200",
    text: "text-slate-600",
  },
};

export function TicketThread({
  ticketId,
  viewerRole,
  viewerName,
}: {
  ticketId: string;
  viewerRole: "user" | "admin";
  viewerName?: string;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/messages`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setMessages(data.messages ?? []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load messages");
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 4000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    setErr(null);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          role: viewerRole,
          author_name:
            viewerName ||
            (viewerRole === "admin" ? "Vornet Admin" : "Reporter"),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send");
      setDraft("");
      await load(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Network error");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
      <div className="mb-3 flex items-center gap-2">
        <MessageSquare className="h-4 w-4 text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-900">Conversation</h3>
        <span className="ml-auto text-[11px] text-slate-400">
          {messages.length} message{messages.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
        {loading && messages.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">Loading...</p>
        ) : messages.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            No messages yet.
          </p>
        ) : (
          messages.map((m) => {
            const meta = ROLE_META[m.role] ?? ROLE_META.system;
            const Icon = meta.icon;
            const isMine = m.role === viewerRole;
            const isVornet = m.role === "ai" || m.role === "admin";
            return (
              <div
                key={m.id}
                className={`flex gap-2 ${isMine ? "flex-row-reverse" : "flex-row"}`}
              >
                {/* Avatar: Admin = logo Vornet; AI = foto AI; User = ikon */}
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full ${
                    m.role === "admin"
                      ? "border border-slate-200 bg-white"
                      : m.role === "ai"
                      ? "border border-blue-200 bg-white"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {m.role === "admin" ? (
                    <img
                      src="/vornet-logo.webp"
                      alt=""
                      className="h-6 w-6 object-contain"
                    />
                  ) : m.role === "ai" ? (
                    <img
                      src="/vornet-ai-avatar.webp"
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </div>

                <div className={`max-w-[75%] ${isMine ? "items-end" : "items-start"} flex flex-col`}>
                  <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-slate-500">
                    <span className="font-semibold">
                      {m.author_name || meta.label}
                    </span>
                    <span>&middot;</span>
                    <span>{fmtTime(m.created_at)}</span>
                  </div>
                  <div
                    className={`rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap ${meta.bubble} ${meta.text}`}
                  >
                    {m.content}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={send} className="mt-3 flex items-end gap-2">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={2}
          placeholder={
            viewerRole === "admin"
              ? "Reply to the reporter..."
              : "Type your reply..."
          }
          className="min-h-[44px] flex-1 resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-red-400"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="flex h-[44px] items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Send
        </button>
      </form>

      {err && (
        <p className="mt-2 rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
          {err}
        </p>
      )}
    </div>
  );
}