import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { createAthleteSessionToken, ATHLETE_SESSION_COOKIE } from "@/lib/athlete-auth";
import { hashPin } from "@/lib/pin-hash";
import { findOnboardingCode, stripPin } from "@/lib/onboarding-code";
import { clientIp, hitRateLimit, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit";
import { normalizeEmail } from "@/lib/athlete-rows";
import { todayISO } from "@/lib/utils";

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .slice(0, 2)
    .join("");
}

async function nextAthleteNumber(supabase: ReturnType<typeof createSupabaseAdmin>): Promise<string> {
  const { data } = await supabase.from("athletes").select("athlete_number");
  const max = (data ?? []).reduce((acc, row) => {
    const n = parseInt(row.athlete_number ?? "0", 10);
    return isNaN(n) ? acc : Math.max(acc, n);
  }, 0);
  return String(max + 1).padStart(4, "0");
}

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Ungültige Anfrage.");

  const supabase = createSupabaseAdmin();
  const attempt = await hitRateLimit(supabase, [`register:ip:${clientIp(req)}`]);
  if (attempt.limited) return fail(RATE_LIMIT_MESSAGE, 429);
  // Only code and e-mail guesses count as failed attempts.
  const reject = async (error: string, status = 400) => {
    await attempt.release();
    return fail(error, status);
  };

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 100) return reject("Bitte gib deinen vollständigen Namen ein.");
  if (typeof body.pin !== "string" || body.pin.length < 4 || body.pin.length > 64) {
    return reject("Die PIN muss zwischen 4 und 64 Zeichen lang sein.");
  }
  const email = normalizeEmail(body.email);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return reject("Bitte gib eine gültige E-Mail-Adresse ein.");
  }

  const invalidCode = "Dieser Code ist ungültig oder wurde bereits verwendet. Bitte kontaktiere deinen Coach.";
  const { row: codeRow, error: codeError } = await findOnboardingCode(supabase, body.code);
  if (codeError) return reject(codeError.message, 500);
  if (!codeRow) return fail(invalidCode);

  const { data: others, error: emailError } = await supabase.from("athletes").select("email");
  if (emailError) return reject(emailError.message, 500);
  if ((others ?? []).some((o) => normalizeEmail(o.email) === email)) {
    return fail("E-Mail-Adresse bereits registriert.", 409);
  }

  const athleteNumber = await nextAthleteNumber(supabase);
  const hashedPin = await hashPin(body.pin);
  const today = todayISO();
  const id = `athlete-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const profileWithLegal = {
    ...(body.profile ?? {}),
    personal: { email, birthDate: body.birthDate || undefined },
    ...(body.legalConsent ? { __lc: body.legalConsent } : {}),
    __ns: true,
  };

  const row = {
    id,
    name,
    email,
    pin: hashedPin,
    athlete_number: athleteNumber,
    avatar_initials: getInitials(name),
    onboarding_completed: true,
    profile: profileWithLegal,
    start_weight: body.currentWeight ?? 0,
    current_weight: body.currentWeight ?? 0,
    target_weight: body.targetWeight ?? body.currentWeight ?? 0,
    goal_type: body.goalType ?? "maintenance",
    goal_text: body.goalText ?? null,
    check_in_day: body.checkInDay ?? 1,
    start_date: today,
    experience_level: body.experienceLevel ?? null,
    injuries: body.injuries ?? null,
    training_history: body.trainingHistory ?? null,
    street: body.street ?? null,
    zip_code: body.zipCode ?? null,
    city: body.city ?? null,
    daily_check_config: body.dailyCheckConfig ?? null,
    coach_note: "",
    visible_note: "",
    daily_check_ins: [],
    weekly_check_ins: [],
    weekly_adjustments: [],
    training_logs: [],
    calorie_tracker_days: [],
    meal_plans: [],
    notes: [],
    joined_at: today,
    plan_bearbeitung_erlaubt: false,
    plan_change_requests: [],
    exercise_variants: [],
  };

  // Consume the code first so that it can only be used once.
  const { data: consumed, error: consumeError } = await supabase
    .from("onboarding_codes")
    .delete()
    .eq("id", codeRow.id)
    .select("*");
  if (consumeError) return reject(consumeError.message, 500);
  if (!consumed?.length) return fail(invalidCode);

  const { error } = await supabase.from("athletes").insert(row);
  if (error) {
    await supabase.from("onboarding_codes").insert({ ...consumed[0], draft: stripPin(consumed[0].draft) });
    return reject(error.message, 500);
  }
  await attempt.release();

  const token = await createAthleteSessionToken(id);
  const res = NextResponse.json({ ok: true, athleteId: id });
  res.cookies.set(ATHLETE_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  });
  return res;
}
