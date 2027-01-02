"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";
import { Settings } from "lucide-react";
import { TicketsClient } from "@/components/dashboard/TicketsClient";

const MENU = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/devices", label: "Devices" },
  { href: "/dashboard/topology", label: "Interface Topology" },
  { href: "/dashboard/chat", label: "Vornet AI" },
  { href: "/dashboard/tickets", label: "Tickets" }, // <-- Tambahkan di sini
  { href: "/dashboard/audit", label: "Logs" },
  { href: "/dashboard/reports", label: "Reports" },
];

export default function TicketsPage() {
  return <TicketsClient />;
}

export function Sidebar() {
  const pathname = usePathname();
  const isSettingsActive = pathname.startsWith("/dashboard/settings");

  return (
    <aside className="flex h-screen w-56 shrink-0 flex-col border-r border-neutral-200 bg-white">
      {/* Logo */}
      <div className="flex h-14 shrink-0 items-center gap-2 px-4">
        {/* Light mode — logo berwarna */}
        <img
          src="/vornet-logo.webp"
          alt="Vornet"
          className="h-9 w-auto object-contain dark:hidden"
        />
        {/* Dark mode — logo putih */}
        <img
          src="/vornet-logo-white.webp"
          alt="Vornet"
          className="hidden h-9 w-auto object-contain dark:block"
        />
      </div>

      {/* Menu utama */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-2">
        {MENU.map((item) => {
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
                active
                  ? "bg-red-50 font-semibold text-red-600"
                  : "text-neutral-600 hover:bg-neutral-100"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Settings selalu di paling bawah */}
      <div className="shrink-0 border-t border-neutral-200 px-2 py-2">
        <Link
          href="/dashboard/settings"
          className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
            isSettingsActive
              ? "bg-red-50 font-semibold text-red-600"
              : "text-neutral-600 hover:bg-neutral-100"
          }`}
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
      </div>
    </aside>
  );
}