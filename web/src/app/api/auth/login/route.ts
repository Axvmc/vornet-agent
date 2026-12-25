import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));

  if (email === "operator@vornet.id" && password === "rahasia") {
    return NextResponse.json({
      token: "mock-token-" + Date.now(),
      name: "Operator VORNET",
      role: "operator",
    });
  }

  return NextResponse.json(
    { error: "Email atau password salah" },
    { status: 401 }
  );
}