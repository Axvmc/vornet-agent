import { LogsClient } from "@/components/dashboard/LogsClient";

export const metadata = {
  title: "Logs — VORNET",
  description: "Riwayat aksi AI Agent dan aktivitas operator",
};

export default function AuditPage() {
  return <LogsClient />;
}