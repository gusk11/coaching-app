"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error" | "offline";

interface Options<T> {
  value: T;
  save: (value: T) => Promise<void>;
  debounceMs?: number;
  isValid: boolean;
}

export interface AutosaveResult {
  status: AutosaveStatus;
  lastSavedAt: Date | null;
  flush: () => Promise<void>;
}

export function useAutosave<T>({ value, save, debounceMs = 1500, isValid }: Options<T>): AutosaveResult {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const saveRef = useRef(save);
  useEffect(() => { saveRef.current = save; }, [save]);

  const isValidRef = useRef(isValid);
  useEffect(() => { isValidRef.current = isValid; }, [isValid]);

  const valueRef = useRef(value);
  useEffect(() => { valueRef.current = value; }, [value]);

  const lastSavedJsonRef = useRef(JSON.stringify(value));
  const prevJsonRef = useRef(JSON.stringify(value));
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const runningRef = useRef<Promise<void> | null>(null);
  const requestedRef = useRef(false);

  // Saves the latest value. Only one loop runs at a time; calls made meanwhile are picked up by it.
  const drain = useCallback(function drain(): Promise<void> {
    requestedRef.current = true;
    if (runningRef.current) return runningRef.current;

    const show = (s: AutosaveStatus) => { if (mountedRef.current) setStatus(s); };

    const loop = async () => {
      let retried = false;
      while (requestedRef.current) {
        requestedRef.current = false;
        const current = valueRef.current;
        const json = JSON.stringify(current);
        if (json === lastSavedJsonRef.current || !isValidRef.current) continue;
        show("saving");
        try {
          await saveRef.current(current);
          lastSavedJsonRef.current = json;
          retried = false;
          if (mountedRef.current) {
            setLastSavedAt(new Date());
            setStatus("saved");
            setTimeout(() => {
              if (mountedRef.current) setStatus((s) => (s === "saved" ? "idle" : s));
            }, 3000);
          }
        } catch {
          show("error");
          if (retried) return;
          retried = true;
          await new Promise((resolve) => setTimeout(resolve, 2000));
          if (!navigator.onLine) { show("offline"); return; }
          requestedRef.current = true;
        }
      }
    };

    runningRef.current = Promise.resolve().then(loop).finally(() => {
      runningRef.current = null;
      // A request that arrived after the loop gave up or ended still gets its turn.
      if (requestedRef.current) return drain();
    });
    return runningRef.current;
  }, []);

  const flush = useCallback((): Promise<void> => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    return drain();
  }, [drain]);

  // Save what is still unsaved when the component goes away.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      void flush();
    };
  }, [flush]);

  // Debounced save on value/isValid change
  useEffect(() => {
    const currentJson = JSON.stringify(value);
    if (currentJson === prevJsonRef.current) return;
    prevJsonRef.current = currentJson;

    if (!isValid) {
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
      return;
    }
    // While a save runs, a return to the last saved value still has to be written.
    if (currentJson === lastSavedJsonRef.current && !runningRef.current) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void drain(), debounceMs);
  }, [value, isValid, debounceMs, drain]);

  // Flush on page hide / tab switch
  useEffect(() => {
    const onPageHide = () => void flush();
    const onVisibility = () => { if (document.visibilityState === "hidden") void flush(); };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [flush]);

  // beforeunload warning when unsaved changes exist
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      // null = nothing is being edited
      const unsaved = runningRef.current !== null || valueRef.current != null && JSON.stringify(valueRef.current) !== lastSavedJsonRef.current;
      if (unsaved) { e.preventDefault(); e.returnValue = ""; }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  return { status, lastSavedAt, flush };
}
