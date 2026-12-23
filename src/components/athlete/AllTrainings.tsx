"use client";
import { useState, useMemo, useCallback } from "react";
import { useAutosave } from "@/lib/useAutosave";
import { SaveStatusIndicator } from "@/components/ui/SaveStatusIndicator";
import { TrainingLog, TrainingExerciseLog, TrainingSetLog } from "@/types";
import { Athlete } from "@/types";
import { ChevronDown, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { Tooltip } from "@/components/ui/Tooltip";
import { updateTrainingLog, deleteTrainingLog } from "@/lib/store";
import { showToast } from "@/components/ui/Toast";

interface Props {
  trainingLogs: TrainingLog[];
  athleteId: string;
  onUpdate: (athletes: Athlete[]) => void;
  onRepeatLog?: (log: TrainingLog) => void;
  mode?: "athlete" | "coach";
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("de-DE", {
    weekday: "short", day: "2-digit", month: "short", year: "numeric",
  });
}

function totalSets(log: TrainingLog): number {
  return log.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
}

function totalVolume(log: TrainingLog): number | null {
  let vol = 0, hasData = false;
  for (const ex of log.exercises)
    for (const s of ex.sets) {
      if (s.weightLeft != null && s.repsLeft != null) {
        vol += s.weightLeft * s.repsLeft + (s.weightRight ?? s.weightLeft) * (s.repsRight ?? s.repsLeft);
        hasData = true;
      } else if (s.weight != null && s.reps != null) {
        vol += s.weight * s.reps;
        hasData = true;
      }
    }
  return hasData ? Math.round(vol) : null;
}

function formatDuration(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return h > 0 ? `${h}h ${m}min` : `${m} min`;
}

function toInput(n: number | null | undefined): string {
  return n != null ? String(n) : "";
}

function toMinutes(secs: number | undefined): string {
  return secs != null ? String(Math.round(secs / 60)) : "";
}

const NUMBER_FIELDS = ["weight", "reps", "rir", "weightLeft", "repsLeft", "weightRight", "repsRight"] as const;

// ─── Edit types ───────────────────────────────────────────────────────────────

// `orig` keeps the stored set/exercise so editing never drops fields without an input.
interface EditSet { weight: string; reps: string; rir: string; notes: string; weightLeft: string; repsLeft: string; weightRight: string; repsRight: string; orig?: TrainingSetLog; }
interface EditExercise { exerciseId: string; exerciseName: string; laterality?: "bilateral" | "unilateral"; sets: EditSet[]; orig?: TrainingExerciseLog; }
interface EditState {
  logId: string;
  date: string;
  trainingDayName: string;
  note: string;
  durationMinutes: string;
  exercises: EditExercise[];
}

function logToEditState(log: TrainingLog): EditState {
  return {
    logId: log.id,
    date: log.date,
    trainingDayName: log.trainingDayName,
    note: log.note ?? "",
    durationMinutes: toMinutes(log.durationSeconds),
    exercises: log.exercises.map((ex) => ({
      orig: ex,
      exerciseId: ex.exerciseId,
      exerciseName: ex.exerciseName,
      laterality: ex.laterality,
      sets: ex.sets.map((s) => ({
        orig: s,
        weight: toInput(s.weight),
        reps: toInput(s.reps),
        rir: toInput(s.rir),
        notes: s.notes ?? "",
        weightLeft: toInput(s.weightLeft),
        repsLeft: toInput(s.repsLeft),
        weightRight: toInput(s.weightRight),
        repsRight: toInput(s.repsRight),
      })),
    })),
  };
}

function editSetToLog(s: EditSet, setNumber: number): TrainingSetLog {
  const set: TrainingSetLog = { ...(s.orig ?? { weight: null, reps: null, rir: null }), setNumber };
  for (const key of NUMBER_FIELDS) {
    if (s[key] !== toInput(s.orig?.[key])) set[key] = s[key] === "" ? null : Number(s[key]);
  }
  if (s.notes !== (s.orig?.notes ?? "")) set.notes = s.notes || undefined;
  return set;
}

function editStateToLog(state: EditState, original: TrainingLog): TrainingLog {
  return {
    ...original,
    date: state.date,
    trainingDayName: state.trainingDayName,
    note: state.note || undefined,
    durationSeconds: state.durationMinutes === toMinutes(original.durationSeconds)
      ? original.durationSeconds
      : state.durationMinutes ? Number(state.durationMinutes) * 60 : undefined,
    exercises: state.exercises.map(({ orig, exerciseId, exerciseName, laterality, sets }) => ({
      ...orig,
      exerciseId,
      exerciseName,
      laterality,
      sets: sets.map((s, i) => editSetToLog(s, i + 1)),
    })),
  };
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AllTrainings({ trainingLogs, athleteId, onUpdate, onRepeatLog, mode = "athlete" }: Props) {
  const sorted = useMemo(
    () => [...trainingLogs].sort((a, b) => b.date.localeCompare(a.date)),
    [trainingLogs]
  );
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [editState, setEditState] = useState<EditState | null>(null);
  // Autosave only after a real change, not on opening the form.
  const [dirty, setDirty] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const editSaveFn = useCallback(
    async (state: EditState | null) => {
      if (!state) return;
      const original = trainingLogs.find((l) => l.id === state.logId);
      if (!original) return;
      const updated = editStateToLog(state, original);
      try {
        onUpdate(await updateTrainingLog(athleteId, updated));
      } catch (err) {
        showToast("Änderung konnte nicht gespeichert werden.", "error");
        throw err;
      }
    },
    [trainingLogs, athleteId, onUpdate]
  );
  const { status: editSaveStatus, flush: flushEdit } = useAutosave({
    value: editState,
    save: editSaveFn,
    debounceMs: 1500,
    isValid: dirty && editState !== null,
  });

  function toggleOpen(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function requestDelete(id: string) {
    await flushEdit();
    setConfirmDeleteId(id);
    setEditState(null);
  }

  function cancelDelete() { setConfirmDeleteId(null); }

  async function confirmDelete() {
    if (!confirmDeleteId) return;
    const id = confirmDeleteId;
    setConfirmDeleteId(null);
    try {
      const athletes = await deleteTrainingLog(athleteId, id);
      onUpdate(athletes);
    } catch {
      showToast("Training konnte nicht gelöscht werden.", "error");
    }
  }

  async function startEdit(log: TrainingLog) {
    await flushEdit();
    setDirty(false);
    setEditState(logToEditState(log));
    setOpenIds((prev) => new Set([...prev, log.id]));
  }

  async function cancelEdit() {
    await flushEdit();
    setEditState(null);
  }

  // ── Edit state mutators ────────────────────────────────────────────────────

  function changeEdit(update: (prev: EditState | null) => EditState | null) {
    setDirty(true);
    setEditState(update);
  }

  function setField<K extends keyof EditState>(key: K, value: EditState[K]) {
    changeEdit((prev) => prev ? { ...prev, [key]: value } : prev);
  }

  function setExName(exIdx: number, name: string) {
    changeEdit((prev) => {
      if (!prev) return prev;
      return { ...prev, exercises: prev.exercises.map((ex, i) => i === exIdx ? { ...ex, exerciseName: name } : ex) };
    });
  }

  function setSetField(exIdx: number, setIdx: number, field: keyof EditSet, value: string) {
    changeEdit((prev) => {
      if (!prev) return prev;
      const exercises = prev.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        return { ...ex, sets: ex.sets.map((s, j) => j === setIdx ? { ...s, [field]: value } : s) };
      });
      return { ...prev, exercises };
    });
  }

  function addSet(exIdx: number) {
    changeEdit((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex, i) =>
          i !== exIdx ? ex : { ...ex, sets: [...ex.sets, { weight: "", reps: "", rir: "", notes: "", weightLeft: "", repsLeft: "", weightRight: "", repsRight: "" }] }
        ),
      };
    });
  }

  function removeSet(exIdx: number, setIdx: number) {
    changeEdit((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex, i) =>
          i !== exIdx ? ex : { ...ex, sets: ex.sets.filter((_, j) => j !== setIdx) }
        ),
      };
    });
  }

  function removeExercise(exIdx: number) {
    changeEdit((prev) => prev ? { ...prev, exercises: prev.exercises.filter((_, i) => i !== exIdx) } : prev);
  }

  function addExercise() {
    changeEdit((prev) =>
      prev ? {
        ...prev,
        exercises: [...prev.exercises, {
          exerciseId: `ex-custom-${Date.now()}`,
          exerciseName: "",
          sets: [{ weight: "", reps: "", rir: "", notes: "", weightLeft: "", repsLeft: "", weightRight: "", repsRight: "" }],
        }],
      } : prev
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  if (sorted.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-[#141d2e] border border-[#1e2d42] text-center">
        <p className="text-3xl mb-3">🏋️</p>
        <p className="text-sm font-medium text-[#8fa3c0]">Noch keine abgeschlossenen Trainings vorhanden.</p>
        {mode === "athlete" && (
          <p className="text-xs text-[#5a7090] mt-1">Tracke dein erstes Training im Tab „Training tracken".</p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-[#5a7090] uppercase tracking-widest px-1">
        {sorted.length} {sorted.length === 1 ? "Training" : "Trainings"}
      </p>

      {sorted.map((log) => {
        const open = openIds.has(log.id);
        const editing = editState?.logId === log.id;
        const confirming = confirmDeleteId === log.id;
        const sets = totalSets(log);
        const vol = totalVolume(log);

        return (
          <div key={log.id} className={`rounded-2xl bg-[#141d2e] border overflow-hidden transition-colors ${confirming ? "border-[#ef4444]/40" : "border-[#1e2d42]"}`}>
            {/* Header */}
            <div className="px-4 py-3">
              <div className="flex items-start gap-2">
                <button
                  onClick={() => !editing && !confirming && toggleOpen(log.id)}
                  className="flex-1 text-left min-w-0"
                  disabled={editing || confirming}
                >
                  <p className="text-xs text-[#5a7090]">{formatDate(log.date)}</p>
                  <p className="text-sm font-semibold text-[#f0f4ff] mt-0.5 truncate">{log.trainingDayName}</p>
                  <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-[#5a7090] mt-1">
                    <span>{log.exercises.length} Übungen</span>
                    <span>·</span>
                    <span>{sets} Sätze</span>
                    {log.durationSeconds != null && (
                      <><span>·</span><span>{formatDuration(log.durationSeconds)}</span></>
                    )}
                    {vol != null && (
                      <><span>·</span><span>{vol >= 1000 ? `${(vol / 1000).toFixed(1)}t` : `${vol} kg`} Vol.</span></>
                    )}
                  </div>
                </button>
                {!editing && !confirming && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Tooltip label="Training löschen">
                      <button
                        onClick={() => requestDelete(log.id)}
                        aria-label="Training löschen"
                        className="p-1.5 text-[#5a7090] hover:text-[#ef4444] transition-colors rounded-lg hover:bg-[#ef4444]/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </Tooltip>
                    {mode === "athlete" && onRepeatLog && (
                      <Tooltip label="Nochmal ausführen">
                        <button
                          onClick={() => onRepeatLog(log)}
                          aria-label="Nochmal ausführen"
                          className="p-1.5 text-[#5a7090] hover:text-[#10b981] transition-colors rounded-lg hover:bg-[#10b981]/10"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    )}
                    <button
                      onClick={() => startEdit(log)}
                      className="text-xs px-2.5 py-1 rounded-lg border border-[#1e2d42] text-[#8fa3c0] hover:text-[#f0f4ff] hover:border-[#3b82f6] transition-colors"
                    >
                      Bearbeiten
                    </button>
                    <Tooltip label="Details ein-/ausblenden">
                      <button onClick={() => toggleOpen(log.id)} aria-label="Details ein-/ausblenden" className="p-1">
                        <ChevronDown className={`w-4 h-4 text-[#5a7090] transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
                      </button>
                    </Tooltip>
                  </div>
                )}
              </div>
            </div>

            {/* Delete confirmation panel */}
            {confirming && (
              <div className="border-t border-[#ef4444]/30 bg-[#ef4444]/5 px-4 py-4 flex flex-col gap-3">
                <div>
                  <p className="text-sm font-medium text-[#f0f4ff]">Training wirklich löschen?</p>
                  <p className="text-xs text-[#5a7090] mt-0.5">Diese Aktion kann nicht rückgängig gemacht werden.</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={cancelDelete}
                    className="flex-1 py-2 rounded-xl border border-[#1e2d42] text-sm text-[#5a7090] hover:text-[#8fa3c0] transition-colors"
                  >
                    Abbrechen
                  </button>
                  <button
                    onClick={confirmDelete}
                    className="flex-1 py-2 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-sm font-medium text-white transition-colors"
                  >
                    Löschen
                  </button>
                </div>
              </div>
            )}

            {/* Expanded detail view */}
            {open && !editing && (
              <div className="border-t border-[#1e2d42] px-4 py-3 flex flex-col gap-4">
                {log.exercises.map((ex, exIdx) => (
                  <div key={exIdx}>
                    <p className="text-xs font-semibold text-[#8fa3c0] uppercase tracking-wider mb-1.5">
                      {ex.exerciseName}{ex.variantLabel ? ` · ${ex.variantLabel}` : ""}
                    </p>
                    <div className="flex flex-col gap-1">
                      {ex.sets.map((set, si) => (
                        <div key={si} className="flex items-center gap-2 text-sm">
                          <span className="text-xs text-[#5a7090] w-14 shrink-0">Satz {set.setNumber}</span>
                          {ex.laterality === "unilateral" ? (
                            <span className="text-[#f0f4ff] flex-1 text-xs">
                              <span className="text-[#60a5fa]">L </span>
                              {set.weightLeft != null ? `${set.weightLeft} kg` : "–"}{" × "}{set.repsLeft != null ? set.repsLeft : "–"}
                              <span className="text-[#5a7090] mx-1">|</span>
                              <span className="text-[#a78bfa]">R </span>
                              {set.weightRight != null ? `${set.weightRight} kg` : "–"}{" × "}{set.repsRight != null ? set.repsRight : "–"}
                            </span>
                          ) : (
                            <span className="text-[#f0f4ff] flex-1">
                              {set.weight != null ? `${set.weight} kg` : "–"}
                              {" × "}
                              {set.reps != null ? set.reps : "–"}
                              {set.rir != null ? <span className="text-[#5a7090]"> @RIR{set.rir}</span> : null}
                            </span>
                          )}
                          {set.notes && (
                            <span className="text-xs text-[#5a7090] italic truncate max-w-[100px]">{set.notes}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {log.note && (
                  <div className="pt-2 border-t border-[#1e2d42]">
                    <p className="text-xs text-[#5a7090]">
                      Anmerkung: <span className="text-[#8fa3c0]">{log.note}</span>
                    </p>
                  </div>
                )}
                {log.durationSeconds != null && !log.note && (
                  <div className="pt-2 border-t border-[#1e2d42]">
                    <p className="text-xs text-[#5a7090]">Dauer: {formatDuration(log.durationSeconds)}</p>
                  </div>
                )}
              </div>
            )}

            {/* Edit form */}
            {editing && editState && (
              <div className="border-t border-[#1e2d42] px-4 py-4 flex flex-col gap-4">
                {/* Meta fields */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-[#5a7090]">Datum</label>
                    <input
                      type="date"
                      value={editState.date}
                      onChange={(e) => setField("date", e.target.value)}
                      className="bg-[#0f1624] border border-[#1e2d42] rounded-xl px-3 py-2 text-[#f0f4ff] text-sm focus:outline-none focus:border-[#3b82f6]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-[#5a7090]">Dauer (min)</label>
                    <input
                      type="number"
                      value={editState.durationMinutes}
                      onChange={(e) => setField("durationMinutes", e.target.value)}
                      min="0"
                      placeholder="–"
                      className="bg-[#0f1624] border border-[#1e2d42] rounded-xl px-3 py-2 text-[#f0f4ff] text-sm focus:outline-none focus:border-[#3b82f6]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[#5a7090]">Trainingsname</label>
                  <input
                    type="text"
                    value={editState.trainingDayName}
                    onChange={(e) => setField("trainingDayName", e.target.value)}
                    className="bg-[#0f1624] border border-[#1e2d42] rounded-xl px-3 py-2 text-[#f0f4ff] text-sm focus:outline-none focus:border-[#3b82f6]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[#5a7090]">Anmerkung</label>
                  <textarea
                    value={editState.note}
                    onChange={(e) => setField("note", e.target.value)}
                    rows={2}
                    placeholder="Optional…"
                    className="bg-[#0f1624] border border-[#1e2d42] rounded-xl px-3 py-2 text-[#f0f4ff] text-sm focus:outline-none focus:border-[#3b82f6] resize-none"
                  />
                </div>

                {/* Exercises */}
                <div className="flex flex-col gap-3">
                  {editState.exercises.map((ex, exIdx) => (
                    <div key={exIdx} className="rounded-xl border border-[#1e2d42] bg-[#0f1624] p-3 flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={ex.exerciseName}
                          onChange={(e) => setExName(exIdx, e.target.value)}
                          placeholder="Übungsname"
                          className="flex-1 bg-transparent border-b border-[#1e2d42] pb-1 text-sm font-medium text-[#f0f4ff] focus:outline-none focus:border-[#3b82f6]"
                        />
                        <Tooltip label="Übung entfernen">
                          <button
                            onClick={() => removeExercise(exIdx)}
                            aria-label="Übung entfernen"
                            className="p-1 text-[#5a7090] hover:text-[#ef4444] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </Tooltip>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        {ex.sets.map((set, setIdx) => (
                          <div key={setIdx} className={`flex items-center gap-1.5 ${ex.laterality === "unilateral" ? "flex-col items-stretch" : ""}`}>
                            {ex.laterality === "unilateral" ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs text-[#5a7090] w-5 shrink-0 text-right">{setIdx + 1}</span>
                                <span className="text-xs text-[#5a7090]">L</span>
                                <input type="number" value={set.weightLeft} onChange={(e) => setSetField(exIdx, setIdx, "weightLeft", e.target.value)} placeholder="kg" min="0" className="w-12 bg-[#141d2e] border border-[#1e2d42] rounded-lg px-2 py-1 text-xs text-[#f0f4ff] focus:outline-none focus:border-[#3b82f6] text-center" />
                                <span className="text-xs text-[#5a7090]">×</span>
                                <input type="number" value={set.repsLeft} onChange={(e) => setSetField(exIdx, setIdx, "repsLeft", e.target.value)} placeholder="Wdh" min="0" className="w-10 bg-[#141d2e] border border-[#1e2d42] rounded-lg px-2 py-1 text-xs text-[#f0f4ff] focus:outline-none focus:border-[#3b82f6] text-center" />
                                <span className="text-xs text-[#5a7090] mx-0.5">|</span>
                                <span className="text-xs text-[#5a7090]">R</span>
                                <input type="number" value={set.weightRight} onChange={(e) => setSetField(exIdx, setIdx, "weightRight", e.target.value)} placeholder="kg" min="0" className="w-12 bg-[#141d2e] border border-[#1e2d42] rounded-lg px-2 py-1 text-xs text-[#f0f4ff] focus:outline-none focus:border-[#3b82f6] text-center" />
                                <span className="text-xs text-[#5a7090]">×</span>
                                <input type="number" value={set.repsRight} onChange={(e) => setSetField(exIdx, setIdx, "repsRight", e.target.value)} placeholder="Wdh" min="0" className="w-10 bg-[#141d2e] border border-[#1e2d42] rounded-lg px-2 py-1 text-xs text-[#f0f4ff] focus:outline-none focus:border-[#3b82f6] text-center" />
                                <Tooltip label="Satz entfernen">
                                  <button onClick={() => removeSet(exIdx, setIdx)} aria-label="Satz entfernen" className="p-1 text-[#5a7090] hover:text-[#ef4444] transition-colors shrink-0">
                                    <X className="w-3 h-3" />
                                  </button>
                                </Tooltip>
                              </div>
                            ) : (
                              <>
                                <span className="text-xs text-[#5a7090] w-5 shrink-0 text-right">{setIdx + 1}</span>
                                <input type="number" value={set.weight} onChange={(e) => setSetField(exIdx, setIdx, "weight", e.target.value)} placeholder="kg" min="0" className="w-14 bg-[#141d2e] border border-[#1e2d42] rounded-lg px-2 py-1 text-xs text-[#f0f4ff] focus:outline-none focus:border-[#3b82f6] text-center" />
                                <span className="text-xs text-[#5a7090]">×</span>
                                <input type="number" value={set.reps} onChange={(e) => setSetField(exIdx, setIdx, "reps", e.target.value)} placeholder="Wdh" min="0" className="w-12 bg-[#141d2e] border border-[#1e2d42] rounded-lg px-2 py-1 text-xs text-[#f0f4ff] focus:outline-none focus:border-[#3b82f6] text-center" />
                                <span className="text-xs text-[#5a7090]">RIR</span>
                                <input type="number" value={set.rir} onChange={(e) => setSetField(exIdx, setIdx, "rir", e.target.value)} placeholder="–" min="0" className="w-10 bg-[#141d2e] border border-[#1e2d42] rounded-lg px-2 py-1 text-xs text-[#f0f4ff] focus:outline-none focus:border-[#3b82f6] text-center" />
                                <input type="text" value={set.notes} onChange={(e) => setSetField(exIdx, setIdx, "notes", e.target.value)} placeholder="Notiz" className="flex-1 bg-[#141d2e] border border-[#1e2d42] rounded-lg px-2 py-1 text-xs text-[#f0f4ff] focus:outline-none focus:border-[#3b82f6] min-w-0" />
                                <Tooltip label="Satz entfernen">
                                  <button onClick={() => removeSet(exIdx, setIdx)} aria-label="Satz entfernen" className="p-1 text-[#5a7090] hover:text-[#ef4444] transition-colors shrink-0">
                                    <X className="w-3 h-3" />
                                  </button>
                                </Tooltip>
                              </>
                            )}
                          </div>
                        ))}
                      </div>

                      <button
                        onClick={() => addSet(exIdx)}
                        className="text-xs text-[#3b82f6] hover:text-[#60a5fa] flex items-center gap-1 mt-0.5 transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        Satz hinzufügen
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  onClick={addExercise}
                  className="text-xs text-[#3b82f6] hover:text-[#60a5fa] flex items-center justify-center gap-1.5 transition-colors border border-dashed border-[#1e2d42] rounded-xl py-2.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Übung hinzufügen
                </button>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-1">
                  <SaveStatusIndicator status={editSaveStatus} />
                  <button
                    onClick={cancelEdit}
                    className="ml-auto py-2.5 px-5 rounded-xl border border-[#1e2d42] text-sm text-[#5a7090] hover:text-[#8fa3c0] transition-colors"
                  >
                    Schließen
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
