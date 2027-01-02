import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_PROFILE = {
  full_name: "Admin Vornet",
  username: "adminvornet",
  email: "admin@vornet.id",
  birthday: "",
  role: "Administrator",
  status: "active",
  avatar_url: "",
};

const DEFAULT_PREFERENCES = {
  theme: "light",
  language: "en",
  timezone: "Asia/Jakarta",
  notifications: {
    email: true,
    network_alerts: true,
    ai_updates: true,
    system_updates: true,
  },
};

async function getContent(key: string) {
  try {
    const res = await pool.query(
      `SELECT value FROM site_content WHERE key = $1`,
      [key]
    );
    return res.rows[0]?.value ?? null;
  } catch {
    return null;
  }
}

async function setContent(key: string, value: unknown) {
  await pool.query(
    `INSERT INTO site_content (key, value)
     VALUES ($1, $2::jsonb)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [key, JSON.stringify(value)]
  );
}

export async function GET() {
  try {
    const [profileVal, prefsVal] = await Promise.all([
      getContent("admin_profile"),
      getContent("admin_preferences"),
    ]);

    return NextResponse.json({
      profile: { ...DEFAULT_PROFILE, ...(profileVal ?? {}) },
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...(prefsVal ?? {}),
        // normalize: language harus "en" (ID coming soon)
        language: (prefsVal?.language === "id" || !prefsVal?.language) ? "en" : prefsVal.language,
        timezone: "Asia/Jakarta",
      },
    });
  } catch (err) {
    console.error("[GET /api/settings]", err);
    return NextResponse.json({ error: "Gagal load settings" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.profile) {
      const current = (await getContent("admin_profile")) ?? {};
      const merged = { ...DEFAULT_PROFILE, ...current, ...body.profile };
      delete merged.role;
      delete merged.status;
      await setContent("admin_profile", merged);
    }

    if (body.preferences) {
      const current = (await getContent("admin_preferences")) ?? {};
      const merged = { ...DEFAULT_PREFERENCES, ...current, ...body.preferences };
      await setContent("admin_preferences", merged);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/settings]", err);
    return NextResponse.json({ error: "Gagal update settings" }, { status: 500 });
  }
}