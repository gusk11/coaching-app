import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { findOnboardingCode, stripPin } from "@/lib/onboarding-code";

// Public — no athlete session exists yet during onboarding
export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.code || typeof body.step !== "number") {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const supabase = createSupabaseAdmin();
  const { row, error: findError } = await findOnboardingCode(supabase, body.code);
  if (findError) return NextResponse.json({ error: findError.message }, { status: 500 });
  if (row) {
    const { error } = await supabase
      .from("onboarding_codes")
      .update({ current_step: body.step, draft: stripPin(body.draft) })
      .eq("id", row.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
