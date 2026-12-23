import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE } from "@/lib/coach-auth";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { clientIp, hitRateLimit, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const { password } = await req.json().catch(() => ({}));
  const expected = process.env.COACH_PASSWORD;

  const attempt = await hitRateLimit(createSupabaseAdmin(), [`coach-login:ip:${clientIp(req)}`]);
  if (attempt.limited) {
    return NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
  }

  if (!expected || typeof password !== "string" || password !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await attempt.release();

  const token = await createSessionToken();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  });
  return res;
}
