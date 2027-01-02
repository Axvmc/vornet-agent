"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ticket, ListChecks, Bot, ArrowLeft } from "lucide-react";

const NAV = [
  { href: "/support/submit", label: "Submit Ticket", icon: Ticket },
  { href: "/support/tickets", label: "My Tickets", icon: ListChecks },
  { href: "/support/assistant", label: "AI Assistant", icon: Bot },
];

export default function SupportLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 md:h-screen md:flex-row md:overflow-hidden">
      {/* Sidebar: header (mobile) / fixed kiri (desktop) */}
      <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white md:h-screen md:w-64 md:border-b-0 md:border-r">
        {/* Logo Vornet berwarna */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 border-b border-slate-100 px-5 py-4"
        >
          <img
            src="/vornet-logo.webp"
            alt="Vornet"
            className="h-11 w-auto object-contain md:h-14"
          />
        </Link>

        <p className="hidden shrink-0 px-5 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-400 md:block">
          Support Portal
        </p>

        {/* Nav: horizontal scroll di mobile, vertical di desktop */}
        <nav className="flex gap-1 overflow-x-auto p-2 md:flex-1 md:flex-col md:gap-0 md:space-y-1 md:overflow-visible md:p-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname?.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition md:text-sm ${
                  active
                    ? "bg-red-50 text-red-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Back link — cuma desktop */}
        <div className="hidden shrink-0 border-t border-slate-100 p-3 md:block">
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to VORNET
          </Link>
        </div>
      </aside>

      {/* Main: scroll di desktop, ikut alur di mobile */}
      <main className="min-w-0 flex-1 md:overflow-y-auto">{children}</main>
    </div>
  );
}