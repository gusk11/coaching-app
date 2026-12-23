"use client";
import { LoadError } from "@/components/athlete/LoadError";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Athlete } from "@/types";
import { loadAuth, loadAthletes, updateAthlete } from "@/lib/store";
import { showToast } from "@/components/ui/Toast";
import { AppShell } from "@/components/layout/AppShell";
import { AthleteStammdatenForm } from "@/components/athlete/AthleteStammdatenForm";
import { ToolIntroVideo } from "@/components/athlete/ToolIntroVideo";
import { LoadingScreen } from "@/components/ui/LoadingScreen";

export default function AthleteStammdatenPage() {
  const router = useRouter();
  const [athlete, setAthlete] = useState<Athlete | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const auth = loadAuth();
    if (auth.role !== "athlete" || !auth.athleteId) { router.replace("/login"); return; }
    loadAthletes().then((athletes) => {
      const found = athletes.find((a) => a.id === auth.athleteId);
      if (!found) { router.replace("/login"); return; }
      setAthlete(found);
    }).catch(() => setLoadError(true));
  }, [router]);

  if (!athlete) {
    return (
      <AppShell role="athlete" title="Stammdaten">
        {loadError ? <LoadError /> : <LoadingScreen />}
      </AppShell>
    );
  }

  async function handleSave(updates: Partial<Athlete>) {
    try {
      const updated = await updateAthlete(athlete!.id, updates);
      setAthlete(updated.find((a) => a.id === athlete!.id)!);
    } catch (err) {
      showToast("Fehler beim Speichern. Bitte erneut versuchen.", "error");
      throw err; // the autosave status must show the failure
    }
  }

  return (
    <AppShell role="athlete" title="Stammdaten">
      <div className="max-w-lg mx-auto flex flex-col gap-4">
        <ToolIntroVideo athleteId={athlete.id} toolKey="stammdaten" title="Einführung: Stammdaten" position="top" seenToolIntros={athlete.seenToolIntros} />
        <AthleteStammdatenForm athlete={athlete} mode="athlete" onSave={handleSave} />
        <ToolIntroVideo athleteId={athlete.id} toolKey="stammdaten" title="Einführung: Stammdaten" position="bottom" seenToolIntros={athlete.seenToolIntros} />
      </div>
    </AppShell>
  );
}
