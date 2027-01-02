import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { autoProcessNewTicket } from "@/lib/ticket-ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const status = req.nextUrl.searchParams.get("status");
    const urgency = req.nextUrl.searchParams.get("urgency");
    const q = req.nextUrl.searchParams.get("q");
    const limit = Math.min(Number(req.nextUrl.searchParams.get("limit") ?? 100), 500);

    const where: string[] = [];
    const params: unknown[] = [];

    if (status && status !== "all") {
      params.push(status);
      where.push(`t.status = $${params.length}`);
    }
    if (urgency && urgency !== "all") {
      params.push(urgency);
      where.push(`COALESCE(t.urgency_final, t.urgency_ai) = $${params.length}`);
    }
    if (q && q.trim()) {
      params.push(`%${q.trim()}%`);
      where.push(
        `(t.title ILIKE $${params.length} OR t.description ILIKE $${params.length} OR COALESCE(t.reporter_name,'') ILIKE $${params.length} OR COALESCE(t.reference_id,'') ILIKE $${params.length})`
      );
    }

    // filter by reporter_name (untuk portal publik "My Tickets")
    const reporter = req.nextUrl.searchParams.get("reporter");
    if (reporter && reporter.trim()) {
      params.push(reporter.trim());
      where.push(`LOWER(COALESCE(t.reporter_name,'')) = LOWER($${params.length})`);
    }

    params.push(limit);
    const limitIdx = params.length;

    const sql = `
      SELECT t.id::text, t.reference_id, t.title, t.description, t.reporter_name,
             t.device_id::text, d.name AS device_name,
             t.status, t.urgency_ai, t.urgency_final, t.category,
             t.confidence::float AS confidence,
             t.ai_reasoning, t.ai_reply,
             t.auto_resolved,
             t.replied_at, t.reviewed_by::text, t.reviewed_at,
             t.created_at, t.resolved_at,
             GREATEST(
               t.created_at,
               COALESCE(t.replied_at, t.created_at),
               COALESCE(t.reviewed_at, t.created_at),
               COALESCE(t.resolved_at, t.created_at)
             ) AS last_updated
        FROM tickets t
        LEFT JOIN devices d ON d.id = t.device_id
        ${where.length ? "WHERE " + where.join(" AND ") : ""}
       ORDER BY
         CASE t.status
           WHEN 'needs_review' THEN 0
           WHEN 'open' THEN 1
           WHEN 'in_progress' THEN 2
           WHEN 'waiting_reply' THEN 3
           WHEN 'resolved' THEN 4
           WHEN 'closed' THEN 5
           ELSE 6
         END,
         GREATEST(
           t.created_at,
           COALESCE(t.replied_at, t.created_at),
           COALESCE(t.reviewed_at, t.created_at),
           COALESCE(t.resolved_at, t.created_at)
         ) DESC
       LIMIT $${limitIdx}
    `;

    const res = await pool.query(sql, params);

    const statsRes = await pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'resolved' OR auto_resolved = true)::int AS resolved,
        COUNT(*) FILTER (WHERE status IN ('needs_review','in_progress'))::int AS needs_human,
        COUNT(*) FILTER (WHERE status = 'open')::int AS open,
        COUNT(*) FILTER (WHERE auto_resolved = true)::int AS auto_resolved
      FROM tickets
    `);

    const stats = statsRes.rows[0] ?? {
      total: 0,
      resolved: 0,
      needs_human: 0,
      open: 0,
      auto_resolved: 0,
    };

    return NextResponse.json({ tickets: res.rows, stats });
  } catch (err) {
    console.error("[api/tickets] GET error:", err);
    return NextResponse.json({ error: "Failed to load tickets" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const title = String(body.title ?? "").trim();
    const description = String(body.description ?? "").trim();
    const reporterName = String(body.reporter_name ?? "").trim() || null;
    const deviceId = body.device_id ? String(body.device_id) : null;

    if (!title || !description) {
      return NextResponse.json(
        { error: "title & description wajib diisi" },
        { status: 400 }
      );
    }

    const res = await pool.query(
      `INSERT INTO tickets (id, reference_id, title, description, reporter_name, device_id, status)
       VALUES (
         gen_random_uuid(),
         'TKT-' || UPPER(SUBSTRING(gen_random_uuid()::text, 1, 8)),
         $1, $2, $3, $4::uuid, 'open'
       )
       RETURNING id::text, reference_id, title, description, reporter_name,
                 device_id::text, status, created_at`,
      [title, description, reporterName, deviceId]
    );

    const created = res.rows[0];
    const ai = await autoProcessNewTicket(created.id);

    const finalRes = await pool.query(
      `SELECT t.id::text, t.reference_id, t.title, t.description, t.reporter_name,
              t.device_id::text, t.status, t.urgency_ai, t.urgency_final, t.category,
              t.confidence::float AS confidence, t.ai_reasoning, t.ai_reply,
              t.auto_resolved, t.replied_at, t.created_at, t.resolved_at
         FROM tickets t
        WHERE t.id = $1::uuid`,
      [created.id]
    );

    return NextResponse.json(
      {
        ok: true,
        ticket: finalRes.rows[0],
        ai_processing: ai,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[api/tickets] POST error:", err);
    return NextResponse.json({ error: "Failed to create ticket" }, { status: 500 });
  }
}