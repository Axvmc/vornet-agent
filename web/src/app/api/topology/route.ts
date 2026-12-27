import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const devices = await pool.query(`
      SELECT id::text, name, ip, vendor, site, status,
             COALESCE(device_type,'router') AS device_type
      FROM devices
      ORDER BY name
    `);

    // Relasi topologi: coba baca dari tabel links kalau ada,
    // kalau tidak ada, turunkan dari site yang sama (hierarkis sederhana).
    let links: { source: string; target: string }[] = [];

    try {
      const linkRows = await pool.query(`
        SELECT source_id::text AS source, target_id::text AS target
        FROM links
      `);
      links = linkRows.rows;
    } catch {
      // Tabel links belum ada → fallback: hubungkan semua device ke
      // device "core-router-01" (kalau ada) atau ke device pertama di site HQ.
      const list = devices.rows;
      const hub =
        list.find((d: any) => d.name.toLowerCase().includes("core")) ||
        list.find((d: any) => (d.site || "").toUpperCase() === "HQ") ||
        list[0];

      if (hub) {
        for (const d of list) {
          if (d.id !== hub.id) {
            links.push({ source: hub.id, target: d.id });
          }
        }
      }
    }

    return NextResponse.json({
      nodes: devices.rows,
      links,
    });
  } catch (e: any) {
    console.error("GET /api/topology error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}