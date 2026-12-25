import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));

  // MOCK — nanti ganti ke endpoint asli Lela
  if (email === "operator@vornet.id" && password === "rahasia") {
    return NextResponse.json({
      token: "mock-jwt-token",
      user: { id: "1", name: "Admin Vornet", role: "admin" },
    });
  }

  return NextResponse.json(
    { detail: "Invalid credentials" },
    { status: 401 }
  );
}