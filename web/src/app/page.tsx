"use client";

import Link from "next/link";
import { Ticket, Shield } from "lucide-react";

export default function VornetLandingPage() {
  return (
    <main className="relative min-h-screen w-full overflow-hidden text-white">
      {/* Background image full screen */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/vornet-bg.webp')" }}
      />
      {/* Dark overlay biar panel kebaca */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/20 to-black/50" />

      {/* Content Ã¢â‚¬â€ center */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-6">
        <div className="grid w-full max-w-5xl grid-cols-1 items-stretch gap-4 lg:grid-cols-2">

          {/* ===== LEFT PANEL Ã¢â‚¬â€ Branding ===== */}
          <div className="flex flex-col items-start justify-center rounded-2xl border border-white/15 bg-black/45 px-5 py-6 text-left shadow-2xl backdrop-blur-md md:px-7 md:py-7">
            {/* Logo Ã¢â‚¬â€ kiri, besar, rapat */}
            <img
              src="/vornet-logo-white.webp"
              alt="Vornet"
              className="h-16 w-auto origin-left object-contain md:h-20 -ml-2 md:-ml-3"
            />

            <h1 className="mt-4 text-base font-bold leading-snug md:text-lg">
              Agentic Network Operations Ecosystem
            </h1>
            <p className="mt-1.5 text-[12px] leading-relaxed text-white/80 md:text-[13px]">
              Intelligent network monitoring, AI-powered ticketing, and
              human-controlled operations.
            </p>
          </div>

          {/* ===== RIGHT PANEL Ã¢â‚¬â€ Portal Selection ===== */}
          <div className="flex flex-col justify-center rounded-2xl border border-white/15 bg-slate-900/50 px-5 py-6 shadow-2xl backdrop-blur-md md:px-7 md:py-7">
            <h2 className="text-center text-xl font-bold md:text-2xl">
              Welcome to VORNET
            </h2>
            <p className="mt-0.5 text-center text-sm text-white/75">
              Select a portal to continue
            </p>

            <div className="mt-5 space-y-3">
              {/* OPEN TICKET */}
              <Link
                href="/support/submit"
                className="group flex items-center gap-3 rounded-xl bg-white p-3.5 shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-red-600">
                  <Ticket className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold text-red-600 md:text-lg">Open Ticket</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-red-900/80">
                    Report network issues and track the status of your support requests.
                  </p>
                </div>
              </Link>

              {/* ADMIN PORTAL */}
              <Link
                href="/dashboard"
                className="group flex items-center gap-3 rounded-xl bg-red-600 p-3.5 shadow-lg transition-all hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-xl"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white">
                  <Shield className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold text-white md:text-lg">Admin Portal</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-white/85">
                    Manage network operations, monitoring systems, AI agents, and support tickets.
                  </p>
                </div>
              </Link>
            </div>

            <div className="mt-5 text-center">
              <p className="text-[11px] font-medium text-white/85">
                Developed by Team Sukses Terus
              </p>
              <p className="mt-0.5 text-[10px] text-white/55">
                VORNET {"\u00A9"} 2027 {"\u2014"} Network Operations Ecosystem.
              </p>
            </div>
          </div>

        </div>
      </div>
    </main>
  );
}