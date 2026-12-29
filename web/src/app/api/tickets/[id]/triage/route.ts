import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { autoProcessNewTicket } from '@/lib/ticket-ai';

export async function POST(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;

    const result = await autoProcessNewTicket(id);
    if (!result.ok) {
      const status = result.error === 'Ticket not found' ? 404 : 500;
      return NextResponse.json({ error: result.error ?? 'AI triage failed' }, { status });
    }

    const ticketRes = await pool.query(
      `SELECT * FROM tickets WHERE id = $1::uuid`,
      [id]
    );

    return NextResponse.json({
      ...result,
      ok: true,
      ticket: ticketRes.rows[0] ?? null,
    });
  } catch (err) {
    console.error('[POST /api/tickets/[id]/triage]', err);
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}