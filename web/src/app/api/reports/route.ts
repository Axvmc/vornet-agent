import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function daysFromPeriod(p: string | null): number {
  if (p === "7d") return 7;
  if (p === "90d") return 90;
  return 30;
}

export async function GET(req: NextRequest) {
  try {
    const periodParam = req.nextUrl.searchParams.get("period");
    const days = daysFromPeriod(periodParam);
    const interval = `${days} days`;

    const [devicesRes, ticketSummaryRes, logSummaryRes, ticketListRes, logListRes] =
      await Promise.all([
        pool.query(`
          SELECT
            d.id::text, d.name, d.ip, d.vendor, COALESCE(d.site,'-') AS site,
            d.status, COALESCE(d.device_type,'router') AS device_type,
            COUNT(i.id)::int AS interface_count,
            COALESCE(SUM(i.rx_errors), 0)::int AS total_rx_errors,
            COALESCE(ROUND(AVG(i.tx_utilization)::numeric, 1), 0)::float AS avg_utilization,
            COALESCE(MAX(i.rx_errors), 0)::int AS worst_rx_errors
          FROM devices d
          LEFT JOIN interfaces i ON i.device_id = d.id
          GROUP BY d.id
          ORDER BY d.name
        `),
        pool.query(`
          SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE status='resolved' OR auto_resolved=true)::int AS resolved,
            COUNT(*) FILTER (WHERE auto_resolved=true)::int AS auto_resolved,
            COUNT(*) FILTER (WHERE status='needs_review')::int AS needs_review,
            COUNT(*) FILTER (WHERE status='open')::int AS open,
            COUNT(*) FILTER (WHERE urgency_final='critical' OR urgency_ai='critical')::int AS critical,
            COUNT(*) FILTER (WHERE urgency_final='high' OR urgency_ai='high')::int AS high
          FROM tickets
          WHERE created_at >= now() - ($1)::interval
        `, [interval]),
        pool.query(`
          SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE status IN ('success','completed','applied'))::int AS success,
            COUNT(*) FILTER (WHERE status IN ('failed','rejected','error','rolled_back'))::int AS failed,
            COUNT(*) FILTER (WHERE task_type='config_applied')::int AS config_applied,
            COUNT(*) FILTER (WHERE task_type='config_rejected')::int AS config_rejected,
            COUNT(*) FILTER (WHERE task_type='ticket_triage')::int AS ticket_triage,
            COUNT(*) FILTER (WHERE task_type='ticket_auto_reply')::int AS ticket_auto_reply
          FROM ai_tasks
          WHERE started_at >= now() - ($1)::interval
        `, [interval]),
        pool.query(`
          SELECT t.id::text, t.reference_id, t.title, t.status,
                 COALESCE(t.urgency_final, t.urgency_ai) AS urgency,
                 t.auto_resolved, t.created_at,
                 d.name AS device_name
          FROM tickets t
          LEFT JOIN devices d ON d.id = t.device_id
          WHERE t.created_at >= now() - ($1)::interval
          ORDER BY t.created_at DESC
          LIMIT 25
        `, [interval]),
        pool.query(`
          SELECT id::text, task_type, status, summary, started_at, completed_at
          FROM ai_tasks
          WHERE started_at >= now() - ($1)::interval
          ORDER BY started_at DESC NULLS LAST
          LIMIT 30
        `, [interval]),
      ]);

    return NextResponse.json({
      period: `${days}d`,
      devices: devicesRes.rows,
      ticket_summary: ticketSummaryRes.rows[0] ?? {},
      log_summary: logSummaryRes.rows[0] ?? {},
      tickets: ticketListRes.rows,
      logs: logListRes.rows,
      generated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[GET /api/reports]", err);
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}