import type { NextRequest } from "next/server";
import type { createSupabaseAdmin } from "@/lib/supabase-server";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
export const RATE_LIMIT_MESSAGE =
  "Zu viele Fehlversuche. Bitte warte 15 Minuten und versuche es erneut.";

export function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Counts the attempt up front (so parallel requests are counted too); call release()
 * when it turns out not to be a failure. Fails open if the table is missing or unreachable.
 */
export async function hitRateLimit(
  supabase: ReturnType<typeof createSupabaseAdmin>,
  keys: string[]
): Promise<{ limited: boolean; release: () => Promise<void> }> {
  let ids: number[] = [];
  const release = async () => {
    if (!ids.length) return;
    try {
      await supabase.from("login_attempts").delete().in("id", ids);
    } catch { /* fail open */ }
  };
  try {
    const trimmed = keys.map((k) => k.slice(0, 200));
    const inserted = await supabase
      .from("login_attempts")
      .insert(trimmed.map((key) => ({ key })))
      .select("id");
    if (inserted.error) return { limited: false, release };
    ids = (inserted.data ?? []).map((r) => r.id as number);

    const since = new Date(Date.now() - WINDOW_MS).toISOString();
    for (const key of trimmed) {
      const { count, error } = await supabase
        .from("login_attempts")
        .select("id", { count: "exact", head: true })
        .eq("key", key)
        .gte("created_at", since);
      if (!error && (count ?? 0) > MAX_ATTEMPTS) {
        // Blocked attempts do not extend the lock.
        await release();
        return { limited: true, release };
      }
    }
    // Drop outdated rows of these keys.
    await supabase.from("login_attempts").delete().in("key", trimmed).lt("created_at", since);
  } catch {
    return { limited: false, release };
  }
  return { limited: false, release };
}
