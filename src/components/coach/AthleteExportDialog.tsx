"use client";
import { useMemo, useState } from "react";
import { Download, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { buildAthleteExport, exportAthleteData, exportAthleteQuestionnaireData } from "@/lib/store";
import { cn, downloadJson, todayISO, toLocalISODate } from "@/lib/utils";
import { showToast } from "@/components/ui/Toast";
import { Athlete, ExportFieldGroup } from "@/types";

const FIELD_GROUPS: { id: ExportFieldGroup; label: string }[] = [
  { id: "weight", label: "Körpergewicht" },
  { id: "sleep", label: "Schlaf" },
  { id: "steps", label: "Schritte" },
  { id: "vitals", label: "Vitalwerte (HF, HRV, SpO₂)" },
  { id: "wellbeing", label: "Wohlbefinden (Energie, Stress, Stimmung)" },
  { id: "nutrition", label: "Ernährung & Makros" },
  { id: "training", label: "Training & Cardio" },
  { id: "notes", label: "Notizen (Athlet)" },
  { id: "weeklyRatings", label: "Wöchentliche Bewertungen" },
  { id: "coachNotes", label: "Coach-Notizen" },
  { id: "photos", label: "Fortschrittsbilder" },
];

type Kind = "selection" | "full" | "questionnaire";

const QUICK_RANGES: { label: string; days: number | "all" }[] = [
  { label: "7 Tage", days: 7 },
  { label: "14 Tage", days: 14 },
  { label: "30 Tage", days: 30 },
  { label: "4 Wochen", days: 28 },
  { label: "12 Wochen", days: 84 },
  { label: "Gesamter Zeitraum", days: "all" },
];

const DATE_INPUT = "bg-[#0f1624] border border-[#1e2d42] rounded-xl px-3 py-2 text-[#f0f4ff] text-sm focus:outline-none focus:border-[#3b82f6] transition-colors";
const CHIP = "px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors";
const CHIP_OFF = "bg-[#141d2e] border-[#1e2d42] text-[#8fa3c0] hover:border-[#3b82f6]/40 hover:text-[#60a5fa]";

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toLocalISODate(d);
}

