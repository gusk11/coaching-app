"use client";
import { cn } from "@/lib/utils";
import { clearAuth, loadAuth, loadAthletes, loadLoginHelpRequests } from "@/lib/store";
import { cleanupOldDrafts, clearUserDrafts } from "@/lib/useDraft";
import { useRouter, usePathname } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import {
  LayoutDashboard, Dumbbell,
  ClipboardCheck, Users, Database, LogOut, ChevronRight, ChevronLeft,
  Salad, User, Video, Wrench, KeyRound, Settings, CalendarRange,
  PanelLeftClose, PanelLeftOpen, Flame,
} from "lucide-react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { pageTransition } from "@/lib/motion";
import { isCheckInDay, getCheckInWeekStart, todayISO } from "@/lib/utils";
import { isToolIntroSeen, markToolIntroSeen } from "@/lib/toolIntros";
import dynamic from "next/dynamic";
import { LoadingScreen } from "@/components/ui/LoadingScreen";

// Coach-only panels: loaded on demand so athletes don't download them.
const MaintenanceEditor = dynamic(
  () => import("@/components/coach/MaintenanceEditor").then((m) => m.MaintenanceEditor),
  { loading: () => <LoadingScreen className="py-10" /> }
);
const OnboardingCodeManager = dynamic(
  () => import("@/components/coach/OnboardingCodeManager").then((m) => m.OnboardingCodeManager),
  { loading: () => <LoadingScreen className="py-10" /> }
);

type SystemView = "root" | "maintenance" | "onboarding";

interface NavItem {
  label: string;
  href: string;
  icon: ReactNode;
  toolIntroKey?: string;
  panelKey?: string;
}

const athleteNav: NavItem[] = [
  { label: "Dashboard", href: "/athlete/dashboard", icon: <LayoutDashboard size={20} />, toolIntroKey: "dashboard" },
  { label: "Check-ins", href: "/athlete/checkins", icon: <ClipboardCheck size={20} />, toolIntroKey: "checkins" },
  { label: "Trainingstracker", href: "/athlete/training", icon: <Dumbbell size={20} />, toolIntroKey: "trainingstracker" },
  { label: "Kalorientracker", href: "/athlete/calorie-tracker", icon: <Flame size={20} /> },
  { label: "Pläne", href: "/athlete/plans", icon: <Salad size={20} />, toolIntroKey: "plaene" },
  { label: "Jahresplan", href: "/athlete/season", icon: <CalendarRange size={20} /> },
  { label: "Video-Feedbacks", href: "/athlete/video-feedbacks", icon: <Video size={20} />, toolIntroKey: "videoFeedbacks" },
  { label: "Stammdaten", href: "/athlete/stammdaten", icon: <User size={20} />, toolIntroKey: "stammdaten" },
];

const coachNav: NavItem[] = [
  { label: "Athletenübersicht", href: "/coach/dashboard", icon: <Users size={20} /> },
  { label: "Datenbanken", href: "/coach/databases", icon: <Database size={20} /> },
  { label: "Video Feedbacks", href: "/coach/video-feedbacks", icon: <Video size={20} /> },
  { label: "System", href: "/coach/system", icon: <Settings size={20} />, panelKey: "system" },
];

function NavItemButton({
  item,
  active,
  showPending,
  alertCount,
  variant,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  showPending: boolean;
  alertCount?: number;
  variant: "desktop" | "mobile";
  onClick: () => void;
}) {
  const hasAlert = !!alertCount && alertCount > 0;
  if (variant === "desktop") {
    return (
      <button
        onClick={onClick}
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all w-full text-left",
          active
            ? "bg-[#3b82f6]/10 text-[#60a5fa] border border-[#3b82f6]/20"
            : hasAlert
            ? "text-[#f87171] bg-[#450a0a]/30 hover:bg-[#450a0a]/50"
            : showPending
            ? "text-[#f59e0b] bg-[#451a03]/30 hover:bg-[#451a03]/50"
            : "text-[#8fa3c0] hover:bg-[#141d2e] hover:text-[#f0f4ff]"
        )}
      >
        <span className={active ? "text-[#3b82f6]" : hasAlert ? "text-[#f87171]" : showPending ? "text-[#f59e0b]" : ""}>{item.icon}</span>
        {item.label}
        {active && <ChevronRight size={14} className="ml-auto text-[#3b82f6]" />}
        {hasAlert && (
          <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
            {alertCount}
          </span>
        )}
        {!hasAlert && showPending && <span className="ml-auto w-2 h-2 rounded-full bg-[#f59e0b] shrink-0" />}
      </button>
    );
  }
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all relative",
        active
          ? "bg-[#3b82f6]/10 text-[#60a5fa] border border-[#3b82f6]/20"
          : hasAlert
          ? "text-[#f87171] bg-[#450a0a]/30"
          : showPending
          ? "text-[#f59e0b] bg-[#451a03]/30"
          : "text-[#5a7090] hover:text-[#8fa3c0]"
      )}
    >
      {item.icon}
      {item.label}
      {hasAlert && (
        <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#ef4444] text-white text-[9px] font-bold flex items-center justify-center shrink-0">
          {alertCount}
        </span>
      )}
      {!hasAlert && showPending && <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b] shrink-0" />}
    </button>
  );
}

