import { Athlete, CalorieTrackerDay, DailyCheckIn, Meal, MealEntry, NutritionStatusType, WeekAnalysis } from "@/types";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Local calendar date (yyyy-mm-dd) of a Date. */
export function toLocalISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toLocalISODate(new Date());
}

/** Calendar arithmetic on yyyy-mm-dd strings (UTC noon, so DST cannot shift the day). */
export function addDays(iso: string, days: number): string {
  const d = new Date(iso.slice(0, 10) + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function getWeekDates(dateStr: string): { start: string; end: string } {
  const day = new Date(dateStr.slice(0, 10) + "T12:00:00Z").getUTCDay();
  const start = addDays(dateStr, day === 0 ? -6 : 1 - day);
  return { start, end: addDays(start, 6) };
}

export function getCheckInsForWeek(
  checkIns: DailyCheckIn[],
  weekStart: string
): DailyCheckIn[] {
  const end = addDays(weekStart, 6);
  return checkIns.filter((c) => c.date >= weekStart && c.date <= end);
}

export function getCheckInsForPreviousWeek(
  checkIns: DailyCheckIn[],
  weekStart: string
): DailyCheckIn[] {
  return getCheckInsForWeek(checkIns, addDays(weekStart, -7));
}

/** Average body weight; check-ins without a weight are ignored. null = no data. */
function averageWeight(checkIns: DailyCheckIn[]): number | null {
  const weighed = checkIns.filter((c) => c.weight > 0);
  if (!weighed.length) return null;
  return weighed.reduce((s, c) => s + c.weight, 0) / weighed.length;
}

export function calculateWeightChangeKg(current: number, previous: number): number {
  return Math.round((current - previous) * 100) / 100;
}

export function calculateWeightChangePercent(current: number, previous: number): number {
  if (!previous) return 0;
  return Math.round(((current - previous) / previous) * 10000) / 100;
}

export function calculateDistanceToGoal(
  currentWeight: number,
  targetWeight: number
): number {
  return Math.round((targetWeight - currentWeight) * 10) / 10;
}

export function calculateGoalProgressPercent(
  startWeight: number,
  currentWeight: number,
  targetWeight: number
): number {
  if (!(startWeight > 0 && currentWeight > 0 && targetWeight > 0)) return 0;
  if (startWeight === targetWeight) return currentWeight === targetWeight ? 100 : 0;
  const percent = ((startWeight - currentWeight) / (startWeight - targetWeight)) * 100;
  return Math.round(Math.min(100, Math.max(0, percent)));
}

/**
 * Resolves the canonical NutritionStatusType for a DailyCheckIn.
 * Prefers the new `nutritionStatus` field; falls back to mapping legacy `mealCompliance` values.
 */
export function normalizeNutritionStatus(ci: DailyCheckIn): NutritionStatusType {
  if (ci.nutritionStatus) return ci.nutritionStatus;
  const mc = ci.mealCompliance;
  if (["tracked_in_calorie_tracker", "full_tracking", "calorie_tracker_used"].includes(mc)) {
    return "calorie_tracker_used";
  }
  if (["not_followed", "off_plan", "minor_deviation", "major_deviation", "no_exact_info"].includes(mc)) {
    return "no_exact_info";
  }
  return "meal_plan_followed";
}

export function calculateCalorieTrackerDayMacros(day: CalorieTrackerDay) {
  let kcal = 0, protein = 0, carbs = 0, fat = 0, fiber = 0, salt = 0;
  for (const meal of day.meals) {
    for (const e of meal.entries) {
      kcal += e.kcal; protein += e.protein; carbs += e.carbs;
      fat += e.fat; fiber += e.fiber; salt += e.salt;
    }
  }
  return { kcal, protein, carbs, fat, fiber, salt };
}

export function calculateMealMacros(entries: MealEntry[]) {
  return entries.reduce(
    (acc, e) => {
      if (!e.foodItem) return acc; // guard against stale/missing foodItem refs
      const ratio = e.amountG / 100;
      return {
        kcal: acc.kcal + e.foodItem.kcalPer100g * ratio,
        protein: acc.protein + e.foodItem.proteinPer100g * ratio,
        carbs: acc.carbs + e.foodItem.carbsPer100g * ratio,
        fat: acc.fat + e.foodItem.fatPer100g * ratio,
        fiber: acc.fiber + e.foodItem.fiberPer100g * ratio,
        salt: acc.salt + (e.foodItem.saltPer100g ?? 0) * ratio,
      };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, salt: 0 }
  );
}

export function calculateDayMacros(meals: Meal[]) {
  return meals.reduce(
    (acc, meal) => {
      const m = calculateMealMacros(meal.entries);
      return {
        kcal: acc.kcal + m.kcal,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
        fiber: acc.fiber + m.fiber,
        salt: acc.salt + m.salt,
      };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, salt: 0 }
  );
}

export function roundMacro(val: number): number {
  return Math.round(val * 10) / 10;
}

export function roundSalt(val: number): number {
  return Math.round(val * 100) / 100;
}

/** Returns the best available body weight for an athlete (for g/kg calculations).
 *  Priority: currentWeight → last daily check-in weight → startWeight → undefined */
export function resolveAthleteWeight(athlete: Athlete): number | undefined {
  if (athlete.currentWeight > 0) return athlete.currentWeight;
  const lastWithWeight = [...athlete.dailyCheckIns].reverse().find((c) => c.weight > 0);
  if (lastWithWeight) return lastWithWeight.weight;
  if (athlete.startWeight > 0) return athlete.startWeight;
  return undefined;
}

export function analyzeWeek(
  athlete: Athlete,
  todayStr?: string
): WeekAnalysis {
  const { start } = getWeekDates(todayStr ?? todayISO());
  const current = averageWeight(getCheckInsForWeek(athlete.dailyCheckIns, start));
  const previous = averageWeight(getCheckInsForPreviousWeek(athlete.dailyCheckIns, start));
  const both = current !== null && previous !== null;
  const changeKg = both ? calculateWeightChangeKg(current, previous) : null;

  let trend: WeekAnalysis["trend"] = "stable";
  if (changeKg !== null && changeKg > 0.2) trend = "rising";
  else if (changeKg !== null && changeKg < -0.2) trend = "falling";

  return {
    currentWeekAvg: current === null ? null : Math.round(current * 10) / 10,
    previousWeekAvg: previous === null ? null : Math.round(previous * 10) / 10,
    changeKg,
    changePercent: both ? calculateWeightChangePercent(current, previous) : null,
    trend,
  };
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatDateShort(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "short",
  });
}

export function buildTrackingKey(exercise: {
  exerciseDbId?: string;
  equipmentType?: string;
  laterality?: string;
  variantLabel?: string;
}): string | undefined {
  if (!exercise.exerciseDbId) return undefined;
  const parts = [exercise.exerciseDbId];
  if (exercise.equipmentType) parts.push(exercise.equipmentType);
  if (exercise.laterality) parts.push(exercise.laterality);
  if (exercise.variantLabel?.trim()) parts.push(exercise.variantLabel.trim().toLowerCase());
  return parts.join("::");
}

export function getGoalLabel(goal: string, customText?: string): string {
  if (goal === "custom") return customText?.trim() || "Individuell";
  const map: Record<string, string> = {
    cut: "Cut",
    bulk: "Bulk",
    recomp: "Recomp",
    maintenance: "Maintenance",
  };
  return map[goal] ?? goal;
}

export function getGoalColor(goal: string): string {
  const map: Record<string, string> = {
    cut: "text-blue-400",
    bulk: "text-green-400",
    recomp: "text-purple-400",
    maintenance: "text-yellow-400",
  };
  return map[goal] ?? "text-gray-400";
}

export function getTrendIcon(trend: string): string {
  if (trend === "rising") return "↑";
  if (trend === "falling") return "↓";
  return "→";
}

export function getTrendColor(trend: string, goal: string): string {
  // for cut: falling is good; for bulk: rising is good
  if (goal === "cut") {
    if (trend === "falling") return "text-green-400";
    if (trend === "rising") return "text-red-400";
  } else if (goal === "bulk") {
    if (trend === "rising") return "text-green-400";
    if (trend === "falling") return "text-red-400";
  }
  return "text-[#8fa3c0]";
}

export function getLastCheckIn(
  checkIns: DailyCheckIn[]
): DailyCheckIn | undefined {
  if (!checkIns.length) return undefined;
  return [...checkIns].sort((a, b) => b.date.localeCompare(a.date))[0];
}

export function isCheckInDay(checkInDay: number): boolean {
  return new Date().getDay() === checkInDay;
}

/**
 * Returns the ISO date of the first day of the check-in period for a given date.
 * Each period ends on `checkInDay` and covers the 7 days leading up to it.
 * If `today` is past the check-in day (late submission), the weekStart still
 * maps to the period that already ended — so late entries never drift into the
 * next period.
 */
export function getCheckInWeekStart(today: string, checkInDay: number): string {
  const day = new Date(today + "T12:00:00Z").getUTCDay();
  const daysSince = (day - checkInDay + 7) % 7;
  return addDays(today, -daysSince - 6);
}

export function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getLastTwoWeekStarts(): [Date, Date] {
  const thisWeek = getWeekStart(new Date());
  const lastWeek = new Date(thisWeek);
  lastWeek.setDate(lastWeek.getDate() - 7);
  return [thisWeek, lastWeek];
}

export function sanitizeHref(url: string | undefined | null): string {
  if (!url) return "#";
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return url;
  } catch {}
  return "#";
}

export function getDefaultExportRange(): { from: string; to: string } {
  const to = todayISO();
  return { from: addDays(to, -6), to };
}

export function downloadJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const success = document.execCommand("copy");
    document.body.removeChild(textarea);
    return success;
  } catch {
    return false;
  }
}
