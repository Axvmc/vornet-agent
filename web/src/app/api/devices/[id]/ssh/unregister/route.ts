import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  await pool.query(
    `UPDATE devices
        SET ssh_password = null,
            ssh_registered = false,
            ssh_registered_at = null
      WHERE id = $1`,
    [id]
  );
  return NextResponse.json({ ok: true, device_id: id, ssh_registered: false });
}