/** The one export entry point for the coach: selected fields, complete data or questionnaire. */
export function AthleteExportDialog({ athlete }: { athlete: Athlete }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("selection");
  const [loading, setLoading] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [fields, setFields] = useState<ExportFieldGroup[]>(FIELD_GROUPS.map((g) => g.id));

  function handleOpen() {
    setFrom(daysAgo(27));
    setTo(todayISO());
    setOpen(true);
  }

  function applyQuickRange(days: number | "all") {
    setTo(todayISO());
    if (days === "all") {
      const dates = [...athlete.dailyCheckIns, ...athlete.weeklyCheckIns].map((c) => c.date);
      setFrom(dates.length ? dates.reduce((a, b) => (a < b ? a : b)) : todayISO());
    } else {
      setFrom(daysAgo(days - 1));
    }
  }

  const counts = useMemo((): Record<ExportFieldGroup, number> => {
    const inRange = (date: string) => date >= from && date <= to;
    const daily = athlete.dailyCheckIns.filter((c) => inRange(c.date));
    const weekly = athlete.weeklyCheckIns.filter((c) => inRange(c.date));
    return {
      weight: daily.filter((c) => c.weight > 0).length,
      sleep: daily.filter((c) => c.sleepHours > 0).length,
      steps: daily.filter((c) => c.steps > 0).length,
      vitals: daily.filter((c) => c.restingHeartRate != null || c.hrv != null || c.spO2 != null || c.bloodPressure != null).length,
      wellbeing: daily.length,
      nutrition: daily.filter((c) => c.nutritionStatus != null || c.calories != null).length,
      training: daily.filter((c) => c.training || c.cardio).length,
      notes: daily.filter((c) => !!c.note?.trim()).length,
      weeklyRatings: weekly.length,
      coachNotes: weekly.filter((c) => !!c.coachNote?.trim()).length,
      photos: weekly.reduce((sum, c) => sum + (c.progressImages?.length ?? 0), 0),
    };
  }, [athlete.dailyCheckIns, athlete.weeklyCheckIns, from, to]);

  const needsRange = kind !== "questionnaire";
  const invalid = (needsRange && (!from || !to || from > to)) || (kind === "selection" && fields.length === 0);

  async function handleExport() {
    if (invalid) return;
    setLoading(true);
    try {
      const underscored = athlete.name.replace(/\s+/g, "_");
      if (kind === "selection") {
        const data = await buildAthleteExport({ athleteId: athlete.id, from, to, fields });
        const safeName = athlete.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
        downloadJson(data, `klientencheck_${safeName}_${from}_${to}.json`);
      } else if (kind === "full") {
        downloadJson(await exportAthleteData(athlete.id, from, to), `athlet-${underscored}_${from}_${to}.json`);
      } else {
        downloadJson(await exportAthleteQuestionnaireData(athlete.id), `fragebogen_${underscored}.json`);
      }
      setOpen(false);
      showToast("Export erfolgreich.", "success");
    } catch {
      showToast("Export fehlgeschlagen. Bitte erneut versuchen.", "error");
    } finally {
      setLoading(false);
    }
  }

  const kinds: { id: Kind; label: string }[] = [
    { id: "selection", label: "Klientencheck" },
    { id: "full", label: "Alle Daten" },
    ...(athlete.profile ? [{ id: "questionnaire" as const, label: "Fragebogen" }] : []),
  ];

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#141d2e] border border-[#1e2d42] text-xs font-medium text-[#8fa3c0] hover:border-[#3b82f6]/40 hover:text-[#60a5fa] transition-colors self-start"
      >
        <Download size={13} />
        Daten exportieren
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl bg-[#0d1526] border-t border-[#1e2d42] pb-8"
            >
              <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#1e2d42]">
                <div>
                  <p className="text-[10px] text-[#5a7090] uppercase tracking-wider mb-0.5">Daten exportieren</p>
                  <p className="text-sm font-semibold text-[#f0f4ff]">{athlete.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Schließen"
                  className="p-2 rounded-xl text-[#5a7090] hover:text-[#f0f4ff] hover:bg-[#1e2d42] transition-all"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="px-5 pt-4 flex flex-col gap-4">
                <div className="flex gap-2">
                  {kinds.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => setKind(k.id)}
                      className={cn(CHIP, "flex-1", kind === k.id ? "bg-[#3b82f6] border-[#3b82f6] text-white" : CHIP_OFF)}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>

                {needsRange && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_RANGES.map((r) => (
                        <button key={r.label} type="button" onClick={() => applyQuickRange(r.days)} className={cn(CHIP, CHIP_OFF)}>
                          {r.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs text-[#5a7090]">Von</span>
                        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={DATE_INPUT} />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs text-[#5a7090]">Bis</span>
                        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={DATE_INPUT} />
                      </label>
                    </div>
                    {from && to && from > to && (
                      <p className="text-xs text-[#ef4444]">&quot;Von&quot; darf nicht nach &quot;Bis&quot; liegen.</p>
                    )}
                  </>
                )}

                {kind === "selection" && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-[#8fa3c0]">Felder</p>
                      <div className="flex gap-3">
                        <button type="button" onClick={() => setFields(FIELD_GROUPS.map((g) => g.id))} className="text-[10px] text-[#5a7090] hover:text-[#60a5fa]">
                          Alle
                        </button>
                        <span className="text-[10px] text-[#2a3a52]">·</span>
                        <button type="button" onClick={() => setFields([])} className="text-[10px] text-[#5a7090] hover:text-[#60a5fa]">
                          Keine
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {FIELD_GROUPS.map(({ id, label }) => (
                        <label
                          key={id}
                          className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#0f1624] border border-[#1e2d42] cursor-pointer hover:border-[#2a3a52] transition-colors"
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={fields.includes(id)}
                              onChange={() => setFields((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]))}
                              className="w-3.5 h-3.5 rounded accent-[#3b82f6]"
                            />
                            <span className="text-xs text-[#c8d8f0]">{label}</span>
                          </div>
                          <span className={cn("text-[10px] tabular-nums shrink-0", counts[id] > 0 ? "text-[#60a5fa]" : "text-[#2a3a52]")}>
                            {counts[id]} Eintr.
                          </span>
                        </label>
                      ))}
                    </div>
                    {fields.length === 0 && <p className="text-xs text-[#ef4444]">Bitte mindestens ein Feld auswählen.</p>}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleExport}
                  disabled={loading || invalid}
                  className={cn(
                    "w-full py-3 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2",
                    loading || invalid ? "bg-[#1e2d42] text-[#5a7090] cursor-not-allowed" : "bg-[#3b82f6] text-white hover:bg-[#2563eb]"
                  )}
                >
                  {loading ? "Wird exportiert…" : <><Download size={14} /> Als JSON exportieren</>}
                </button>

                <p className="text-[10px] text-[#5a7090] text-center">
                  {kind === "selection" && "Ausgewählte Felder im Zeitraum · Schema v1"}
                  {kind === "full" && "Zeitraumgebundene Daten werden gefiltert. Pläne und Stammdaten als aktueller Snapshot."}
                  {kind === "questionnaire" && "Stammdaten und alle Fragebogen-Antworten."}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
