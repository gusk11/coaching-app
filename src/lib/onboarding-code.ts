import type { createSupabaseAdmin } from "@/lib/supabase-server";

const MAX_LENGTH = 64;

/** Comparison form of a code (case and outer blanks are ignored), or null if malformed. */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.trim();
  if (!code || code.length > MAX_LENGTH || /[\u0000-\u001f\u007f]/.test(code)) return null;
  return code.toUpperCase();
}

export function stripPin(draft: unknown): Record<string, unknown> | null {
  if (!draft || typeof draft !== "object" || Array.isArray(draft)) return null;
  const rest = { ...(draft as Record<string, unknown>) };
  delete rest.pin;
  delete rest.pinConfirm;
  return rest;
}

/** Exact match on the normalised code; no SQL patterns. */
export async function findOnboardingCode(
  supabase: ReturnType<typeof createSupabaseAdmin>,
  input: unknown
) {
  const wanted = normalizeCode(input);
  if (!wanted) return { row: null, error: null };
  const { data, error } = await supabase.from("onboarding_codes").select("*");
  const matches = (data ?? []).filter((r) => normalizeCode(r.code) === wanted);
  const row = matches.find((r) => r.code === (input as string).trim()) ?? matches[0] ?? null;
  return { row, error };
}
