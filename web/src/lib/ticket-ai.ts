import { pool } from "@/lib/db";
import { groqChat, extractJson } from "@/lib/groq";
import {
  TRIAGE_SYSTEM,
  REPLY_SYSTEM,
  type TriageResult,
  type ReplyResult,
  VALID_URGENCY,
  VALID_CATEGORY,
} from "@/lib/ticket-prompts";

type TicketBase = {
  id: string;
  title: string;
  description: string;
  reporter_name: string | null;
  device_id: string | null;
  device_name?: string | null;
  device_ip?: string | null;
  device_vendor?: string | null;
  urgency_ai?: string | null;
  category?: string | null;
  ai_reasoning?: string | null;
};

async function logAiTask(input: {
  taskType: string;
  status: string;
  summary: string;
  result: Record<string, unknown>;
  deviceId?: string | null;
  ticketId: string;
}) {
  try {
    await pool.query(
      `INSERT INTO ai_tasks (id, task_type, status, summary, result, device_id, ticket_id, started_at, completed_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4::jsonb, $5, $6, now(), now())`,
      [
        input.taskType,
        input.status,
        input.summary.slice(0, 500),
        JSON.stringify(input.result),
        input.deviceId ?? null,
        input.ticketId,
      ]
    );
  } catch (e) {
    console.warn("[ticket-ai] logAiTask failed:", e);
  }
}

