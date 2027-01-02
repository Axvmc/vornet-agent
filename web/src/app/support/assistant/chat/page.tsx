import Link from "next/link";
import { ArrowLeft, Bot } from "lucide-react";
import { PublicChat } from "@/components/support/PublicChat";

export default function SupportAssistantChatPage() {
  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col px-4 py-6">
      <div className="mb-3 flex items-center gap-2">
        <Link
          href="/support/assistant"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <Bot className="ml-auto h-5 w-5 text-red-600" />
        <span className="text-sm font-semibold">VORNET AI</span>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <PublicChat />
      </div>
    </div>
  );
}