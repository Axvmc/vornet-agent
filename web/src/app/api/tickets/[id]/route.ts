import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

const ALLOWED_STATUS = new Set([
  "open",
  "needs_review",
  "in_progress",
  "waiting_reply",
  "resolved",
  "closed",
]);

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;

    const ticketRes = await pool.query(
      `SELECT t.*, to_jsonb(d) AS device_json
       FROM tickets t
       LEFT JOIN devices d ON d.id = t.device_id
       WHERE t.id = $1::uuid`,
      [id]
    );

    if (ticketRes.rowCount === 0) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    const row = ticketRes.rows[0] as Record<string, unknown>;
    const dev =
      row.device_json && typeof row.device_json === "object"
        ? (row.device_json as Record<string, unknown>)
        : null;

    const ticket = {
      ...row,
      device_hostname: dev?.hostname ?? dev?.name ?? null,
      device_ip: dev?.ip_address ?? dev?.ip ?? dev?.mgmt_ip ?? null,
      device_vendor: dev?.vendor ?? null,
    };
    delete (ticket as Record<string, unknown>).device_json;

    // FIX: ai_tasks pakai started_at, bukan created_at
    let aiTrace: unknown[] = [];
    try {
      const tasksRes = await pool.query(
        `SELECT * FROM ai_tasks
          WHERE ticket_id = $1::uuid
          ORDER BY started_at DESC NULLS LAST
          LIMIT 20`,
        [id]
      );
      aiTrace = tasksRes.rows;
    } catch {
      aiTrace = [];
    }

    return NextResponse.json({
      ticket,
      ai_trace: aiTrace,
      ai_tasks: aiTrace,
    });
  } catch (err) {
    console.error("[GET /api/tickets/[id]]", err);
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const body = await req.json();

    const updates: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (typeof body.status === "string") {
      if (!ALLOWED_STATUS.has(body.status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      updates.push(`status = $${idx++}`);
      values.push(body.status);

      if (body.status === "resolved" || body.status === "closed") {
        updates.push(`resolved_at = COALESCE(resolved_at, NOW())`);
      }
    }

    if (typeof body.urgency_final === "string") {
      updates.push(`urgency_final = $${idx++}`);
      values.push(body.urgency_final);
    }

    if (typeof body.ai_reply === "string") {
      updates.push(`ai_reply = $${idx++}`, `replied_at = NOW()`);
      values.push(body.ai_reply);

      const source = body.reply_source === "ai" ? "ai" : "human";
      updates.push(`reply_source = $${idx++}`);
      values.push(source);
    }

    if (updates.length === 0) {
      return NextResponse.json(
        { error: "No valid fields to update" },
        { status: 400 }
      );
    }

    values.push(id);
    const res = await pool.query(
      `UPDATE tickets SET ${updates.join(", ")} WHERE id = $${idx}::uuid RETURNING *`,
      values
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    return NextResponse.json({ ticket: res.rows[0] });
  } catch (err) {
    console.error("[PATCH /api/tickets/[id]]", err);
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const res = await pool.query(
      `DELETE FROM tickets WHERE id = $1::uuid RETURNING id`,
      [id]
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id: res.rows[0].id });
  } catch (err) {
    console.error("[DELETE /api/tickets/[id]]", err);
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}