export async function runAiTriage(ticket: TicketBase): Promise<{
  urgency: "critical" | "high" | "medium" | "low";
  category: string;
  confidence: number;
  reasoning: string;
}> {
  const userPrompt = [
    `Judul tiket: ${ticket.title}`,
    `Deskripsi: ${ticket.description}`,
    ticket.reporter_name ? `Pelapor: ${ticket.reporter_name}` : "",
    ticket.device_name
      ? `Perangkat terkait: ${ticket.device_name} (${ticket.device_ip ?? "-"}, ${ticket.device_vendor ?? "-"})`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const raw = await groqChat({ system: TRIAGE_SYSTEM, user: userPrompt, temperature: 0.1 });
  const parsed = extractJson<TriageResult>(raw);

  const urgency = VALID_URGENCY.includes(parsed.urgency) ? parsed.urgency : "medium";
  const category = VALID_CATEGORY.includes(parsed.category as (typeof VALID_CATEGORY)[number])
    ? parsed.category
    : "other";
  const confidence = Math.max(0, Math.min(1, Number(parsed.confidence) || 0));
  const reasoning = String(parsed.reasoning ?? "").slice(0, 1000);

  return { urgency, category, confidence, reasoning };
}

export async function runAiReply(ticket: TicketBase & {
  urgency_ai?: string | null;
  category?: string | null;
  ai_reasoning?: string | null;
}): Promise<{ reply: string; nextSteps: string[] }> {
  const userPrompt = [
    `Judul: ${ticket.title}`,
    `Deskripsi: ${ticket.description}`,
    ticket.reporter_name ? `Pelapor: ${ticket.reporter_name}` : "",
    ticket.urgency_ai ? `Urgency (AI): ${ticket.urgency_ai}` : "",
    ticket.category ? `Kategori: ${ticket.category}` : "",
    ticket.ai_reasoning ? `Analisa AI: ${ticket.ai_reasoning}` : "",
    ticket.device_name ? `Device terkait: ${ticket.device_name} (${ticket.device_vendor ?? "-"})` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const raw = await groqChat({ system: REPLY_SYSTEM, user: userPrompt, temperature: 0.3 });
  const parsed = extractJson<ReplyResult>(raw);
  const reply = String(parsed.reply ?? "").trim();
  if (!reply) throw new Error("Reply kosong dari AI");
  return {
    reply,
    nextSteps: Array.isArray(parsed.next_steps) ? parsed.next_steps.slice(0, 5).map(String) : [],
  };
}

/**
 * Full auto-flow setelah ticket dibuat:
 * 1. Triage AI
 * 2. medium/low → auto-reply + auto-resolved (bekas tercatat)
 * 3. high/critical → escalate ke human (needs_review)
 */
export async function autoProcessNewTicket(ticketId: string): Promise<{
  ok: boolean;
  urgency?: string;
  autoResolved?: boolean;
  escalated?: boolean;
  error?: string;
}> {
  try {
    const tRes = await pool.query(
      `SELECT t.id, t.title, t.description, t.reporter_name, t.device_id::text,
              d.name AS device_name, d.ip AS device_ip, d.vendor AS device_vendor
         FROM tickets t
         LEFT JOIN devices d ON d.id = t.device_id
        WHERE t.id = $1`,
      [ticketId]
    );
    if (tRes.rowCount === 0) return { ok: false, error: "Ticket not found" };
    const t = tRes.rows[0] as TicketBase;

    // 1) Triage
    const triage = await runAiTriage(t);

    await logAiTask({
      taskType: "ticket_triage",
      status: "completed",
      summary: `AI triage: ${triage.urgency}/${triage.category} (${Math.round(triage.confidence * 100)}%) — ${t.title}`,
      result: { urgency: triage.urgency, category: triage.category, confidence: triage.confidence, reasoning: triage.reasoning },
      deviceId: t.device_id,
      ticketId,
    });

    const autoResolve = triage.urgency === "medium" || triage.urgency === "low";

    if (autoResolve) {
      // 2a) Auto-reply + solve
      const rep = await runAiReply({
        ...t,
        urgency_ai: triage.urgency,
        category: triage.category,
        ai_reasoning: triage.reasoning,
      });

      await pool.query(
        `UPDATE tickets
            SET urgency_ai = $1,
                urgency_final = $1,
                category = $2,
                confidence = $3,
                ai_reasoning = $4,
                ai_reply = $5,
                replied_at = now(),
                resolved_at = now(),
                status = 'resolved',
                auto_resolved = true,
                reference_id = COALESCE(reference_id, 'TKT-' || UPPER(SUBSTRING(id::text, 1, 8)))
          WHERE id = $6`,
        [triage.urgency, triage.category, triage.confidence, triage.reasoning, rep.reply, ticketId]
      );

      await logAiTask({
        taskType: "ticket_auto_reply",
        status: "success",
        summary: `AI auto-replied & resolved (${triage.urgency}) — ${t.title}`,
        result: {
          urgency: triage.urgency,
          category: triage.category,
          reply: rep.reply,
          next_steps: rep.nextSteps,
          auto_resolved: true,
        },
        deviceId: t.device_id,
        ticketId,
      });

      return { ok: true, urgency: triage.urgency, autoResolved: true };
    }

    // 2b) High / Critical → escalate ke human
    await pool.query(
      `UPDATE tickets
          SET urgency_ai = $1,
              category = $2,
              confidence = $3,
              ai_reasoning = $4,
              status = 'needs_review',
              auto_resolved = false,
              reference_id = COALESCE(reference_id, 'TKT-' || UPPER(SUBSTRING(id::text, 1, 8)))
        WHERE id = $5`,
      [triage.urgency, triage.category, triage.confidence, triage.reasoning, ticketId]
    );

    await logAiTask({
      taskType: "ticket_escalated",
      status: "escalated",
      summary: `AI escalated to human (${triage.urgency}) — ${t.title}`,
      result: {
        urgency: triage.urgency,
        category: triage.category,
        confidence: triage.confidence,
        reasoning: triage.reasoning,
        escalated_to_human: true,
      },
      deviceId: t.device_id,
      ticketId,
    });

    return { ok: true, urgency: triage.urgency, escalated: true };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "AI processing failed";
    try {
      await pool.query(
        `UPDATE tickets
            SET status = CASE WHEN status = 'open' THEN 'needs_review' ELSE status END,
                ai_reasoning = COALESCE(ai_reasoning, $1)
          WHERE id = $2`,
        [`AI error: ${msg}`.slice(0, 1000), ticketId]
      );
      await logAiTask({
        taskType: "ticket_triage",
        status: "failed",
        summary: `AI triage failed: ${msg}`.slice(0, 500),
        result: { error: msg },
        ticketId,
      });
    } catch {}
    return { ok: false, error: msg };
  }
}