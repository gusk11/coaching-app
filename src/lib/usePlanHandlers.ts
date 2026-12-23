"use client";
import { Dispatch, SetStateAction } from "react";
import { Athlete, MealPlan, SupplementPlan, TrainingPlan } from "@/types";
import {
  getAthlete, saveSupplementPlanEntry, saveTrainingPlanEntry, toggleMealPlanActive,
  toggleSupplementPlanActive, toggleTrainingPlanActive, updateAthlete,
} from "@/lib/store";
import { showToast } from "@/components/ui/Toast";

/** Save/delete/toggle handlers for GeneralPlansView, shared by the athlete page and the check-in view. */
export function usePlanHandlers(athlete: Athlete | null, setAthlete: Dispatch<SetStateAction<Athlete | null>>) {
  // Delete and meal save re-read the athlete first, so a stale page cannot overwrite other plans.
  async function saveMealPlan(plan: MealPlan): Promise<boolean> {
    try {
      const currentPlans = (await getAthlete(athlete!.id)).mealPlans ?? [];
      const exists = currentPlans.some(p => p.id === plan.id);
      const newPlans = exists
        ? currentPlans.map(p => p.id === plan.id ? plan : p)
        : [...currentPlans, plan];
      const updated = await updateAthlete(athlete!.id, { mealPlans: newPlans });
      setAthlete(updated.find((a) => a.id === athlete!.id)!);
      showToast("Ernährungsplan gespeichert.", "success");
      return true;
    } catch {
      showToast("Fehler beim Speichern. Bitte erneut versuchen.", "error");
      return false;
    }
  }

  async function deleteMealPlan(planId: string) {
    const previous = athlete;
    setAthlete((prev) => prev ? { ...prev, mealPlans: (prev.mealPlans ?? []).filter(p => p.id !== planId) } : prev);
    try {
      const fresh = await getAthlete(athlete!.id);
      const updated = await updateAthlete(athlete!.id, { mealPlans: (fresh.mealPlans ?? []).filter(p => p.id !== planId) });
      setAthlete(updated.find((a) => a.id === athlete!.id)!);
    } catch {
      setAthlete(previous);
      showToast("Fehler beim Löschen. Bitte erneut versuchen.", "error");
    }
  }

  async function saveTrainingPlan(plan: TrainingPlan): Promise<boolean> {
    try {
      const updated = await saveTrainingPlanEntry(athlete!.id, plan);
      setAthlete(updated.find((a) => a.id === athlete!.id)!);
      showToast("Trainingsplan gespeichert.", "success");
      return true;
    } catch {
      showToast("Fehler beim Speichern. Bitte erneut versuchen.", "error");
      return false;
    }
  }

  async function deleteTrainingPlan(planId: string) {
    const previous = athlete;
    setAthlete((prev) => prev ? { ...prev, trainingPlans: (prev.trainingPlans ?? []).filter((p) => p.id !== planId) } : prev);
    try {
      const fresh = await getAthlete(athlete!.id);
      const plans = (fresh.trainingPlans ?? []).filter((p) => p.id !== planId);
      const current = fresh.trainingPlan?.id === planId
        ? plans.find((p) => p.isActive !== false) ?? plans[0]
        : fresh.trainingPlan;
      const updated = await updateAthlete(athlete!.id, { trainingPlans: plans, trainingPlan: current });
      setAthlete(updated.find((a) => a.id === athlete!.id)!);
      showToast("Trainingsplan gelöscht.", "success");
    } catch {
      setAthlete(previous);
      showToast("Fehler beim Löschen. Bitte erneut versuchen.", "error");
    }
  }

  async function saveSupplementPlan(plan: SupplementPlan): Promise<boolean> {
    try {
      const updated = await saveSupplementPlanEntry(athlete!.id, plan);
      setAthlete(updated.find((a) => a.id === athlete!.id)!);
      showToast("Supplement-Plan gespeichert.", "success");
      return true;
    } catch {
      showToast("Fehler beim Speichern. Bitte erneut versuchen.", "error");
      return false;
    }
  }

  async function deleteSupplementPlan(planId: string) {
    const previous = athlete;
    setAthlete((prev) => prev ? { ...prev, supplementPlans: (prev.supplementPlans ?? []).filter((p) => p.id !== planId) } : prev);
    try {
      const fresh = await getAthlete(athlete!.id);
      const plans = (fresh.supplementPlans ?? []).filter((p) => p.id !== planId);
      const current = fresh.supplementPlan?.id === planId
        ? plans.find((p) => p.isActive !== false) ?? plans[0]
        : fresh.supplementPlan;
      const updated = await updateAthlete(athlete!.id, { supplementPlans: plans, supplementPlan: current });
      setAthlete(updated.find((a) => a.id === athlete!.id)!);
      showToast("Supplementplan gelöscht.", "success");
    } catch {
      setAthlete(previous);
      showToast("Fehler beim Löschen. Bitte erneut versuchen.", "error");
    }
  }

  async function handleToggleMealPlanActive(planId: string) {
    const previous = athlete;
    try {
      const updated = await toggleMealPlanActive(athlete!.id, planId);
      setAthlete(updated.find((a) => a.id === athlete!.id)!);
    } catch {
      setAthlete(previous);
      showToast("Fehler beim Umschalten des Plans.", "error");
    }
  }

  async function handleToggleTrainingPlanActive(planId: string) {
    const previous = athlete;
    try {
      const updated = await toggleTrainingPlanActive(athlete!.id, planId);
      setAthlete(updated.find((a) => a.id === athlete!.id)!);
    } catch {
      setAthlete(previous);
      showToast("Fehler beim Umschalten des Plans.", "error");
    }
  }

  async function handleToggleSupplementPlanActive(planId: string) {
    const previous = athlete;
    try {
      const updated = await toggleSupplementPlanActive(athlete!.id, planId);
      setAthlete(updated.find((a) => a.id === athlete!.id)!);
    } catch {
      setAthlete(previous);
      showToast("Fehler beim Umschalten des Plans.", "error");
    }
  }

  return {
    onSaveMealPlan: saveMealPlan,
    onDeleteMealPlan: deleteMealPlan,
    onSaveTrainingPlan: saveTrainingPlan,
    onDeleteTrainingPlan: deleteTrainingPlan,
    onSaveSupplementPlan: saveSupplementPlan,
    onDeleteSupplementPlan: deleteSupplementPlan,
    onToggleMealPlanActive: handleToggleMealPlanActive,
    onToggleTrainingPlanActive: handleToggleTrainingPlanActive,
    onToggleSupplementPlanActive: handleToggleSupplementPlanActive,
    onPlansImported: async () => {
      setAthlete(await getAthlete(athlete!.id));
    },
  };
}
