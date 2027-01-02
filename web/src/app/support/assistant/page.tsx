import Link from "next/link";
import { Bot, ArrowRight } from "lucide-react";

export default function SupportAssistantPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <Bot className="mx-auto h-10 w-10 text-red-600" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">AI Assistant</h1>
        <p className="mt-1 text-sm text-slate-500">
          Ask VORNET AI about your network — diagnose issues, check device
          status, or create tickets.
        </p>
        <Link
          href="/support/assistant/chat"
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          Open AI Chat <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}