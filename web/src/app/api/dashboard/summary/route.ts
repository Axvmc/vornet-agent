import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [devices, alerts, tickets, lastTask] = await Promise.all([
      pool.query(`SELECT COUNT(*) FILTER (WHERE status='up') AS up, COUNT(*) AS total FROM devices`),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE level='critical' AND status='open') AS critical,
          COUNT(*) FILTER (WHERE level='warning'  AND status='open') AS warning,
          COUNT(*) FILTER (WHERE level='info'     AND status='open') AS info,
          COUNT(*) FILTER (WHERE status='open') AS total_open
        FROM alerts
      `),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE status='open') AS open,
          COUNT(*) FILTER (WHERE status='needs_review') AS needs_review,
          COUNT(*) AS total
        FROM tickets
      `),
      pool.query(`SELECT task_type, status, summary, started_at FROM ai_tasks ORDER BY id DESC LIMIT 1`),
    ]);

    const d = devices.rows[0] || { up: 0, total: 0 };
    const a = alerts.rows[0] || { critical: 0, warning: 0, info: 0, total_open: 0 };
    const t = tickets.rows[0] || { open: 0, needs_review: 0, total: 0 };

    const deviceUptimePct = Number(d.total) > 0 ? Math.round((Number(d.up) / Number(d.total)) * 100) : 0;
    const systemStatusPct = Math.max(0, 100 - (Number(a.critical) * 10 + Number(a.warning) * 3));

    return NextResponse.json({
      system_status_pct: systemStatusPct,
      device_uptime_pct: deviceUptimePct,
      devices: { up: Number(d.up), total: Number(d.total) },
      alerts: {
        critical: Number(a.critical),
        warning: Number(a.warning),
        info: Number(a.info),
        total_open: Number(a.total_open),
      },
      tickets: {
        open: Number(t.open),
        needs_review: Number(t.needs_review),
        total: Number(t.total),
      },
      last_ai_task: lastTask.rows[0] || null,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}