"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Athlete, CalorieTrackerDay } from "@/types";
import { loadAuth, loadAthletes, saveCalorieTrackerDay } from "@/lib/store";
import { showToast } from "@/components/ui/Toast";
import { AppShell } from "@/components/layout/AppShell";
import { CalorieTracker } from "@/components/athlete/CalorieTracker";
import { LoadingScreen } from "@/components/ui/LoadingScreen";
import { todayISO } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

type DayInput = Omit<CalorieTrackerDay, "id" | "athleteId">;

export default function CalorieTrackerPage() {
  const router = useRouter();
  const [athlete, setAthlete] = useState<Athlete | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [date, setDate] = useState(todayISO());
  // Saves run one after another: each one rewrites the whole list of days.
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());

  const load = useCallback(() => {
    const auth = loadAuth();
    if (auth.role !== "athlete" || !auth.athleteId) { router.replace("/login"); return; }
    loadAthletes().then(
      (athletes) => {
        const found = athletes.find((a) => a.id === auth.athleteId);
        if (!found) { router.replace("/login"); return; }
        setLoadFailed(false);
        setAthlete(found);
      },
      () => setLoadFailed(true)
    );
  }, [router]);

  useEffect(load, [load]);

  const athleteId = athlete?.id;
  const handleSave = useCallback((day: DayInput): Promise<void> => {
    if (!athleteId) return Promise.resolve();
    // Show the new state right away, so switching back to this day never shows old data.
    setAthlete((prev) => prev && {
      ...prev,
      calorieTrackerDays: [
        ...(prev.calorieTrackerDays ?? []).filter((d) => d.date !== day.date),
        { ...day, id: `ct-${athleteId}-${day.date}`, athleteId },
      ],
    });
    const run = saveQueue.current.then(async () => {
      try {
        await saveCalorieTrackerDay(athleteId, day);
      } catch (err) {
        showToast("Fehler beim Speichern. Bitte erneut versuchen.", "error");
        throw err;
      }
    });
    saveQueue.current = run.catch(() => {});
    return run;
  }, [athleteId]);

  if (!athlete) {
    return (
      <AppShell role="athlete" title="Kalorientracker">
        {loadFailed ? (
          <div className="py-16 text-center flex flex-col items-center gap-3">
            <p className="text-sm text-[#8fa3c0]">Daten konnten nicht geladen werden.</p>
            <button type="button" onClick={load} className="px-4 py-2 rounded-xl bg-[#3b82f6] text-white text-sm font-medium hover:bg-[#2563eb] transition-colors">
              Erneut versuchen
            </button>
          </div>
        ) : (
          <LoadingScreen />
        )}
      </AppShell>
    );
  }

  const existing = (athlete.calorieTrackerDays ?? []).find((d) => d.date === date);
  const plans = athlete.mealPlans ?? [];
  const activePlan = plans.find((p) => p.isActive) ?? plans.find((p) => p.isActive !== false);

  function shiftDate(days: number) {
    const d = new Date(`${date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    setDate(d.toISOString().slice(0, 10));
  }

  const displayDate = new Date(`${date}T12:00:00`).toLocaleDateString("de-DE", {
    weekday: "long", day: "2-digit", month: "long",
  });
  const isToday = date === todayISO();

  return (
    <AppShell role="athlete" title="Kalorientracker">
      <div className="max-w-lg mx-auto flex flex-col gap-4">
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#141d2e] border border-[#1e2d42]">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            aria-label="Vorheriger Tag"
            className="p-2 rounded-xl hover:bg-[#1e2d42] transition-colors"
          >
            <ChevronLeft size={16} className="text-[#8fa3c0]" />
          </button>
          {/* Tapping the date opens the native date picker */}
          <label className="relative flex-1 text-center cursor-pointer">
            <span className="block text-sm font-semibold text-[#f0f4ff]">{displayDate}</span>
            <span className="block text-xs text-[#3b82f6]">{isToday ? "Heute" : "Datum wählen"}</span>
            <input
              type="date"
              value={date}
              aria-label="Datum wählen"
              onClick={(e) => e.currentTarget.showPicker?.()}
              onChange={(e) => { if (e.target.value) setDate(e.target.value); }}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </label>
          <button
            type="button"
            onClick={() => shiftDate(1)}
            aria-label="Nächster Tag"
            className="p-2 rounded-xl hover:bg-[#1e2d42] transition-colors"
          >
            <ChevronRight size={16} className="text-[#8fa3c0]" />
          </button>
        </div>

        <CalorieTracker
          key={date}
          initialDay={existing}
          mealPlan={activePlan}
          date={date}
          onSave={handleSave}
        />
      </div>
    </AppShell>
  );
}
