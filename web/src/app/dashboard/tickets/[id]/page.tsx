import { TicketDetailClient } from "@/components/dashboard/TicketDetailClient";

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TicketDetailClient ticketId={id} />;
}