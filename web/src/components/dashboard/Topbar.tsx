"use client";

import React from "react";
import { RealtimeClock } from "./RealtimeClock";

export function Topbar() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-4">
      <p className="text-sm text-neutral-600">
        Welcome, <span className="font-semibold text-red-600">Admin Vornet</span>
      </p>
      <div className="flex items-center gap-4 text-xs text-neutral-500">
        <RealtimeClock />
        <span className="inline-block h-2 w-2 rounded-full bg-green-500" />
        <span>Notif</span>
      </div>
    </header>
  );
}