import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { findOnboardingCode, normalizeCode, stripPin } from "@/lib/onboarding-code";
import { clientIp, hitRateLimit, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  // Public — called during registration flow before athlete session exists
  const { code } = await req.json().catch(() => ({}));
  if (typeof code !== "string" || !code.trim()) {
    return NextResponse.json({ valid: false }, { status: 400 });
  }

  const supabase = createSupabaseAdmin();
  const attempt = await hitRateLimit(supabase, [`validate-onboarding-code:ip:${clientIp(req)}`]);
  if (attempt.limited) {
    return NextResponse.json({ valid: false, error: RATE_LIMIT_MESSAGE }, { status: 429 });
  }
  if (!normalizeCode(code)) return NextResponse.json({ valid: false });

  // SELECT only — code is kept alive until registration completes (enables resume)
  const { row, error } = await findOnboardingCode(supabase, code);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!row) return NextResponse.json({ valid: false });
  await attempt.release();
  return NextResponse.json({
    valid: true,
    currentStep: row.current_step ?? 0,
    draft: stripPin(row.draft),
  });
}
