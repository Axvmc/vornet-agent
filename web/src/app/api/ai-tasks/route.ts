import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const limit = Math.min(Number(url.searchParams.get("limit") || 50), 200);
    const taskType = url.searchParams.get("task_type");
    const params: any[] = [];
    let where = "";
    if (taskType) {
      where = "WHERE task_type = $1";
      params.push(taskType);
    }
    params.push(limit);
    const res = await pool.query(`
      SELECT id::text, task_type, status, summary, result,
             device_id::text, ticket_id::text, alert_id::text,
             started_at, completed_at
      FROM ai_tasks
      ${where}
      ORDER BY id DESC
      LIMIT $${params.length}
    `, params);
    return NextResponse.json({ tasks: res.rows });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}