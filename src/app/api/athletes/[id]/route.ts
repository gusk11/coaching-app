import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { getRequestAuth, UNAUTHORIZED, FORBIDDEN } from "@/lib/route-auth";
import {
  applyPin,
  changesPlanContent,
  changesRequestStatus,
  normalizeEmail,
  sanitizeRow,
} from "@/lib/athlete-rows";

// Columns an athlete is allowed to write on their own row.
// Coach can write any column.
const ATHLETE_WRITABLE = new Set([
  "daily_check_ins", "weekly_check_ins", "training_logs", "calorie_tracker_days",
  "profile", "current_weight", "exercise_variants", "plan_change_requests",
  "name", "email", "pin", "avatar_initials", "onboarding_completed",
  "start_weight", "target_weight", "goal_type", "goal_text", "check_in_day",
  "start_date", "competition_date", "ziel_beschreibung", "experience_level",
  "training_history", "injuries", "special_notes", "tracking_device",
  "tracking_device_custom", "street", "zip_code", "city", "updated_at",
  // Plan columns: without planBearbeitungErlaubt only activation/order may change
  "training_plan", "training_plans", "supplement_plan", "supplement_plans", "meal_plans",
]);

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { isCoach, athleteId } = await getRequestAuth(req);
  if (!isCoach && athleteId !== id) return UNAUTHORIZED();

  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase.from("athletes").select("*").eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json((data ?? []).map((r) => sanitizeRow(r, isCoach)));
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { isCoach, athleteId } = await getRequestAuth(req);
  if (!isCoach && athleteId !== id) return FORBIDDEN();

  const body = await req.json().catch(() => null);
  // Accept both { row: {...} } and plain object for flexibility
  const input = body?.row ?? body;
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const row: Record<string, unknown> = { ...input };

  if (!isCoach) {
    const forbidden = Object.keys(row).filter((c) => !ATHLETE_WRITABLE.has(c));
    if (forbidden.length > 0) {
      return NextResponse.json(
        { error: `Forbidden fields: ${forbidden.join(", ")}` },
        { status: 403 }
      );
    }
  }

  const supabase = createSupabaseAdmin();

  if (!isCoach) {
    const { data: stored, error } = await supabase
      .from("athletes")
      .select("plan_bearbeitung_erlaubt, plan_change_requests, training_plan, training_plans, meal_plans, supplement_plan, supplement_plans")
      .eq("id", id)
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!stored) return FORBIDDEN();
    if (!stored.plan_bearbeitung_erlaubt && changesPlanContent(row, stored)) {
      return NextResponse.json({ error: "Pläne dürfen nicht geändert werden." }, { status: 403 });
    }
    if ("plan_change_requests" in row && changesRequestStatus(row.plan_change_requests, stored.plan_change_requests)) {
      return NextResponse.json({ error: "Der Status einer Anfrage darf nicht geändert werden." }, { status: 403 });
    }
  }

  const email = normalizeEmail(row.email);
  if (email) {
    const { data: all, error } = await supabase.from("athletes").select("id, email");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const own = (all ?? []).find((a) => a.id === id);
    // Only a change is checked, so existing data can still be saved.
    if (normalizeEmail(own?.email) !== email && (all ?? []).some((a) => a.id !== id && normalizeEmail(a.email) === email)) {
      return NextResponse.json({ error: "E-Mail-Adresse bereits vergeben." }, { status: 409 });
    }
  }

  if ("pin" in row) await applyPin(row);

  const { data, error } = await supabase.from("athletes").update(row).eq("id", id).select("*");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json((data ?? []).map((r) => sanitizeRow(r, isCoach)));
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { isCoach } = await getRequestAuth(req);
  if (!isCoach) return FORBIDDEN();

  const supabase = createSupabaseAdmin();
  const { error } = await supabase.from("athletes").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
