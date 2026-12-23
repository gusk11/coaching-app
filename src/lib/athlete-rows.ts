// Server-side shaping and write checks for rows of the athletes table.
import { hashPin } from "@/lib/pin-hash";

type Row = Record<string, unknown>;

const LIST_OMIT = [
  "training_logs", "calorie_tracker_days", "exercise_variants",
  "training_plan", "training_plans", "meal_plans", "supplement_plan", "supplement_plans",
];

/** Removes what must never leave the server; athletes additionally lose coach-only data. */
export function sanitizeRow(row: Row, isCoach: boolean): Row {
  const out = { ...row };
  delete out.pin;
  if (isCoach) return out;
  delete out.coach_note;
  delete out.notes;
  delete out.check_in_done;
  const season = out.season_plan as { visibleToAthlete?: boolean; phases?: Row[] } | null | undefined;
  out.season_plan = season?.visibleToAthlete
    ? { ...season, phases: (season.phases ?? []).map((p) => ({ ...p, coachNote: undefined })) }
    : null;
  return out;
}

export function toListRow(row: Row): Row {
  const out = sanitizeRow(row, true);
  for (const key of LIST_OMIT) delete out[key];
  return out;
}

/** Client input is always hashed; an empty or missing PIN leaves the stored one untouched. */
export async function applyPin(row: Row): Promise<void> {
  if (typeof row.pin === "string" && row.pin.trim()) row.pin = await hashPin(row.pin);
  else delete row.pin;
}

export function normalizeEmail(email: unknown): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

// ─── Athlete writes ───────────────────────────────────────────────────────────

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** Plan contents without activation state and exercise order. */
function planContent(plan: unknown): string {
  if (!plan || typeof plan !== "object") return canonical(plan);
  const rest = { ...(plan as Row) };
  delete rest.isActive;
  if (Array.isArray(rest.days)) {
    rest.days = rest.days.map((d: Row) =>
      Array.isArray(d?.exercises)
        ? { ...d, exercises: d.exercises.map(canonical).sort() }
        : d
    );
  }
  return canonical(rest);
}

const planId = (p: unknown) => String((p as { id?: unknown } | null)?.id);

function sameList(next: unknown, stored: unknown[], known: Set<string>): boolean {
  return (
    Array.isArray(next) &&
    canonical(next.map(planId).sort()) === canonical(stored.map(planId).sort()) &&
    next.every((p) => known.has(planContent(p)))
  );
}

const PLAN_GROUPS = [
  { single: "training_plan", list: "training_plans" },
  { single: "supplement_plan", list: "supplement_plans" },
  { single: null, list: "meal_plans" },
] as const;

/** Without edit permission only activation and order of existing plans may change. */
export function changesPlanContent(update: Row, stored: Row): boolean {
  return PLAN_GROUPS.some(({ single, list }) => {
    const legacy = single ? stored[single] : null;
    const column = (stored[list] as unknown[] | null) ?? [];
    const plans = column.length ? column : legacy ? [legacy] : [];
    const known = new Set([...plans, ...(legacy ? [legacy] : [])].map(planContent));
    if (single && single in update) {
      const next = update[single];
      if (next ? !known.has(planContent(next)) : !!legacy) return true;
    }
    return list in update && !sameList(update[list], plans, known);
  });
}

/** An athlete may add requests as "pending" but never change a status. */
export function changesRequestStatus(next: unknown, stored: unknown): boolean {
  if (!Array.isArray(next)) return true;
  const before = new Map(
    ((stored as Row[] | null) ?? []).map((r) => [r.id, r.status])
  );
  return next.some((r: Row) => !r || r.status !== (before.get(r.id) ?? "pending"));
}
