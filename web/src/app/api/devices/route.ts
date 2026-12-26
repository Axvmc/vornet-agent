// app/api/devices/route.ts — list & tambah perangkat (Neon)
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const devices = await pool.query(
      `SELECT id::text, name, ip, vendor, site, status,
              ssh_host, ssh_port, ssh_user, device_type, last_seen_at
       FROM devices ORDER BY name`
    );
    const interfaces = await pool.query(
      `SELECT i.id, i.device_id::text, d.name AS device_name,
              i.name AS port, i.status,
              COALESCE(i.mode,'access') AS mode,
              i.description, i.rx_errors,
              i.tx_utilization AS util,
              COALESCE(i.speed,'1G') AS speed
       FROM interfaces i
       JOIN devices d ON d.id = i.device_id
       ORDER BY d.name, i.name`
    );
    return NextResponse.json({
      devices: devices.rows,
      interfaces: interfaces.rows,
    });
  } catch (e: any) {
    console.error("GET /api/devices error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      name, ip, vendor, site = "-", device_type = "router",
      ssh_host = null, ssh_port = 22, ssh_user = null,
    } = body || {};

    if (!name || !ip || !vendor) {
      return NextResponse.json({ error: "name, ip, vendor wajib diisi" }, { status: 400 });
    }

    const dup = await pool.query("SELECT 1 FROM devices WHERE name=$1", [name]);
    if (dup.rowCount && dup.rowCount > 0) {
      return NextResponse.json({ error: `Device dengan nama "${name}" sudah ada.` }, { status: 409 });
    }

    const insertDevice = await pool.query(
      `INSERT INTO devices
       (name, ip, vendor, site, device_type, ssh_host, ssh_port, ssh_user, status, live_config)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9)
       RETURNING id::text, name, ip, vendor, site, device_type, ssh_host, ssh_port, ssh_user, status`,
      [name, ip, vendor, site, device_type, ssh_host || null, Number(ssh_port) || 22, ssh_user || null,
       `hostname ${name}\n! initial config (auto-generated)\n`]
    );
    const dev = insertDevice.rows[0];

    await pool.query(
      `INSERT INTO interfaces (device_id, name, status, rx_errors, tx_utilization, description, mode, speed)
       VALUES ($1,'Gi0/0','up',0,10,'Uplink (auto-seed)','trunk','1G')`,
      [dev.id]
    );

    await pool.query(
      `INSERT INTO ai_tasks (task_type, status, summary, result, completed_at)
       VALUES ('device_added','completed',$1,$2::jsonb, now())`,
      [`human -> ${dev.name}`, JSON.stringify({ actor: "human", device: dev })]
    ).catch(() => {});

    return NextResponse.json({ device: dev }, { status: 201 });
  } catch (e: any) {
    console.error("POST /api/devices error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}