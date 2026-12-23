"use client";

export function LoadError() {
  return (
    <div role="alert" className="flex flex-col items-center gap-4 py-16 text-center">
      <p className="text-sm text-[#8fa3c0]">Daten konnten nicht geladen werden.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="px-5 py-2.5 rounded-xl bg-[#3b82f6] text-white text-sm font-semibold hover:bg-[#2563eb] transition-colors"
      >
        Erneut versuchen
      </button>
    </div>
  );
}
