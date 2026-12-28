import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { sshTest, testCommandForVendor } from "@/lib/ssh-test";
import { encryptPassword } from "@/lib/crypto";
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

  // Rate limit: 5 register / menit per IP
  const rl = checkRateLimit(`ssh-register:${ip}`, { limit: 5, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Terlalu banyak percobaan register. Coba lagi sebentar." },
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

  const devRes = await pool.query<{ ip: string; vendor: string }>(
    "SELECT ip, vendor FROM devices WHERE id = $1",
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

  // Re-test langsung (bukan HTTP self-fetch)
  const command = testCommandForVendor(device.vendor);
  const result = await sshTest({ host, port, user, password, command });

  if (!result.ok) {
    await pool.query(
      `UPDATE devices
          SET ssh_last_test_at = now(),
              ssh_last_test_ok = false,
              ssh_last_error = $1
        WHERE id = $2`,
      [(result.error || "unknown").slice(0, 500), id]
    );
    return NextResponse.json(
      { ok: false, error: result.error || "Test SSH gagal sebelum register" },
      { status: 400 }
    );
  }

  // Encrypt password sebelum simpan ke DB
  let encrypted = "";
  try {
    encrypted = encryptPassword(password);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "encrypt error";
    return NextResponse.json(
      { ok: false, error: `Encrypt gagal: ${msg}` },
      { status: 500 }
    );
  }

  await pool.query(
    `UPDATE devices
        SET ssh_host = $1,
            ssh_port = $2,
            ssh_user = $3,
            ssh_password = $4,
            ssh_registered = true,
            ssh_registered_at = now(),
            ssh_last_test_at = now(),
            ssh_last_test_ok = true,
            ssh_last_error = null,
            status = 'up',
            last_seen_at = now()
      WHERE id = $5`,
    [host, port, user, encrypted, id]
  );

  return NextResponse.json({
    ok: true,
    device_id: id,
    ssh_registered: true,
    ssh_host: host,
    ssh_port: port,
    ssh_user: user,
    test_output: result.output,
    test_duration_ms: result.durationMs,
  });
}