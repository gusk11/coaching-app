"use client";
import { useState } from "react";
import { Athlete, AthleteProfile } from "@/types";
import { AthleteStammdatenForm } from "@/components/athlete/AthleteStammdatenForm";
import { showToast } from "@/components/ui/Toast";
import { cn, copyTextToClipboard } from "@/lib/utils";
import { CopyContextModal } from "@/components/coach/CopyContextModal";
import { getExportContextData, getExportContextText } from "@/lib/store";
import { Copy, Loader2 } from "lucide-react";

interface Props {
  athlete: Athlete;
  onSave: (updates: Partial<Athlete>) => void;
  onSaveProfile?: (profile: AthleteProfile) => void;
}

export function AthleteProfileEditor({ athlete, onSave, onSaveProfile }: Props) {
  const [copyingContext, setCopyingContext] = useState(false);
  const [fallbackText, setFallbackText] = useState<string | null>(null);

  async function handleCopyContext() {
    setCopyingContext(true);
    let text: string;
    try {
      text = getExportContextText(athlete.id, await getExportContextData(athlete.id));
    } catch {
      showToast("Export fehlgeschlagen", "error");
      setCopyingContext(false);
      return;
    }
    setCopyingContext(false);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      showToast("Kontext in Zwischenablage kopiert", "success");
    } else {
      setFallbackText(text);
    }
  }

  return (
    <>
      {fallbackText !== null && (
        <CopyContextModal text={fallbackText} onClose={() => setFallbackText(null)} />
      )}
      <div className="flex flex-col gap-4">
        {athlete.athleteNumber && (
          <div className="px-4 py-2.5 rounded-2xl bg-[#141d2e] border border-[#1e2d42] flex items-center justify-between text-sm">
            <span className="text-[#5a7090]">Athleten-ID</span>
            <span className="text-[#f0f4ff] font-mono tracking-widest">{athlete.athleteNumber}</span>
          </div>
        )}
        <div className="p-4 rounded-2xl bg-[#141d2e] border border-[#1e2d42] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#f0f4ff]">Planbearbeitung erlauben</p>
            <p className="text-xs text-[#5a7090] mt-0.5">
              Athlet kann Vorschläge für Trainings- und Ernährungsplan einreichen
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSave({ planBearbeitungErlaubt: !athlete.planBearbeitungErlaubt })}
            aria-label="Planbearbeitung erlauben"
            className={cn(
              "relative w-11 h-6 rounded-full transition-colors shrink-0",
              athlete.planBearbeitungErlaubt ? "bg-[#3b82f6]" : "bg-[#1e2d42]"
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all",
                athlete.planBearbeitungErlaubt ? "left-5" : "left-0.5"
              )}
            />
          </button>
        </div>

        {/* Claude context export (the plan import is in the tab "Pläne") */}
        <div className="p-4 rounded-2xl bg-[#141d2e] border border-[#1e2d42] flex flex-col gap-3">
          <div>
            <p className="text-sm font-medium text-[#f0f4ff]">Pläne mit Claude erstellen</p>
            <p className="text-xs text-[#5a7090] mt-0.5">
              Kontext kopieren, in Claude einfügen, JSON-Plan generieren lassen und im Tab „Pläne“ importieren.
            </p>
          </div>
          <button
            type="button"
            disabled={copyingContext}
            onClick={handleCopyContext}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1d4ed8]/10 border border-[#3b82f6]/30 text-xs text-[#60a5fa] hover:bg-[#1d4ed8]/20 transition-colors disabled:opacity-50 self-start"
          >
            {copyingContext ? <Loader2 size={13} className="animate-spin" /> : <Copy size={13} />}
            Kontext für Claude kopieren
          </button>
        </div>

        <AthleteStammdatenForm athlete={athlete} mode="coach" onSave={onSave} onSaveProfile={onSaveProfile} />
      </div>
    </>
  );
}
