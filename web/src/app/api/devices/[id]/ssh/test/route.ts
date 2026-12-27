import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { sshTest, testCommandForVendor } from "@/lib/ssh-test";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  ssh_host?: string;
  ssh_port?: number;
  ssh_user?: string;
  ssh_password?: string;
};

type Ctx = { params: Promise<{ id: string }> };

function getIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const ip = getIp(req);

  // Rate limit: 10 test / menit per IP (anti brute-force password)
  const rl = checkRateLimit(`ssh-test:${ip}`, { limit: 10, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Terlalu banyak percobaan. Coba lagi sebentar." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)) },
      }
    );
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const devRes = await pool.query<{ vendor: string; ip: string }>(
    "SELECT vendor, ip FROM devices WHERE id = $1",
    [id]
  );
  if (devRes.rowCount === 0) {
    return NextResponse.json({ ok: false, error: "Device not found" }, { status: 404 });
  }
  const device = devRes.rows[0];

  const host = (body.ssh_host ?? device.ip ?? "").trim();
  const port = Number(body.ssh_port ?? 22);
  const user = (body.ssh_user ?? "").trim();
  const password = body.ssh_password ?? "";

  if (!host || !user) {
    return NextResponse.json(
      { ok: false, error: "ssh_host & ssh_user wajib diisi" },
      { status: 400 }
    );
  }

  const command = testCommandForVendor(device.vendor);
  const result = await sshTest({ host, port, user, password, command });

  await pool.query(
    `UPDATE devices
        SET ssh_last_test_at = now(),
            ssh_last_test_ok = $1,
            ssh_last_error = $2
      WHERE id = $3`,
    [result.ok, result.ok ? null : (result.error || "unknown").slice(0, 500), id]
  );

  return NextResponse.json({
    ok: result.ok,
    output: result.output,
    error: result.error,
    durationMs: result.durationMs,
    command,
    target: `${user}@${host}:${port}`,
  });
}