import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;

    const tRes = await pool.query(
      `SELECT id, title, description, reporter_name, ai_reply, ai_reasoning,
              status, created_at, replied_at
         FROM tickets WHERE id = $1::uuid`,
      [id]
    );
    if (tRes.rowCount === 0) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }
    const t = tRes.rows[0];

    const mRes = await pool.query(
      `SELECT id::text, role, author_name, content, created_at
         FROM ticket_messages
        WHERE ticket_id = $1::uuid
        ORDER BY created_at ASC`,
      [id]
    );

    const messages: Array<{
      id: string;
      role: string;
      author_name: string | null;
      content: string;
      created_at: string;
    }> = [];

    // Pesan awal: deskripsi tiket (role user)
    messages.push({
      id: `initial-${t.id}`,
      role: "user",
      author_name: t.reporter_name ?? "Reporter",
      content: t.description,
      created_at: t.created_at,
    });

    // Kalau ada AI reply di ticket (belum masuk ticket_messages) → tambahkan
    if (t.ai_reply && String(t.ai_reply).trim()) {
      messages.push({
        id: `ai-initial-${t.id}`,
        role: "ai",
        author_name: "Vornet AI",
        content: String(t.ai_reply),
        created_at: t.replied_at ?? t.created_at,
      });
    }

    // Pesan-pesan thread
    for (const m of mRes.rows) {
      messages.push({
        id: m.id,
        role: m.role,
        author_name: m.author_name,
        content: m.content,
        created_at: m.created_at,
      });
    }

    return NextResponse.json({ messages, status: t.status });
  } catch (err) {
    console.error("[GET /api/tickets/[id]/messages]", err);
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const body = await req.json();

    const content = String(body.content ?? "").trim();
    const role = String(body.role ?? "user").toLowerCase();
    const authorName = body.author_name ? String(body.author_name).trim() : null;

    if (!content) {
      return NextResponse.json({ error: "content wajib diisi" }, { status: 400 });
    }
    if (!["user", "admin"].includes(role)) {
      return NextResponse.json({ error: "role harus user atau admin" }, { status: 400 });
    }

    // insert pesan
    const ins = await pool.query(
      `INSERT INTO ticket_messages (ticket_id, role, author_name, content)
       VALUES ($1::uuid, $2, $3, $4)
       RETURNING id::text, role, author_name, content, created_at`,
      [id, role, authorName, content]
    );

    // update status ticket berdasarkan role
    // - user reply → open (atau waiting_reply kalau admin yang terakhir balas)
    // - admin reply → waiting_reply
    const newStatus = role === "admin" ? "waiting_reply" : "open";
    await pool.query(
      `UPDATE tickets
          SET status = CASE
                WHEN status IN ('resolved','closed') THEN $1
                WHEN $1 = 'open' THEN 'open'
                ELSE status
              END,
              resolved_at = CASE WHEN $1 = 'open' THEN NULL ELSE resolved_at END,
              auto_resolved = CASE WHEN $1 = 'open' THEN false ELSE auto_resolved END
        WHERE id = $2::uuid`,
      [newStatus, id]
    );

    return NextResponse.json({ ok: true, message: ins.rows[0], new_status: newStatus }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/tickets/[id]/messages]", err);
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}