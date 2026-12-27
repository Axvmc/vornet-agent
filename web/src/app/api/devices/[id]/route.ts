import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const res = await pool.query(
      "DELETE FROM devices WHERE id=$1 RETURNING id::text, name",
      [id]
    );
    if (!res.rowCount) {
      return NextResponse.json({ error: "Device tidak ditemukan" }, { status: 404 });
    }

    await pool.query(
      `INSERT INTO ai_tasks (task_type, status, summary, result, completed_at)
       VALUES ('device_deleted','completed',$1,$2::jsonb, now())`,
      [
        `human -> ${res.rows[0].name}`,
        JSON.stringify({ actor: "human", device_id: id, name: res.rows[0].name }),
      ]
    ).catch(() => {});

    return NextResponse.json({ ok: true, deleted: res.rows[0] });
  } catch (e: any) {
    console.error("DELETE /api/devices/[id] error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}