"use client";
import { LoadError } from "@/components/athlete/LoadError";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Athlete, MealPlan, TrainingPlan } from "@/types";
import { loadAuth, loadAthletes, createPlanChangeRequest, setActiveMealPlan, setActiveTrainingPlan, setActiveSupplementPlan, loadActiveSession } from "@/lib/store";
import { resolveAthleteWeight } from "@/lib/utils";
import { AppShell } from "@/components/layout/AppShell";
import { MealPlanView } from "@/components/athlete/MealPlanView";
import { ToolIntroVideo } from "@/components/athlete/ToolIntroVideo";
import { TrainingAccordion } from "@/components/athlete/TrainingAccordion";
import { SupplementList } from "@/components/athlete/SupplementList";
import { cn } from "@/lib/utils";
import { LoadingScreen } from "@/components/ui/LoadingScreen";
import { showToast } from "@/components/ui/Toast";
import { motion, AnimatePresence } from "framer-motion";
import { tabContentTransition } from "@/lib/motion";
import { Utensils, Dumbbell, Pill, Pencil, X } from "lucide-react";

// Editors (incl. drag & drop) are only loaded when editing.
const editorLoading = () => <LoadingScreen />;
const MealPlanEditor = dynamic(() => import("@/components/coach/MealPlanEditor").then((m) => m.MealPlanEditor), { ssr: false, loading: editorLoading });
const TrainingEditor = dynamic(() => import("@/components/coach/TrainingEditor").then((m) => m.TrainingEditor), { ssr: false, loading: editorLoading });

type Tab = "Ernährungsplan" | "Trainingsplan" | "Supplementplan";
const TABS: Tab[] = ["Ernährungsplan", "Trainingsplan", "Supplementplan"];
const TAB_ICONS: Record<Tab, React.ReactNode> = {
  "Ernährungsplan": <Utensils className="w-3.5 h-3.5" />,
  "Trainingsplan": <Dumbbell className="w-3.5 h-3.5" />,
  "Supplementplan": <Pill className="w-3.5 h-3.5" />,
};

