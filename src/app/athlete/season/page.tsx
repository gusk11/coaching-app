"use client";
import { LoadError } from "@/components/athlete/LoadError";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Athlete } from "@/types";
import { loadAuth, loadAthletes } from "@/lib/store";
import { AppShell } from "@/components/layout/AppShell";
import { LoadingScreen } from "@/components/ui/LoadingScreen";
import { SeasonPlanView } from "@/components/athlete/SeasonPlanView";

export default function AthleteSeasonPage() {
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
      <AppShell role="athlete" title="Jahresplan">
        {loadError ? <LoadError /> : <LoadingScreen />}
      </AppShell>
    );
  }

  return (
    <AppShell role="athlete" title="Jahresplan">
      <div className="max-w-lg mx-auto flex flex-col gap-5">
        <SeasonPlanView athlete={athlete} />
      </div>
    </AppShell>
  );
}