// ─── System Panel ─────────────────────────────────────────────────────────────

const SYSTEM_ITEMS = [
  { key: "maintenance" as const, label: "Wartungsarbeiten", icon: <Wrench size={18} />, sub: "Athleten-Login blockieren" },
  { key: "onboarding" as const, label: "Onboarding", icon: <KeyRound size={18} />, sub: "Onboarding-Codes erstellen" },
];

const SYSTEM_SUBS: Record<SystemView, string> = {
  root: "",
  maintenance: "Blockiert den Athleten-Login und das Onboarding während der Wartung.",
  onboarding: "Erstelle Codes für das Athleten-Onboarding.",
};

function SystemPanel({
  view,
  setView,
}: {
  view: SystemView;
  setView: (v: SystemView | null) => void;
}) {
  if (view === "root") {
    return (
      <div className="max-w-lg mx-auto flex flex-col gap-6 py-6 px-4">
        <button
          type="button"
          onClick={() => setView(null)}
          className="flex items-center gap-1.5 text-sm text-[#5a7090] hover:text-[#f0f4ff] transition-colors self-start"
        >
          <ChevronLeft size={16} />
          Zurück
        </button>
        <div>
          <h1 className="text-lg font-semibold text-[#f0f4ff]">System</h1>
          <p className="text-xs text-[#5a7090] mt-1">Verwaltungseinstellungen</p>
        </div>
        <div className="flex flex-col gap-3">
          {SYSTEM_ITEMS.map(({ key, label, icon, sub }) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className="rounded-2xl bg-[#141d2e] border border-[#1e2d42] p-4 flex items-center justify-between hover:bg-[#1a2438] transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="text-[#5a7090]">{icon}</span>
                <div className="text-left">
                  <p className="text-sm font-semibold text-[#f0f4ff]">{label}</p>
                  <p className="text-xs text-[#5a7090] mt-0.5">{sub}</p>
                </div>
              </div>
              <ChevronRight size={16} className="text-[#5a7090]" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-6 py-6 px-4">
      <button
        type="button"
        onClick={() => setView("root")}
        className="flex items-center gap-1.5 text-sm text-[#5a7090] hover:text-[#f0f4ff] transition-colors self-start"
      >
        <ChevronLeft size={16} />
        System
      </button>
      <div>
        <h1 className="text-lg font-semibold text-[#f0f4ff]">
          {view === "maintenance" ? "Wartungsarbeiten" : "Onboarding"}
        </h1>
        <p className="text-xs text-[#5a7090] mt-1">{SYSTEM_SUBS[view]}</p>
      </div>
      {view === "maintenance" && <MaintenanceEditor />}
      {view === "onboarding" && <OnboardingCodeManager />}
    </div>
  );
}

// ─── Shell ────────────────────────────────────────────────────────────────────

interface AppShellProps {
  children: ReactNode;
  role: "athlete" | "coach";
  title?: string;
}

export function AppShell({ children, role, title }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [seasonPlanVisible, setSeasonPlanVisible] = useState(false);
  const baseNav = role === "athlete" ? athleteNav : coachNav;
  const nav = role === "athlete"
    ? baseNav.filter((it) => it.href !== "/athlete/season" || seasonPlanVisible)
    : baseNav;
  const [hasPendingCheckins, setHasPendingCheckins] = useState(false);

  // Clean up stale drafts once on mount
  useEffect(() => { cleanupOldDrafts(); }, []);
  const [hasPendingIntroVideo, setHasPendingIntroVideo] = useState(false);
  const [openLoginHelpCount, setOpenLoginHelpCount] = useState(0);
  const [unseenToolIntros, setUnseenToolIntros] = useState<Set<string>>(new Set());
  const [systemView, setSystemView] = useState<SystemView | null>(null);
  const [sidebarHidden, setSidebarHidden] = useState(false);

  useEffect(() => {
    // localStorage is unavailable during SSR, so read it after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setSidebarHidden(localStorage.getItem("sidebarHidden") === "1"); } catch {}
  }, []);

  function toggleSidebar() {
    setSidebarHidden((v) => {
      try { localStorage.setItem("sidebarHidden", v ? "0" : "1"); } catch {}
      return !v;
    });
  }

  useEffect(() => { setSystemView(null); }, [pathname]);

  useEffect(() => {
    if (role !== "athlete") return;
    const auth = loadAuth();
    if (!auth.athleteId) return;

    // Sync check from localStorage for immediate nav indicator feedback
    const unseenSync = new Set<string>();
    for (const item of athleteNav) {
      if (item.toolIntroKey && !isToolIntroSeen(auth.athleteId, item.toolIntroKey)) {
        unseenSync.add(item.toolIntroKey);
      }
    }
    setUnseenToolIntros(unseenSync);

    loadAthletes().then((athletes) => {
      const athlete = athletes.find((a) => a.id === auth.athleteId);
      if (!athlete) return;
      setSeasonPlanVisible(!!athlete.seasonPlan?.visibleToAthlete);
      const today = todayISO();
      const dailyDone = athlete.dailyCheckIns.some((c) => c.date === today);
      const weeklyDone = athlete.weeklyCheckIns.some((w) => w.weekStart === getCheckInWeekStart(today, athlete.checkInDay));
      const isWeeklyDay = isCheckInDay(athlete.checkInDay);
      setHasPendingCheckins(!dailyDone || (isWeeklyDay && !weeklyDone));
      const introSeen = athlete.introVideoSeen === true || !!localStorage.getItem(`processLab_introVideoSeen_${auth.athleteId}`);
      setHasPendingIntroVideo(athlete.onboardingCompleted === true && !introSeen);

      // Refine nav indicators using Supabase seenToolIntros
      const seenInSupabase = new Set(athlete.seenToolIntros ?? []);
      // Mirror into localStorage so the instant check on the next page has no orange flash.
      for (const key of seenInSupabase) {
        if (!isToolIntroSeen(auth.athleteId!, key)) markToolIntroSeen(auth.athleteId!, key);
      }
      if (athlete.introVideoSeen) localStorage.setItem(`processLab_introVideoSeen_${auth.athleteId}`, "1");
      setUnseenToolIntros((prev) => {
        const next = new Set(prev);
        for (const key of seenInSupabase) next.delete(key);
        return next;
      });
    }).catch(() => {}); // nav indicators only; the page itself reports load errors
  }, [role, pathname]);

  useEffect(() => {
    const handler = () => setHasPendingIntroVideo(false);
    window.addEventListener("introVideoSeen", handler);
    return () => window.removeEventListener("introVideoSeen", handler);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const { toolKey } = (e as CustomEvent<{ toolKey: string }>).detail;
      setUnseenToolIntros((prev) => {
        const next = new Set(prev);
        next.delete(toolKey);
        return next;
      });
    };
    window.addEventListener("toolIntroSeen", handler);
    return () => window.removeEventListener("toolIntroSeen", handler);
  }, []);

  useEffect(() => {
    if (role !== "coach") return;
    loadLoginHelpRequests().then((requests) => {
      setOpenLoginHelpCount(requests.filter((r) => r.status === "open").length);
    }).catch(() => {});
  }, [role, pathname]);

  async function handleLogout() {
    const auth = loadAuth();
    if (auth.athleteId) clearUserDrafts(auth.athleteId);
    clearAuth();
    const logoutUrl = (auth.role ?? role) === "coach" ? "/api/coach-logout" : "/api/athlete-logout";
    await fetch(logoutUrl, { method: "POST" }).catch(() => {});
    router.push("/login");
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen bg-[#0a0f1a] overflow-hidden">
        {/* Desktop Sidebar */}
        {sidebarHidden && (
          <div className="hidden md:flex flex-col items-center w-10 py-3 bg-[#0f1624] border-r border-[#1e2d42] shrink-0">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Seitenleiste einblenden"
              title="Seitenleiste einblenden"
              className="p-1.5 rounded-lg text-[#5a7090] hover:text-[#f0f4ff] hover:bg-[#141d2e] transition-colors"
            >
              <PanelLeftOpen size={18} />
            </button>
          </div>
        )}
        <aside className={cn("hidden flex-col w-60 bg-[#0f1624] border-r border-[#1e2d42] shrink-0", !sidebarHidden && "md:flex")}>
          <div className="p-6 pb-4 border-b border-[#1e2d42] relative">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Seitenleiste ausblenden"
              title="Vollbild: Seitenleiste ausblenden"
              className="absolute top-3 right-3 p-1.5 rounded-lg text-[#5a7090] hover:text-[#f0f4ff] hover:bg-[#141d2e] transition-colors"
            >
              <PanelLeftClose size={18} />
            </button>
            <img src="/logo.png" alt="Logo" className="h-12 w-auto" />
            <p className="text-xs text-[#5a7090] mt-1 capitalize">{role === "coach" ? "Coach-Bereich" : "Athleten-Bereich"}</p>
          </div>

          <nav className="flex-1 p-3 flex flex-col gap-1 overflow-y-auto">
            {nav.map((item) => {
              const active = item.panelKey
                ? systemView !== null
                : pathname === item.href || pathname.startsWith(item.href + "/");
              const showPending = !active && role === "athlete" && (
                (item.href === "/athlete/checkins" && hasPendingCheckins) ||
                !!(item.toolIntroKey && unseenToolIntros.has(item.toolIntroKey))
              );
              const alertCount = !active
                ? role === "coach" && item.href === "/coach/dashboard"
                  ? openLoginHelpCount
                  : role === "athlete" && item.href === "/athlete/dashboard" && hasPendingIntroVideo
                  ? 1
                  : 0
                : 0;
              return (
                <NavItemButton
                  key={item.href}
                  item={item}
                  active={active}
                  showPending={showPending}
                  alertCount={alertCount}
                  variant="desktop"
                  onClick={() => item.panelKey ? setSystemView("root") : router.push(item.href)}
                />
              );
            })}
          </nav>

          <div className="p-3 border-t border-[#1e2d42]">
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#8fa3c0] hover:bg-[#141d2e] hover:text-[#ef4444] transition-all w-full"
            >
              <LogOut size={20} />
              Abmelden
            </button>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 flex flex-col overflow-hidden">

          {/* Mobile-only top header */}
          <div className="md:hidden bg-[#0f1624] border-b border-[#1e2d42] shrink-0">
            <div className="flex items-center justify-between px-4 py-2.5">
              <div className="flex items-center gap-2">
                <img src="/logo.png" alt="Logo" className="h-7 w-auto" />
                <span className="text-xs text-[#5a7090]">
                  {role === "coach" ? "Coach-Bereich" : "Athleten-Bereich"}
                </span>
              </div>
              <button
                onClick={handleLogout}
                aria-label="Abmelden"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#8fa3c0] hover:text-[#ef4444] hover:bg-[#ef4444]/5 transition-all"
              >
                <LogOut size={14} />
                <span>Logout</span>
              </button>
            </div>

            <nav className="flex overflow-x-auto px-3 pb-2.5 gap-1 scrollbar-none" aria-label="Hauptnavigation">
              {nav.map((item) => {
                const active = item.panelKey
                  ? systemView !== null
                  : pathname === item.href || pathname.startsWith(item.href + "/");
                const showPending = !active && role === "athlete" && (
                  (item.href === "/athlete/checkins" && hasPendingCheckins) ||
                  !!(item.toolIntroKey && unseenToolIntros.has(item.toolIntroKey))
                );
                const alertCount = !active
                  ? role === "coach" && item.href === "/coach/dashboard"
                    ? openLoginHelpCount
                    : role === "athlete" && item.href === "/athlete/dashboard" && hasPendingIntroVideo
                    ? 1
                    : 0
                  : 0;
                return (
                  <NavItemButton
                    key={item.href}
                    item={item}
                    active={active}
                    showPending={showPending}
                    alertCount={alertCount}
                    variant="mobile"
                    onClick={() => item.panelKey ? setSystemView("root") : router.push(item.href)}
                  />
                );
              })}
            </nav>
          </div>

          {/* Desktop-only title bar — hidden when system panel is open (panel has its own heading) */}
          {title && !systemView && (
            <header className="hidden md:flex shrink-0 px-6 py-4 border-b border-[#1e2d42] bg-[#0f1624] items-center gap-3">
              <h1 className="text-lg font-semibold text-[#f0f4ff]">{title}</h1>
            </header>
          )}

          <div className="flex-1 overflow-y-auto overflow-x-hidden">
            <AnimatePresence mode="wait" initial={false}>
              {systemView ? (
                <motion.div
                  key={systemView}
                  variants={pageTransition}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="min-h-full w-full max-w-full"
                >
                  <SystemPanel view={systemView} setView={setSystemView} />
                </motion.div>
              ) : (
                <motion.div
                  key={pathname}
                  variants={pageTransition}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="p-4 md:p-6 min-h-full w-full max-w-full"
                >
                  {children}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
