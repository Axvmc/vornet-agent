"use client";

import React from "react";
import { Toaster } from "@/components/ui/sonner";
import { VornetChat } from "@/components/dashboard/VornetChat";

export default function ChatPage(): React.ReactNode {
  return (
    <React.Suspense fallback={<div>Loading...</div>}>
      <Toaster />
      <VornetChat />
    </React.Suspense>
  );
}