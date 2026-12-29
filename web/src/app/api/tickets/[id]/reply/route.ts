import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { runAiReply } from "@/lib/ticket-ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  let body: { action?: "generate" | "send"; text?: string; source?: "ai" | "human" } = {};
  try {
    body = await req.json();
  } catch {}

  const action = body.action ?? "generate";

  try {
    if (action === "generate") {
      const tRes = await pool.query(
        `SELECT t.id, t.title, t.description, t.reporter_name,
                t.urgency_ai, t.category, t.ai_reasoning, t.device_id::text,
                d.name AS device_name, d.vendor AS device_vendor
           FROM tickets t
           LEFT JOIN devices d ON d.id = t.device_id
          WHERE t.id = $1::uuid`,
        [id]
      );
      if (tRes.rowCount === 0) {
        return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
      }
      const t = tRes.rows[0];

      const rep = await runAiReply(t);

      await pool.query(
        `UPDATE tickets SET ai_reply = $1, reply_source = 'ai' WHERE id = $2::uuid`,
        [rep.reply, id]
      );

      await pool.query(
        `INSERT INTO ai_tasks (id, task_type, status, summary, result, device_id, ticket_id, started_at, completed_at)
         VALUES (gen_random_uuid(), 'ticket_reply_draft', 'completed', $1, $2::jsonb, $3, $4::uuid, now(), now())`,
        [
          `AI generated reply draft — ${t.title}`.slice(0, 500),
          JSON.stringify({ reply: rep.reply, next_steps: rep.nextSteps }),
          t.device_id,
          id,
        ]
      );

      return NextResponse.json({
        ok: true,
        ai_reply: rep.reply,
        next_steps: rep.nextSteps,
      });
    }

    if (action === "send") {
      const finalText = (body.text ?? "").trim();
      const source = body.source === "ai" ? "ai" : "human";

      if (finalText) {
        await pool.query(
          `UPDATE tickets SET ai_reply = $1, reply_source = $2 WHERE id = $3::uuid`,
          [finalText, source, id]
        );
      } else {
        await pool.query(
          `UPDATE tickets SET reply_source = $1 WHERE id = $2::uuid`,
          [source, id]
        );
      }

      await pool.query(
        `UPDATE tickets
            SET status = CASE WHEN status IN ('resolved','closed') THEN status ELSE 'waiting_reply' END,
                replied_at = now()
          WHERE id = $1::uuid`,
        [id]
      );

      await pool.query(
        `INSERT INTO ai_tasks (id, task_type, status, summary, result, ticket_id, started_at, completed_at)
         VALUES (gen_random_uuid(), 'ticket_reply_sent', 'success', $1, $2::jsonb, $3::uuid, now(), now())`,
        [
          `${source === "ai" ? "AI" : "Human"} reply sent — ticket ${id.slice(0, 8)}`.slice(0, 500),
          JSON.stringify({ replied: true, source }),
          id,
        ]
      );

      return NextResponse.json({ ok: true, sent: true, source });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    console.error("[api/tickets/:id/reply] error:", err);
    const msg = err instanceof Error ? err.message : "Reply gagal";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}