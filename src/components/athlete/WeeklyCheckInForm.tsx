"use client";
import { useState, useRef, useEffect } from "react";
import { WeeklyCheckIn, Athlete, DEFAULT_WEEKLY_CHECK_CONFIG } from "@/types";
import { SliderInput } from "@/components/ui/SliderInput";
import { FloatingSaveButton } from "@/components/ui/FloatingSaveButton";
import { DraftRestoreBanner } from "@/components/ui/DraftRestoreBanner";
import { useDraft } from "@/lib/useDraft";
import { analyzeWeek, todayISO, getCheckInWeekStart } from "@/lib/utils";
import { StatCard } from "@/components/ui/StatCard";

interface WeeklyCheckInFormProps {
  athlete: Athlete;
  /** Return false or reject if saving failed. */
  onSubmit: (data: Omit<WeeklyCheckIn, "id" | "athleteId">) => void | boolean | Promise<void | boolean>;
  initialValues?: Partial<WeeklyCheckIn>;
  isEdit?: boolean;
  weekStartOverride?: string;
  onDirtyChange?: (dirty: boolean) => void;
}

export function WeeklyCheckInForm({ athlete, onSubmit, initialValues, isEdit, weekStartOverride, onDirtyChange }: WeeklyCheckInFormProps) {
  const cfg = { ...DEFAULT_WEEKLY_CHECK_CONFIG, ...athlete.weeklyCheckConfig };
  const today = todayISO();
  // An edited entry keeps its own week.
  const weekStart = weekStartOverride ?? initialValues?.weekStart ?? getCheckInWeekStart(today, athlete.checkInDay);
  const analysis = analyzeWeek(athlete);

  const [overallWeekRating, setOverallWeekRating] = useState<1|2|3|4|5>((initialValues?.overallWeekRating as 1|2|3|4|5) ?? 3);
  const [weekSatisfaction, setWeekSatisfaction] = useState<1|2|3|4|5>((initialValues?.weekSatisfaction as 1|2|3|4|5) ?? 3);
  const [selfSatisfaction, setSelfSatisfaction] = useState<1|2|3|4|5>((initialValues?.selfSatisfaction as 1|2|3|4|5) ?? 3);
  const [nutritionAdherence, setNutritionAdherence] = useState<1|2|3|4|5>((initialValues?.nutritionAdherence as 1|2|3|4|5) ?? 3);
  const [hungerCravings, setHungerCravings] = useState(initialValues?.hungerCravings ?? "");
  const [trainingRating, setTrainingRating] = useState<1|2|3|4|5>((initialValues?.trainingRating as 1|2|3|4|5) ?? 3);
  const [stressAvg, setStressAvg] = useState(initialValues?.stressAvg ?? 3);
  const [energyAvg, setEnergyAvg] = useState(initialValues?.energyAvg ?? 3);
  const [specialEvents, setSpecialEvents] = useState(initialValues?.specialEvents ?? "");
  const [freeNote, setFreeNote] = useState(initialValues?.freeNote ?? "");
  const [submitted, setSubmitted] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const savingRef = useRef(false);

  const draftKey = `draft:v1:${athlete.id}:weekly-checkin:${weekStart}`;
  const draftState = {
    overallWeekRating, weekSatisfaction, selfSatisfaction,
    nutritionAdherence, hungerCravings,
    trainingRating, stressAvg, energyAvg,
    specialEvents, freeNote,
  };
  const { hasDraft, draftMeta, restoreDraft, discardDraft, clearDraft, isDirty } = useDraft(
    draftKey,
    draftState,
    { enabled: !isEdit }
  );

  useEffect(() => { onDirtyChange?.(isDirty); }, [isDirty, onDirtyChange]);

  function handleRestore() {
    const d = restoreDraft();
    if (!d) return;
    if (d.overallWeekRating !== undefined) setOverallWeekRating(d.overallWeekRating as 1|2|3|4|5);
    if (d.weekSatisfaction !== undefined) setWeekSatisfaction(d.weekSatisfaction as 1|2|3|4|5);
    if (d.selfSatisfaction !== undefined) setSelfSatisfaction(d.selfSatisfaction as 1|2|3|4|5);
    if (d.nutritionAdherence !== undefined) setNutritionAdherence(d.nutritionAdherence as 1|2|3|4|5);
    if (d.hungerCravings !== undefined) setHungerCravings(d.hungerCravings);
    if (d.trainingRating !== undefined) setTrainingRating(d.trainingRating as 1|2|3|4|5);
    if (d.stressAvg !== undefined) setStressAvg(d.stressAvg);
    if (d.energyAvg !== undefined) setEnergyAvg(d.energyAvg);
    if (d.specialEvents !== undefined) setSpecialEvents(d.specialEvents);
    if (d.freeNote !== undefined) setFreeNote(d.freeNote);
    discardDraft();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (savingRef.current) return;
    const data = {
      weekStart,
      date: initialValues?.date ?? today,
      overallWeekRating, weekSatisfaction, selfSatisfaction,
      nutritionAdherence, hungerCravings,
      trainingRating, stressAvg, energyAvg,
      specialEvents, coachNote: initialValues?.coachNote ?? "", freeNote,
      ...(initialValues?.recoveryRating != null ? { recoveryRating: initialValues.recoveryRating } : {}),
      ...(initialValues?.sleepAvg != null ? { sleepAvg: initialValues.sleepAvg } : {}),
    };
    savingRef.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      if ((await onSubmit(data)) === false) { setSaveError(true); return; }
      clearDraft();
      setSubmitted(true);
    } catch {
      setSaveError(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (submitted) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <div className="w-16 h-16 rounded-full bg-[#064e3b] flex items-center justify-center text-3xl">✓</div>
        <p className="text-lg font-semibold text-[#f0f4ff]">Wochen-Check-in gespeichert!</p>
        <p className="text-[#8fa3c0] text-sm">Der Coach hat Zugriff auf deine Auswertung.</p>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-6">
      {hasDraft && draftMeta && (
        <DraftRestoreBanner
          draftMeta={draftMeta}
          onRestore={handleRestore}
          onDiscard={discardDraft}
        />
      )}

      {/* Auto-Analyse */}
      <div className="p-4 rounded-2xl bg-[#0f1624] border border-[#1e2d42]">
        <p className="text-xs text-[#5a7090] uppercase tracking-widest mb-3">Automatische Wochenanalyse</p>
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Ø Gewicht diese Woche" value={analysis.currentWeekAvg || "–"} unit="kg" />
          <StatCard label="Ø Gewicht Vorwoche" value={analysis.previousWeekAvg || "–"} unit="kg" />
          <StatCard
            label="Veränderung absolut"
            value={analysis.changeKg == null ? "–" : analysis.changeKg > 0 ? `+${analysis.changeKg}` : analysis.changeKg}
            unit="kg"
            color={(analysis.changeKg ?? 0) < 0 ? "text-[#3b82f6]" : "text-[#f0f4ff]"}
          />
          <StatCard
            label="Veränderung relativ"
            value={
              analysis.changePercent == null || !analysis.previousWeekAvg
                ? "–"
                : analysis.changePercent > 0
                ? `+${analysis.changePercent.toFixed(2)}`
                : analysis.changePercent.toFixed(2)
            }
            unit={analysis.changePercent == null || !analysis.previousWeekAvg ? "" : "%"}
            color={(analysis.changePercent ?? 0) < 0 ? "text-[#3b82f6]" : "text-[#f0f4ff]"}
          />
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {cfg.overallWeekRating && <SliderInput label="Gesamteinschätzung der Woche" value={overallWeekRating} onChange={(v) => setOverallWeekRating(v as 1|2|3|4|5)} />}
        {cfg.weekSatisfaction && <SliderInput label="Zufriedenheit mit der Woche" value={weekSatisfaction} onChange={(v) => setWeekSatisfaction(v as 1|2|3|4|5)} />}
        {cfg.selfSatisfaction && <SliderInput label="Zufriedenheit mit dir selbst" value={selfSatisfaction} onChange={(v) => setSelfSatisfaction(v as 1|2|3|4|5)} />}
      </div>

      {cfg.nutritionAdherence && (
        <SliderInput
          label="Wie einfach war es, sich diese Woche an den Ernährungsplan zu halten?"
          value={nutritionAdherence}
          onChange={(v) => setNutritionAdherence(v as 1|2|3|4|5)}
          labelMin="Sehr schwer"
          labelMax="Sehr leicht"
        />
      )}

      {cfg.hungerCravings && (
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-[#8fa3c0]">Hunger, Cravings oder Probleme?</label>
          <textarea
            value={hungerCravings}
            onChange={(e) => setHungerCravings(e.target.value)}
            rows={2}
            placeholder="Gab es Cravings, Hunger oder Schwierigkeiten?"
            className="bg-[#0f1624] border border-[#1e2d42] rounded-xl px-3 py-2.5 text-[#f0f4ff] text-sm focus:outline-none focus:border-[#3b82f6] transition-colors resize-none"
          />
        </div>
      )}

      <div className="flex flex-col gap-4">
        {cfg.trainingRating && <SliderInput label="Wie lief dein Training diese Woche?" value={trainingRating} onChange={(v) => setTrainingRating(v as 1|2|3|4|5)} />}
        {cfg.stressAvg && <SliderInput label="Stressdurchschnitt" value={stressAvg} onChange={(v) => setStressAvg(v as 1|2|3|4|5)} colorMode="negative_high" labelMin="Entspannt" labelMax="Sehr gestresst" />}
        {cfg.energyAvg && <SliderInput label="Energiedurchschnitt" value={energyAvg} onChange={(v) => setEnergyAvg(v as 1|2|3|4|5)} labelMin="Erschöpft" labelMax="Voller Energie" />}
      </div>

      {cfg.specialEvents && (
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-[#8fa3c0]">Besondere Ereignisse</label>
          <textarea
            value={specialEvents}
            onChange={(e) => setSpecialEvents(e.target.value)}
            rows={2}
            placeholder="Urlaub, Krankheit, Stress, Event..."
            className="bg-[#0f1624] border border-[#1e2d42] rounded-xl px-3 py-2.5 text-[#f0f4ff] text-sm focus:outline-none focus:border-[#3b82f6] transition-colors resize-none"
          />
        </div>
      )}

      {cfg.freeNote && (
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-[#8fa3c0]">Freie Wochenanmerkung</label>
          <textarea
            value={freeNote}
            onChange={(e) => setFreeNote(e.target.value)}
            rows={3}
            placeholder="Eigene Gedanken zur Woche..."
            className="bg-[#0f1624] border border-[#1e2d42] rounded-xl px-3 py-2.5 text-[#f0f4ff] text-sm focus:outline-none focus:border-[#3b82f6] transition-colors resize-none"
          />
        </div>
      )}

      {saveError && (
        <p role="alert" className="text-sm text-[#ef4444]">Speichern fehlgeschlagen. Deine Eingaben bleiben erhalten, bitte erneut versuchen.</p>
      )}

      <FloatingSaveButton
        onClick={() => formRef.current?.requestSubmit()}
        disabled={saving}
        label={saving ? "Speichern…" : isEdit ? "Änderungen speichern" : "Check-in absenden"}
      />
    </form>
  );
}
