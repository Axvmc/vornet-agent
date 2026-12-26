// app/api/devices/[id]/ssh/route.ts — exec command ke device (real SSH / simulasi)
import { NextResponse } from "next/server";
import fs from "node:fs";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

const BLOCKED = ["reload", "reboot", "erase", "format", "factory-reset"];

function simExec(device: any, interfaces: any[], command: string): string {
  const cmd = command.trim();
  if (!cmd) return "";
  if (BLOCKED.some((b) => cmd.toLowerCase().includes(b))) {
    return "% error: command blocked by security policy\n";
  }
  if (cmd === "help" || cmd === "?") {
    return [
      "── Simulated CLI ────────────────────────────",
      "  help",
      "  /interface print        · show ip interface brief",
      "  /export compact         · show running-config",
      "  /system identity print",
      "  ping <ip>",
      "  clear",
      "─────────────────────────────────────────────",
    ].join("\n");
  }
  if (cmd.startsWith("/interface print") || cmd === "show ip interface brief") {
    if (!interfaces.length) return "(no interfaces)";
    return interfaces.map((r) =>
      `${String(r.name).padEnd(10)} status=${String(r.status).padEnd(4)} mode=${String(r.mode).padEnd(6)} ` +
      `util=${String(r.tx_utilization ?? 0).padStart(3)}% rx_err=${r.rx_errors}`
    ).join("\n");
  }
  if (cmd.startsWith("/export") || cmd === "show running-config") return device.live_config || "# empty config";
  if (cmd.startsWith("/system identity print")) return `name: ${device.name}\nvendor: ${device.vendor}\nip: ${device.ip}`;
  if (cmd.startsWith("ping ")) {
    const target = cmd.split(/\s+/)[1] || "0.0.0.0";
    return `PING ${target} (32 bytes): 4 transmitted, 4 received, 0% loss (simulated)`;
  }
  if (cmd === "clear") return "\x1b[2J\x1b[H";
  if (cmd.includes("qos") || cmd.includes("hostname") || cmd.includes("/interface ethernet set")) {
    return `% (simulated) accepted: ${cmd}`;
  }
  return `% bad command name ${cmd} (simulated)\n`;
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const { command } = await req.json();
    if (!command || typeof command !== "string") {
      return NextResponse.json({ error: "command wajib diisi" }, { status: 400 });
    }
    if (BLOCKED.some((b) => command.toLowerCase().includes(b))) {
      return NextResponse.json({ error: "Command diblokir oleh kebijakan keamanan." }, { status: 403 });
    }

    const { rows } = await pool.query(
      `SELECT id::text, name, ip, vendor, ssh_host, ssh_port, ssh_user, live_config
       FROM devices WHERE id=$1`, [id]
    );
    if (!rows.length) return NextResponse.json({ error: "Device tidak ditemukan" }, { status: 404 });
    const device = rows[0];

    const ifaces = await pool.query(
      `SELECT name, status, COALESCE(mode,'access') AS mode, rx_errors, tx_utilization
       FROM interfaces WHERE device_id=$1 ORDER BY name`, [id]
    );
    const interfaces = ifaces.rows;

    const useRealSsh =
      !!device.ssh_host &&
      process.env.DEMO_MODE !== "true" &&
      (process.env.NETWORK_DRIVER || "sim").toLowerCase() === "ssh";

    let output = "";
    if (useRealSsh) {
      try {
        const { Client } = await import("ssh2");
        const conn = new Client();
        output = await new Promise<string>((resolve, reject) => {
          conn.on("ready", () => {
            conn.exec(command, (err, stream) => {
              if (err) return reject(err);
              let data = "";
              stream.on("data", (chunk: Buffer) => (data += chunk.toString()))
                    .on("close", () => { conn.end(); resolve(data); });
              stream.stderr.on("data", (c: Buffer) => (data += c.toString()));
            });
          }).on("error", reject).connect({
            host: device.ssh_host,
            port: device.ssh_port || 22,
            username: device.ssh_user || "vornet",
            privateKey: process.env.SSH_KEY_PATH && fs.existsSync(process.env.SSH_KEY_PATH)
              ? fs.readFileSync(process.env.SSH_KEY_PATH) : undefined,
            password: process.env.SSH_PASSWORD || undefined,
            readyTimeout: 10_000,
          });
        });
      } catch (e: any) {
        output = `% SSH error: ${e.message}\n`;
      }
    } else {
      output = simExec(device, interfaces, command);
    }

    pool.query(
      `INSERT INTO ai_tasks (task_type, status, summary, result, completed_at)
       VALUES ('human_terminal','completed',$1,$2::jsonb, now())`,
      [`human -> ${device.name}`, JSON.stringify({ command, mode: useRealSsh ? "ssh" : "sim" })]
    ).catch(() => {});

    return NextResponse.json({ output, mode: useRealSsh ? "ssh" : "sim" });
  } catch (e: any) {
    console.error("POST /api/devices/[id]/ssh error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}