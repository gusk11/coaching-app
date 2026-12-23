"use client";
import Link from "next/link";

/** Shown instead of an endless spinner when loading fails. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <p className="text-sm text-[#8fa3c0]">Die Daten konnten nicht geladen werden.</p>
      <button
        type="button"
        onClick={onRetry}
        className="px-4 py-2 rounded-xl bg-[#3b82f6] text-white text-sm font-medium hover:bg-[#2563eb] transition-colors"
      >
        Erneut versuchen
      </button>
      <Link href="/coach/dashboard" className="text-xs text-[#5a7090] hover:text-[#60a5fa]">Zur Übersicht</Link>
    </div>
  );
}

/** Fixed-height placeholder while a lazily loaded component arrives. */
export function LoadPlaceholder() {
  return <div className="h-64 rounded-2xl bg-[#141d2e] border border-[#1e2d42] animate-pulse" />;
}
