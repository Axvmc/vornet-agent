import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

function stripMarkdown(input: string): string {
  return input
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

function buildDraftReply(ticket: Record<string, unknown>): string {
  const title = stripMarkdown(String(ticket.title ?? 'Kendala Jaringan'));
  const reporter = stripMarkdown(String(ticket.reporter_name ?? 'Tim'));
  const category = stripMarkdown(String(ticket.category ?? 'network'));
  const urgency = stripMarkdown(String(ticket.urgency_final ?? ticket.urgency_ai ?? 'normal'));

  return [
    `Halo ${reporter},`,
    ``,
    `Terima kasih telah melaporkan kendala "${title}" (kategori: ${category}, urgensi: ${urgency}).`,
    ``,
    `Langkah pengecekan awal yang bisa langsung dicoba:`,
    `1. Cek apakah perangkat mendapatkan IP address dan gateway yang valid (ipconfig /all atau ip a).`,
    `2. Lakukan uji ping ke default gateway dan ke 8.8.8.8 untuk memastikan masalahnya ada di koneksi lokal/ISP atau DNS.`,
    `3. Jika masih belum terhubung, mohon infokan apakah kendala terjadi di semua user/perangkat atau hanya satu perangkat.`,
    ``,
    `Tim NOC sedang meninjau tiket ini dan akan segera memberikan pembaruan.`,
  ].join('\n');
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;

    const ticketRes = await pool.query(
      `SELECT * FROM tickets WHERE id = $1::uuid`,
      [id]
    );

    if (ticketRes.rowCount === 0) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    const ticket = ticketRes.rows[0] as Record<string, unknown>;
    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const manualReply =
      typeof body.reply === 'string' && body.reply.trim()
        ? stripMarkdown(body.reply.trim())
        : typeof body.ai_reply === 'string' && body.ai_reply.trim()
          ? stripMarkdown(body.ai_reply.trim())
          : null;

    const replyText = manualReply ?? buildDraftReply(ticket);

    const updateRes = await pool.query(
      `UPDATE tickets
       SET ai_reply = $1,
           replied_at = NOW(),
           status = CASE
             WHEN status IN ('open', 'needs_review') THEN 'waiting_reply'
             ELSE status
           END
       WHERE id = $2::uuid
       RETURNING *`,
      [replyText, id]
    );

    return NextResponse.json({
      ticket: updateRes.rows[0],
      reply: replyText,
      ai_reply: replyText,
    });
  } catch (err) {
    console.error('[POST /api/tickets/[id]/reply]', err);
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}