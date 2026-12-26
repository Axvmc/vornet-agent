"use client";
import React, { useEffect, useState } from "react";

function formatJakarta(d: Date): string {
  const datePart = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);

  const timePart = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(d);

  return `${datePart} - ${timePart} WIB`;
}

export function RealtimeClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="text-xs text-neutral-500 tabular-nums" suppressHydrationWarning>
      {now ? formatJakarta(now) : "-- --- ---- - --:--:-- WIB"}
    </span>
  );
}