export default function AthletePlans() {
  const router = useRouter();
  const [athlete, setAthlete] = useState<Athlete | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [tab, setTab] = useState<Tab>("Ernährungsplan");
  const [editingNutrition, setEditingNutrition] = useState(false);
  const [editingTraining, setEditingTraining] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const auth = loadAuth();
    if (auth.role !== "athlete" || !auth.athleteId) { router.replace("/login"); return; }
    loadAthletes().then((athletes) => {
      const found = athletes.find((a) => a.id === auth.athleteId);
      if (!found) { router.replace("/login"); return; }
      setAthlete(found);
    }).catch(() => setLoadError(true));
  }, [router]);

  async function handleSaveNutritionProposal(plan: MealPlan) {
    if (!athlete || submitting) return false;
    setSubmitting(true);
    try {
      await createPlanChangeRequest(athlete.id, "nutrition", plan);
      showToast("Änderung wurde zur Freigabe an deinen Coach gesendet.", "success");
      setEditingNutrition(false);
      return true;
    } catch {
      showToast("Fehler beim Senden. Bitte erneut versuchen.", "error");
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetActiveMealPlan(planId: string) {
    if (!athlete) return;
    try {
      const updated = await setActiveMealPlan(athlete.id, planId);
      setAthlete(updated.find((a) => a.id === athlete!.id) ?? null);
    } catch { /* ignore */ }
  }

  async function handleSetActiveTrainingPlan(planId: string) {
    if (!athlete) return;
    if (loadActiveSession()?.athleteId === athlete.id &&
      !window.confirm("Du hast ein laufendes Training. Trotzdem den Plan wechseln? Das Training bleibt erhalten.")) return;
    try {
      const updated = await setActiveTrainingPlan(athlete.id, planId);
      setAthlete(updated.find((a) => a.id === athlete!.id) ?? null);
    } catch { /* ignore */ }
  }

  async function handleSetActiveSupplementPlan(planId: string) {
    if (!athlete) return;
    try {
      const updated = await setActiveSupplementPlan(athlete.id, planId);
      setAthlete(updated.find((a) => a.id === athlete!.id) ?? null);
    } catch { /* ignore */ }
  }

  async function handleSaveTrainingProposal(plan: TrainingPlan) {
    if (!athlete || submitting) return false;
    setSubmitting(true);
    try {
      await createPlanChangeRequest(athlete.id, "training", plan);
      showToast("Änderung wurde zur Freigabe an deinen Coach gesendet.", "success");
      setEditingTraining(false);
      return true;
    } catch {
      showToast("Fehler beim Senden. Bitte erneut versuchen.", "error");
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  if (!athlete) {
    return (
      <AppShell role="athlete" title="Pläne">
        {loadError ? <LoadError /> : <LoadingScreen />}
      </AppShell>
    );
  }

  const canEdit = athlete.planBearbeitungErlaubt === true;

  return (
    <AppShell role="athlete" title="Pläne">
      <div className="max-w-lg mx-auto flex flex-col gap-4">
        <ToolIntroVideo athleteId={athlete.id} toolKey="plaene" title="Einführung: Pläne" position="top" seenToolIntros={athlete.seenToolIntros} />

        {canEdit && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#1d4ed8]/10 border border-[#3b82f6]/20">
            <Pencil size={12} className="text-[#60a5fa] shrink-0" />
            <p className="text-xs text-[#8fa3c0]">
              Du kannst Pläne bearbeiten. Änderungen werden zur Freigabe an deinen Coach gesendet.
            </p>
          </div>
        )}

        <div className="flex gap-1.5 flex-wrap">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => { setTab(t); setEditingNutrition(false); setEditingTraining(false); }}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                tab === t
                  ? "bg-[#3b82f6] text-white"
                  : "bg-[#141d2e] border border-[#1e2d42] text-[#8fa3c0] hover:text-[#f0f4ff]"
              )}
            >
              {TAB_ICONS[t]}
              {t}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {/* Ernährungsplan */}
          {tab === "Ernährungsplan" && (() => {
            const plans = athlete.mealPlans ?? [];
            return (
              <motion.div key="Ernährungsplan" variants={tabContentTransition} initial="hidden" animate="visible" exit="exit" className="flex flex-col gap-3">
                {canEdit && (
                  <div className="flex justify-end">
                    <button
                      onClick={() => setEditingNutrition((v) => !v)}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all",
                        editingNutrition
                          ? "bg-[#ef4444]/10 border-[#ef4444]/30 text-[#ef4444]"
                          : "bg-[#141d2e] border-[#1e2d42] text-[#8fa3c0] hover:border-[#3b82f6]/40 hover:text-[#60a5fa]"
                      )}
                    >
                      {editingNutrition ? <><X size={12} /> Bearbeitung beenden</> : <><Pencil size={12} /> Bearbeiten</>}
                    </button>
                  </div>
                )}

                {editingNutrition ? (
                  <MealPlanEditor
                    plans={plans}
                    athleteId={athlete.id}
                    onSavePlan={handleSaveNutritionProposal}
                    onDeletePlan={() => showToast("Pläne können nur vom Coach gelöscht werden.", "error")}
                    athleteWeight={resolveAthleteWeight(athlete)}
                  />
                ) : plans.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <p className="text-4xl mb-4">🍽</p>
                    <p className="text-[#8fa3c0] font-medium">Noch kein Ernährungsplan</p>
                    <p className="text-sm text-[#5a7090] mt-1">Gustav arbeitet gerade daran.</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-[#f0f4ff]">
                        {plans.length === 1 ? plans[0].title : `${plans.length} Ernährungspläne`}
                      </h2>
                      <p className="text-xs text-[#5a7090]">Erstellt von Gustav</p>
                    </div>
                    <MealPlanView plans={plans} athleteWeight={resolveAthleteWeight(athlete)} onSetActive={handleSetActiveMealPlan} />
                  </div>
                )}
              </motion.div>
            );
          })()}

          {/* Trainingsplan */}
          {tab === "Trainingsplan" && (
            <motion.div key="Trainingsplan" variants={tabContentTransition} initial="hidden" animate="visible" exit="exit" className="flex flex-col gap-3">
              {canEdit && (
                <div className="flex justify-end">
                  <button
                    onClick={() => setEditingTraining((v) => !v)}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all",
                      editingTraining
                        ? "bg-[#ef4444]/10 border-[#ef4444]/30 text-[#ef4444]"
                        : "bg-[#141d2e] border-[#1e2d42] text-[#8fa3c0] hover:border-[#3b82f6]/40 hover:text-[#60a5fa]"
                    )}
                  >
                    {editingTraining ? <><X size={12} /> Bearbeitung beenden</> : <><Pencil size={12} /> Bearbeiten</>}
                  </button>
                </div>
              )}

              {editingTraining ? (
                <TrainingEditor
                  plan={athlete.trainingPlan}
                  athleteId={athlete.id}
                  onSave={handleSaveTrainingProposal}
                />
              ) : (athlete.trainingPlans?.length || athlete.trainingPlan) ? (() => {
                const trainingPlans = athlete.trainingPlans?.length ? athlete.trainingPlans : (athlete.trainingPlan ? [athlete.trainingPlan] : []);
                const activePlan = trainingPlans.find((p) => p.isActive) ?? trainingPlans[0];
                return (
                  <div className="flex flex-col gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-[#f0f4ff]">
                        {trainingPlans.length === 1 ? activePlan.title : `${trainingPlans.length} Trainingspläne`}
                      </h2>
                      <p className="text-xs text-[#5a7090]">Wochenübersicht — tippe auf einen Tag zum Aufklappen</p>
                    </div>
                    {activePlan.schritteProTag || activePlan.cardioMinuten ? (
                      <div className="p-3 rounded-xl bg-[#141d2e] border border-[#1e2d42]">
                        <p className="text-xs text-[#5a7090] uppercase tracking-widest mb-1">Cardio-Vorgaben</p>
                        <p className="text-sm text-[#8fa3c0]">
                          {[
                            activePlan.schritteProTag ? `${activePlan.schritteProTag.toLocaleString("de-DE")} Schritte/Tag` : null,
                            activePlan.cardioMinuten ? `${activePlan.cardioMinuten} Min Cardio ${activePlan.cardioFrequenz === "taeglich" ? "täglich" : "pro Woche"}` : null,
                            activePlan.cardioIntensity ? `Intensität: ${activePlan.cardioIntensity}` : null,
                          ].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    ) : null}
                    <TrainingAccordion plans={trainingPlans} onSetActive={handleSetActiveTrainingPlan} />
                  </div>
                );
              })() : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-4xl mb-4">🏋️</p>
                  <p className="text-[#8fa3c0] font-medium">Noch kein Trainingsplan</p>
                  <p className="text-sm text-[#5a7090] mt-1">Gustav arbeitet gerade daran.</p>
                </div>
              )}
            </motion.div>
          )}

          {/* Supplementplan */}
          {tab === "Supplementplan" && (
            <motion.div key="Supplementplan" variants={tabContentTransition} initial="hidden" animate="visible" exit="exit">
              {(() => {
                const suppPlans = athlete.supplementPlans?.length ? athlete.supplementPlans : (athlete.supplementPlan ? [athlete.supplementPlan] : []);
                return suppPlans.length > 0 ? (
                  <SupplementList plans={suppPlans} onSetActive={handleSetActiveSupplementPlan} />
                ) : (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <p className="text-4xl mb-4">💊</p>
                    <p className="text-[#8fa3c0] font-medium">Noch kein Supplementplan</p>
                    <p className="text-sm text-[#5a7090] mt-1">Gustav arbeitet gerade daran.</p>
                  </div>
                );
              })()}
            </motion.div>
          )}
        </AnimatePresence>
        <ToolIntroVideo athleteId={athlete.id} toolKey="plaene" title="Einführung: Pläne" position="bottom" seenToolIntros={athlete.seenToolIntros} />
      </div>
    </AppShell>
  );
}
