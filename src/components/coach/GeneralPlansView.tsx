"use client";
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Athlete, MealPlan, TrainingPlan, SupplementPlan } from "@/types";
import { LoadPlaceholder } from "@/components/coach/LoadStates";
import { MealPlanView } from "@/components/athlete/MealPlanView";
import { TrainingAccordion } from "@/components/athlete/TrainingAccordion";
import { SupplementList } from "@/components/athlete/SupplementList";
import { showToast } from "@/components/ui/Toast";
import { cn, resolveAthleteWeight } from "@/lib/utils";
import { copyMealPlan, copyTrainingPlan, copySupplementPlan } from "@/lib/planClipboard";
import { Upload, Loader2, Pencil, X, Check, Copy, ClipboardPaste, Trash2, Download, HelpCircle } from "lucide-react";

const MealPlanEditor = dynamic(() => import("@/components/coach/MealPlanEditor").then((m) => m.MealPlanEditor), { loading: LoadPlaceholder });
const TrainingEditor = dynamic(() => import("@/components/coach/TrainingEditor").then((m) => m.TrainingEditor), { loading: LoadPlaceholder });
const SupplementEditor = dynamic(() => import("@/components/coach/SupplementEditor").then((m) => m.SupplementEditor), { loading: LoadPlaceholder });

type PlanSubTab = "Ernährung" | "Training" | "Supplements";

async function uploadPlan(
  athleteId: string,
  planType: "training" | "meal" | "supplement",
  file: File,
): Promise<{ warnings: Array<{ path: string; message: string }> }> {
  const text = await file.text();
  let plan: unknown;
  try {
    plan = JSON.parse(text);
  } catch {
    throw new Error("Ungültiges JSON-Format");
  }
  const res = await fetch("/api/import-plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ planType, athleteId, plan }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (data.issues?.length) {
      throw new Error(`Validierungsfehler:\n${(data.issues as string[]).join("\n")}`);
    }
    throw new Error(data.error ?? "Import fehlgeschlagen");
  }
  const data = await res.json().catch(() => ({ warnings: [] }));
  return { warnings: data.warnings ?? [] };
}

const EXAMPLE_PATHS: Record<"training" | "meal" | "supplement", string> = {
  training: "/examples/plan-imports/training.example.json",
  meal: "/examples/plan-imports/nutrition.example.json",
  supplement: "/examples/plan-imports/supplement.example.json",
};

