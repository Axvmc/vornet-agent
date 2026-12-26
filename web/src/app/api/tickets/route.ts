import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const status = url.searchParams.get("status") || "all";
    const params: any[] = [];
    let where = "";
    if (status !== "all") {
      where = "WHERE status = $1";
      params.push(status);
    }
    const res = await pool.query(`
      SELECT id::text, title, description, reporter_name,
             device_id::text, status, urgency_ai, urgency_final,
             category, confidence, ai_reasoning, ai_reply,
             created_at, replied_at, resolved_at
      FROM tickets
      ${where}
      ORDER BY created_at DESC
      LIMIT 100
    `, params);
    return NextResponse.json({ tickets: res.rows });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}