import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const status = url.searchParams.get("status") || "open";
    const params: any[] = [];
    let where = "";
    if (status !== "all") {
      where = "WHERE a.status = $1";
      params.push(status);
    }
    const res = await pool.query(`
      SELECT a.id::text, a.device_id::text, d.name AS device_name,
             a.level, a.title, a.description, a.status,
             a.first_seen_at, a.last_seen_at
      FROM alerts a
      LEFT JOIN devices d ON d.id = a.device_id
      ${where}
      ORDER BY a.first_seen_at DESC
      LIMIT 100
    `, params);
    return NextResponse.json({ alerts: res.rows });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}