function PlanUploadButton({
  planType,
  athleteId,
  onSuccess,
}: {
  planType: "training" | "meal" | "supplement";
  athleteId: string;
  onSuccess?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const { warnings } = await uploadPlan(athleteId, planType, file);
      if (warnings.length > 0) {
        showToast(
          `Importiert mit ${warnings.length} Hinweis${warnings.length === 1 ? "" : "en"}: ${warnings[0].message}`,
          "success",
        );
      } else {
        showToast("Plan erfolgreich hinzugefügt", "success");
      }
      onSuccess?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Unbekannter Fehler", "error");
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="relative flex items-center gap-1">
      <input ref={inputRef} type="file" accept=".json" className="hidden" onChange={handleFile} />
      <button
        type="button"
        disabled={loading}
        onClick={() => inputRef.current?.click()}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium bg-[#141d2e] border-[#1e2d42] text-[#8fa3c0] hover:border-[#3b82f6]/40 hover:text-[#60a5fa] transition-colors disabled:opacity-50"
      >
        {loading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
        JSON hochladen
      </button>
      <button
        type="button"
        onClick={() => setHelpOpen((v) => !v)}
        aria-label="Format-Hilfe"
        className="p-1.5 rounded-lg border text-xs bg-[#141d2e] border-[#1e2d42] text-[#5a7090] hover:text-[#60a5fa] hover:border-[#3b82f6]/40 transition-colors"
      >
        <HelpCircle size={12} />
      </button>
      {helpOpen && (
        <>
          <button
            type="button"
            aria-label="Hilfe schließen"
            onClick={() => setHelpOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div className="absolute right-0 top-full mt-1 z-50 w-72 rounded-xl bg-[#1a2436] border border-[#243650] shadow-xl p-3 text-xs text-[#8fa3c0] space-y-2">
            <p className="font-medium text-[#f0f4ff]">JSON-Import-Format</p>
            <p>
              Lade eine JSON-Datei mit <code className="text-[#60a5fa]">planType: &quot;{planType}&quot;</code> hoch.
              Namen von Übungen, Lebensmitteln und Supplements werden gegen die Datenbank gematcht
              (unbekannte Einträge werden als Freitext übernommen und als Warnung angezeigt).
            </p>
            <a
              href={EXAMPLE_PATHS[planType]}
              download
              className="flex items-center gap-1.5 text-[#60a5fa] hover:underline"
            >
              <Download size={11} /> Beispiel-Datei herunterladen
            </a>
            <a
              href="/examples/plan-imports/README.md"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-[#60a5fa] hover:underline"
            >
              <HelpCircle size={11} /> Vollständige Format-Spezifikation
            </a>
          </div>
        </>
      )}
    </div>
  );
}

interface Props {
  athlete: Athlete;
  onSaveMealPlan: (plan: MealPlan) => Promise<boolean | void>;
  onDeleteMealPlan: (planId: string) => Promise<void>;
  onSaveTrainingPlan: (plan: TrainingPlan) => Promise<boolean | void>;
  onDeleteTrainingPlan: (planId: string) => Promise<void>;
  onSaveSupplementPlan: (plan: SupplementPlan) => Promise<boolean | void>;
  onDeleteSupplementPlan: (planId: string) => Promise<void>;
  onToggleMealPlanActive: (planId: string) => Promise<void>;
  onToggleTrainingPlanActive: (planId: string) => Promise<void>;
  onToggleSupplementPlanActive: (planId: string) => Promise<void>;
  onPlansImported: () => Promise<void>;
}

function PlanToggleRow({
  title,
  isActive,
  onToggle,
  onCopy,
  onDelete,
  onExport,
}: {
  title: string;
  isActive: boolean;
  onToggle: () => void;
  onCopy: () => void;
  onDelete?: () => void;
  onExport?: () => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between px-3 py-2.5 rounded-xl border",
        isActive ? "bg-[#141d2e] border-[#1e2d42]" : "bg-[#141d2e]/60 border-[#1e2d42]/50",
      )}
    >
      <div className={cn("flex items-center gap-2 min-w-0", !isActive && "opacity-50")}>
        <span className="text-sm text-[#f0f4ff] truncate">{title}</span>
        {isActive ? (
          <span className="px-1.5 py-0.5 rounded-full bg-[#3b82f6]/10 text-[#60a5fa] text-[10px] shrink-0">
            aktiv
          </span>
        ) : (
          <span className="px-1.5 py-0.5 rounded-full bg-[#1e2d42] text-[#5a7090] text-[10px] shrink-0">
            inaktiv
          </span>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={onCopy}
          title="Kopieren"
          className="p-1.5 rounded-lg text-[#5a7090] hover:text-[#60a5fa] hover:bg-[#1e2d42] transition-colors"
        >
          <Copy size={12} />
        </button>
        {onExport && (
          <button
            onClick={onExport}
            title="Als JSON exportieren"
            className="p-1.5 rounded-lg text-[#5a7090] hover:text-[#60a5fa] hover:bg-[#1e2d42] transition-colors"
          >
            <Download size={12} />
          </button>
        )}
        {onDelete && (
          <button
            onClick={onDelete}
            title="Löschen"
            className="p-1.5 rounded-lg text-[#5a7090] hover:text-[#ef4444] hover:bg-[#ef4444]/10 transition-colors"
          >
            <Trash2 size={12} />
          </button>
        )}
        <button
          onClick={onToggle}
          title={isActive ? "Deaktivieren" : "Aktivieren"}
          className={cn(
            "p-1.5 rounded-lg transition-colors",
            isActive
              ? "text-[#5a7090] hover:text-[#ef4444] hover:bg-[#ef4444]/10"
              : "text-[#5a7090] hover:text-[#10b981] hover:bg-[#10b981]/10",
          )}
        >
          {isActive ? <X size={14} /> : <Check size={14} />}
        </button>
      </div>
    </div>
  );
}

export function GeneralPlansView({
  athlete,
  onSaveMealPlan,
  onDeleteMealPlan,
  onSaveTrainingPlan,
  onDeleteTrainingPlan,
  onSaveSupplementPlan,
  onDeleteSupplementPlan,
  onToggleMealPlanActive,
  onToggleTrainingPlanActive,
  onToggleSupplementPlanActive,
  onPlansImported,
}: Props) {
  const [subTab, setSubTab] = useState<PlanSubTab>("Ernährung");
  const [editingNutrition, setEditingNutrition] = useState(false);
  const [editingTraining, setEditingTraining] = useState(false);
  const [editingSupplements, setEditingSupplements] = useState(false);
  const [clipboardMeal, setClipboardMeal] = useState<MealPlan | null>(null);
  const [clipboardTraining, setClipboardTraining] = useState<TrainingPlan | null>(null);
  const [clipboardSupplement, setClipboardSupplement] = useState<SupplementPlan | null>(null);
  const [deleteConfirmTrainingId, setDeleteConfirmTrainingId] = useState<string | null>(null);
  const [deleteConfirmMealId, setDeleteConfirmMealId] = useState<string | null>(null);
  const [deleteConfirmSupplementId, setDeleteConfirmSupplementId] = useState<string | null>(null);

  const mealPlans = athlete.mealPlans ?? [];
  const trainingPlans = athlete.trainingPlans?.length
    ? athlete.trainingPlans
    : athlete.trainingPlan
      ? [athlete.trainingPlan]
      : [];
  const suppPlans = athlete.supplementPlans?.length
    ? athlete.supplementPlans
    : athlete.supplementPlan
      ? [athlete.supplementPlan]
      : [];

  const activeMealPlans = mealPlans.filter((p) => p.isActive !== false);
  const activeTrainingPlans = trainingPlans.filter((p) => p.isActive !== false);
  const activeSuppPlans = suppPlans.filter((p) => p.isActive !== false);

  function handleCopyMealPlan(plan: MealPlan) {
    copyMealPlan(plan);
    setClipboardMeal(plan);
    showToast(`"${plan.title}" kopiert.`, "success");
  }

  async function handlePasteMealPlan() {
    if (!clipboardMeal) return;
    await onSaveMealPlan({ ...clipboardMeal, id: crypto.randomUUID(), athleteId: athlete.id });
  }

  function handleCopyTrainingPlan(plan: TrainingPlan) {
    copyTrainingPlan(plan);
    setClipboardTraining(plan);
    showToast(`"${plan.title}" kopiert.`, "success");
  }

  async function handlePasteTrainingPlan() {
    if (!clipboardTraining) return;
    await onSaveTrainingPlan({ ...clipboardTraining, id: crypto.randomUUID(), athleteId: athlete.id });
  }

  function handleCopySupplementPlan(plan: SupplementPlan) {
    copySupplementPlan(plan);
    setClipboardSupplement(plan);
    showToast("Supplementplan kopiert.", "success");
  }

  async function handlePasteSupplementPlan() {
    if (!clipboardSupplement) return;
    await onSaveSupplementPlan({ ...clipboardSupplement, id: crypto.randomUUID(), athleteId: athlete.id });
  }

  function downloadPlanJson(plan: { title?: string }, prefix: string) {
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeTitle = (plan.title ?? prefix).replace(/\s+/g, "_");
    a.download = `${prefix}_${safeTitle}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportTrainingPlan(plan: TrainingPlan) {
    downloadPlanJson(plan, "trainingsplan");
  }

  function handleExportMealPlan(plan: MealPlan) {
    downloadPlanJson(plan, "ernaehrungsplan");
  }

  function handleExportSupplementPlan(plan: SupplementPlan) {
    downloadPlanJson(plan, "supplementplan");
  }

  async function handleDeleteTrainingPlan(planId: string) {
    await onDeleteTrainingPlan(planId);
    setDeleteConfirmTrainingId(null);
  }

  async function handleDeleteMealPlan(planId: string) {
    await onDeleteMealPlan(planId);
    setDeleteConfirmMealId(null);
  }

  async function handleDeleteSupplementPlan(planId: string) {
    await onDeleteSupplementPlan(planId);
    setDeleteConfirmSupplementId(null);
  }


  const subTabs: PlanSubTab[] = ["Ernährung", "Training", "Supplements"];

  const headerBtn = (editing: boolean, onToggle: () => void) => (
    <button
      onClick={onToggle}
      className={cn(
        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all",
        editing
          ? "bg-[#ef4444]/10 border-[#ef4444]/30 text-[#ef4444]"
          : "bg-[#141d2e] border-[#1e2d42] text-[#8fa3c0] hover:border-[#3b82f6]/40 hover:text-[#60a5fa]",
      )}
    >
      {editing ? <><X size={12} /> Bearbeitung beenden</> : <><Pencil size={12} /> Bearbeiten</>}
    </button>
  );

  const emptyState = (label: string, onEdit: () => void) => (
    <div className="text-center py-8">
      <p className="text-[#5a7090] mb-4">{label}</p>
      <button
        onClick={onEdit}
        className="px-4 py-2 rounded-xl bg-[#3b82f6]/10 border border-[#3b82f6]/30 text-[#60a5fa] text-sm hover:bg-[#3b82f6]/20 transition-colors"
      >
        Plan erstellen
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Sub-tab bar */}
      <div className="flex gap-1">
        {subTabs.map((t) => (
          <button
            key={t}
            onClick={() => setSubTab(t)}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
              subTab === t ? "bg-[#1e2d42] text-[#f0f4ff]" : "text-[#5a7090] hover:text-[#8fa3c0]",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {/* ── Ernährung ── */}
      {subTab === "Ernährung" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#f0f4ff]">Ernährungspläne</p>
            <div className="flex items-center gap-1.5">
              {clipboardMeal && !editingNutrition && (
                <button
                  onClick={handlePasteMealPlan}
                  title={`"${clipboardMeal.title}" einfügen`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium bg-[#141d2e] border-[#22c55e]/30 text-[#4ade80] hover:bg-[#22c55e]/10 transition-all"
                >
                  <ClipboardPaste size={12} /> Einfügen
                </button>
              )}
              {!editingNutrition && (
                <PlanUploadButton planType="meal" athleteId={athlete.id} onSuccess={onPlansImported} />
              )}
              {headerBtn(editingNutrition, () => setEditingNutrition((v) => !v))}
            </div>
          </div>

          {editingNutrition ? (
            <MealPlanEditor
              plans={mealPlans}
              athleteId={athlete.id}
              onSavePlan={onSaveMealPlan}
              onDeletePlan={onDeleteMealPlan}
              athleteWeight={resolveAthleteWeight(athlete)}
            />
          ) : mealPlans.length > 0 ? (
            <>
              <div className="flex flex-col gap-1.5">
                {mealPlans.map((plan) => (
                  <PlanToggleRow
                    key={plan.id}
                    title={plan.title}
                    isActive={plan.isActive !== false}
                    onToggle={() => onToggleMealPlanActive(plan.id)}
                    onCopy={() => handleCopyMealPlan(plan)}
                    onExport={() => handleExportMealPlan(plan)}
                    onDelete={() => setDeleteConfirmMealId(plan.id)}
                  />
                ))}
              </div>
              {activeMealPlans.length > 0 && (
                <MealPlanView plans={activeMealPlans} athleteWeight={resolveAthleteWeight(athlete)} />
              )}
            </>
          ) : (
            emptyState("Noch kein Ernährungsplan zugewiesen.", () => setEditingNutrition(true))
          )}
        </div>
      )}

      {/* ── Training ── */}
      {subTab === "Training" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#f0f4ff]">Trainingspläne</p>
            <div className="flex items-center gap-1.5">
              {clipboardTraining && !editingTraining && (
                <button
                  onClick={handlePasteTrainingPlan}
                  title={`"${clipboardTraining.title}" einfügen`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium bg-[#141d2e] border-[#22c55e]/30 text-[#4ade80] hover:bg-[#22c55e]/10 transition-all"
                >
                  <ClipboardPaste size={12} /> Einfügen
                </button>
              )}
              {trainingPlans.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleExportTrainingPlan(activeTrainingPlans[0] ?? trainingPlans[0])}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium bg-[#141d2e] border-[#1e2d42] text-[#8fa3c0] hover:border-[#3b82f6]/40 hover:text-[#60a5fa] transition-colors"
                >
                  <Download size={12} /> JSON exportieren
                </button>
              )}
              {!editingTraining && (
                <PlanUploadButton planType="training" athleteId={athlete.id} onSuccess={onPlansImported} />
              )}
              {headerBtn(editingTraining, () => setEditingTraining((v) => !v))}
            </div>
          </div>

          {editingTraining ? (
            <TrainingEditor
              plan={trainingPlans.find((p) => p.isActive !== false) ?? trainingPlans[0]}
              athleteId={athlete.id}
              onSave={onSaveTrainingPlan}
            />
          ) : trainingPlans.length > 0 ? (
            <>
              <div className="flex flex-col gap-1.5">
                {trainingPlans.map((plan) => (
                  <PlanToggleRow
                    key={plan.id}
                    title={plan.title}
                    isActive={plan.isActive !== false}
                    onToggle={() => onToggleTrainingPlanActive(plan.id)}
                    onCopy={() => handleCopyTrainingPlan(plan)}
                    onExport={() => handleExportTrainingPlan(plan)}
                    onDelete={() => setDeleteConfirmTrainingId(plan.id)}
                  />
                ))}
              </div>
              {(() => {
                const ap = activeTrainingPlans[0];
                return ap && (ap.schritteProTag || ap.cardioMinuten) ? (
                  <div className="p-4 rounded-2xl bg-[#141d2e] border border-[#1e2d42]">
                    <p className="text-xs text-[#5a7090] uppercase tracking-widest mb-2">Cardio-Vorgaben</p>
                    <p className="text-sm text-[#8fa3c0]">
                      {[
                        ap.schritteProTag
                          ? `${ap.schritteProTag.toLocaleString("de-DE")} Schritte/Tag`
                          : null,
                        ap.cardioMinuten
                          ? `${ap.cardioMinuten} Min Cardio ${ap.cardioFrequenz === "taeglich" ? "täglich" : "pro Woche"}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                ) : null;
              })()}
              <TrainingAccordion
                plans={activeTrainingPlans.length > 0 ? activeTrainingPlans : trainingPlans}
              />
            </>
          ) : (
            emptyState("Noch kein Trainingsplan zugewiesen.", () => setEditingTraining(true))
          )}
        </div>
      )}

      {/* Delete training plan confirmation */}
      {deleteConfirmTrainingId && (() => {
        const plan = trainingPlans.find((p) => p.id === deleteConfirmTrainingId);
        return (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#141d2e] border border-[#1e2d42] rounded-2xl p-6 max-w-sm w-full shadow-xl">
              <h3 className="text-sm font-semibold text-[#f0f4ff] mb-1.5">Trainingsplan löschen</h3>
              <p className="text-xs text-[#8fa3c0] mb-5">
                „{plan?.title}" unwiderruflich löschen?
              </p>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmTrainingId(null)}
                  className="px-4 py-2 text-xs rounded-lg border border-[#1e2d42] text-[#8fa3c0] hover:bg-[#1e2d42] transition-colors"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTrainingPlan(deleteConfirmTrainingId)}
                  className="px-4 py-2 text-xs rounded-lg bg-[#ef4444]/10 border border-[#ef4444]/30 text-[#ef4444] hover:bg-[#ef4444]/20 transition-colors font-medium"
                >
                  Löschen
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete meal plan confirmation */}
      {deleteConfirmMealId && (() => {
        const plan = mealPlans.find((p) => p.id === deleteConfirmMealId);
        return (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#141d2e] border border-[#1e2d42] rounded-2xl p-6 max-w-sm w-full shadow-xl">
              <h3 className="text-sm font-semibold text-[#f0f4ff] mb-1.5">Ernährungsplan löschen</h3>
              <p className="text-xs text-[#8fa3c0] mb-5">
                „{plan?.title}" unwiderruflich löschen?
              </p>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmMealId(null)}
                  className="px-4 py-2 text-xs rounded-lg border border-[#1e2d42] text-[#8fa3c0] hover:bg-[#1e2d42] transition-colors"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteMealPlan(deleteConfirmMealId)}
                  className="px-4 py-2 text-xs rounded-lg bg-[#ef4444]/10 border border-[#ef4444]/30 text-[#ef4444] hover:bg-[#ef4444]/20 transition-colors font-medium"
                >
                  Löschen
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete supplement plan confirmation */}
      {deleteConfirmSupplementId && (() => {
        const plan = suppPlans.find((p) => p.id === deleteConfirmSupplementId);
        return (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#141d2e] border border-[#1e2d42] rounded-2xl p-6 max-w-sm w-full shadow-xl">
              <h3 className="text-sm font-semibold text-[#f0f4ff] mb-1.5">Supplementplan löschen</h3>
              <p className="text-xs text-[#8fa3c0] mb-5">
                „{plan?.title ?? "Supplementplan"}" unwiderruflich löschen?
              </p>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmSupplementId(null)}
                  className="px-4 py-2 text-xs rounded-lg border border-[#1e2d42] text-[#8fa3c0] hover:bg-[#1e2d42] transition-colors"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSupplementPlan(deleteConfirmSupplementId)}
                  className="px-4 py-2 text-xs rounded-lg bg-[#ef4444]/10 border border-[#ef4444]/30 text-[#ef4444] hover:bg-[#ef4444]/20 transition-colors font-medium"
                >
                  Löschen
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Supplements ── */}
      {subTab === "Supplements" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#f0f4ff]">Supplementpläne</p>
            <div className="flex items-center gap-1.5">
              {clipboardSupplement && !editingSupplements && (
                <button
                  onClick={handlePasteSupplementPlan}
                  title="Supplementplan einfügen"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium bg-[#141d2e] border-[#22c55e]/30 text-[#4ade80] hover:bg-[#22c55e]/10 transition-all"
                >
                  <ClipboardPaste size={12} /> Einfügen
                </button>
              )}
              {!editingSupplements && (
                <PlanUploadButton planType="supplement" athleteId={athlete.id} onSuccess={onPlansImported} />
              )}
              {headerBtn(editingSupplements, () => setEditingSupplements((v) => !v))}
            </div>
          </div>

          {editingSupplements ? (
            <SupplementEditor
              plan={athlete.supplementPlan}
              athleteId={athlete.id}
              onSave={onSaveSupplementPlan}
            />
          ) : suppPlans.length > 0 ? (
            <>
              <div className="flex flex-col gap-1.5">
                {suppPlans.map((plan) => (
                  <PlanToggleRow
                    key={plan.id}
                    title={plan.title ?? "Supplementplan"}
                    isActive={plan.isActive !== false}
                    onToggle={() => onToggleSupplementPlanActive(plan.id)}
                    onCopy={() => handleCopySupplementPlan(plan)}
                    onExport={() => handleExportSupplementPlan(plan)}
                    onDelete={() => setDeleteConfirmSupplementId(plan.id)}
                  />
                ))}
              </div>
              {activeSuppPlans.length > 0 && <SupplementList plans={activeSuppPlans} />}
            </>
          ) : (
            emptyState("Noch kein Supplementplan zugewiesen.", () => setEditingSupplements(true))
          )}
        </div>
      )}
    </div>
  );
}
