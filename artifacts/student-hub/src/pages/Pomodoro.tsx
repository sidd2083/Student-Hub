import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { Helmet } from "react-helmet-async";
import { Link } from "wouter";
import { useTimer } from "@/context/TimerContext";
import { useAuth } from "@/context/AuthContext";
import { ToolsFooterLinks } from "@/components/ToolsFooterLinks";
import { collection, query, where, getDocs, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Play, Pause, RotateCcw, Timer, CheckSquare,
  SkipForward, Settings, X, Maximize2, Minimize2, BarChart3,
} from "lucide-react";
import type { Phase } from "@/context/TimerContext";
import { focusTracker } from "@/components/StudyGuardian";

function fmtTime(mins: number) {
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
}

function phaseLabel(p: Phase) {
  if (p === "work") return "Focus";
  if (p === "shortBreak") return "Short Break";
  return "Long Break";
}

function phaseColor(p: Phase) {
  if (p === "work") return { ring: "#3b82f6", text: "text-blue-500", bg: "bg-blue-500" };
  if (p === "shortBreak") return { ring: "#22c55e", text: "text-green-500", bg: "bg-green-500" };
  return { ring: "#a855f7", text: "text-purple-500", bg: "bg-purple-500" };
}

function NumInput({
  label, value, min, max, unit, disabled,
  onChange,
}: {
  label: string; value: number; min: number; max: number; unit: string;
  disabled: boolean; onChange: (v: number) => void;
}) {
  const [raw, setRaw] = useState(String(value));

  useEffect(() => { setRaw(String(value)); }, [value]);

  const commit = (s: string) => {
    const n = parseInt(s, 10);
    if (!isNaN(n)) onChange(Math.min(max, Math.max(min, n)));
    setRaw(String(value));
  };

  const displayVal = value >= 60
    ? `${Math.floor(value / 60)}h ${value % 60}m`
    : `${value}${unit}`;

  return (
    <div className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
      <div>
        <span className="text-sm text-gray-700">{label}</span>
        {value >= 60 && <span className="text-xs text-gray-400 ml-1">({displayVal})</span>}
      </div>
      <div className="flex items-center gap-2">
        <button
          disabled={disabled || value <= min}
          onClick={() => onChange(Math.max(min, value - (value > 60 ? 5 : 1)))}
          className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40 font-bold text-sm flex items-center justify-center"
        >−</button>
        <input
          type="number"
          disabled={disabled}
          value={raw}
          min={min}
          max={max}
          onChange={e => setRaw(e.target.value)}
          onBlur={e => commit(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") commit(raw); }}
          className="w-16 text-center text-sm font-semibold text-gray-900 border border-gray-200 rounded-lg py-1 focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:opacity-40 bg-white"
        />
        <span className="text-xs text-gray-400 w-6">{unit}</span>
        <button
          disabled={disabled || value >= max}
          onClick={() => onChange(Math.min(max, value + (value >= 60 ? 5 : 1)))}
          className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40 font-bold text-sm flex items-center justify-center"
        >+</button>
      </div>
    </div>
  );
}

function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { settings, updateSettings, running } = useTimer();

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-lg p-5 mb-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-900">Timer Settings</h3>
        <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
          <X className="w-4 h-4" />
        </button>
      </div>
      {running && (
        <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2 mb-3">
          Pause the timer to change settings.
        </p>
      )}

      <NumInput
        label="Focus duration"
        value={settings.workMins}
        min={1} max={1440} unit="min"
        disabled={running}
        onChange={v => updateSettings({ workMins: v })}
      />
      <NumInput
        label="Short break"
        value={settings.shortBreakMins}
        min={1} max={120} unit="min"
        disabled={running}
        onChange={v => updateSettings({ shortBreakMins: v })}
      />
      <NumInput
        label="Long break"
        value={settings.longBreakMins}
        min={1} max={480} unit="min"
        disabled={running}
        onChange={v => updateSettings({ longBreakMins: v })}
      />
      <NumInput
        label="Sessions before long break"
        value={settings.sessionsBeforeLongBreak}
        min={2} max={10} unit=""
        disabled={running}
        onChange={v => updateSettings({ sessionsBeforeLongBreak: v })}
      />

      <div className="flex items-center justify-between py-3">
        <div>
          <span className="text-sm text-gray-700">Auto-switch phases</span>
          <p className="text-xs text-gray-400 mt-0.5">
            {settings.autoSwitch ? "Breaks start automatically" : "Manual start after each phase"}
          </p>
        </div>
        <button
          disabled={running}
          onClick={() => updateSettings({ autoSwitch: !settings.autoSwitch })}
          className={`relative w-11 h-6 rounded-full transition-colors disabled:opacity-40 ${
            settings.autoSwitch ? "bg-blue-500" : "bg-gray-300"
          }`}
        >
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
            settings.autoSwitch ? "translate-x-5" : "translate-x-0"
          }`} />
        </button>
      </div>
    </div>
  );
}

function PomodoroContent() {
  const { user, profile } = useAuth();
  const {
    phase, seconds, running, sessionsCompleted,
    settings, savedMinutesToday,
    start, pause, reset, skipPhase, restartForMission,
  } = useTimer();
  const [activeTask, setActiveTask] = useState("");
  const [showSettings, setShowSettings] = useState(false);

  // If the user arrived from a mission card (/pomodoro?mins=N), reset the
  // timer to that exact duration so they can start their mission right away.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mins = parseInt(params.get("mins") ?? "0", 10);
    if (mins > 0 && !running) {
      restartForMission(mins);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [pendingTasks, setPendingTasks] = useState<Array<{ id: string; text: string }>>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // focusTracker still runs in StudyGuardian for absence detection.
  // We just don't display the score card anymore.
  void focusTracker;


  useEffect(() => {
    if (!user?.uid) return;
    getDocs(query(collection(db, "tasks"), where("uid", "==", user.uid), where("completed", "==", false), limit(100)))
      .then(snap => {
        setPendingTasks(snap.docs.map(d => ({ id: d.id, text: d.data().text })));
      })
      .catch(console.error);
  }, [user?.uid]);

  useEffect(() => {
    if (!running) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "Your Pomodoro timer is still running.";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [running]);

  // Add / remove a body class so CSS can hide the header and bottom nav
  // while the fullscreen overlay is active — works regardless of z-index stacking.
  useEffect(() => {
    if (isFullscreen) {
      document.body.classList.add("pomo-fullscreen");
    } else {
      document.body.classList.remove("pomo-fullscreen");
    }
    return () => { document.body.classList.remove("pomo-fullscreen"); };
  }, [isFullscreen]);

  // Sync React state with the browser's native fullscreen state so pressing
  // Escape (handled by the browser) automatically collapses the overlay too.
  useEffect(() => {
    const onFsChange = () => {
      const active = !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
      if (!active) setIsFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, []);

  const enterFullscreen = useCallback(async () => {
    setIsFullscreen(true);
    try {
      const el = document.documentElement as any;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    } catch { /* overlay still shows even if native API is blocked */ }
  }, []);

  const exitFullscreen = useCallback(async () => {
    setIsFullscreen(false);
    try {
      const doc = document as any;
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
    } catch {}
  }, []);


  const totalSecs = (() => {
    if (phase === "work") return settings.workMins * 60;
    if (phase === "shortBreak") return settings.shortBreakMins * 60;
    return settings.longBreakMins * 60;
  })();

  const progress = totalSecs > 0 ? ((totalSecs - seconds) / totalSecs) * 100 : 0;
  const hrs  = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60).toString().padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  const displayTime = hrs > 0 ? `${hrs}:${mins}:${secs}` : `${mins}:${secs}`;
  const circumference = 2 * Math.PI * 44;
  const colors = phaseColor(phase);
  const fsCircumference = 2 * Math.PI * 58;

  // ── Fullscreen overlay ────────────────────────────────────────────────────
  // Rendered via createPortal into document.body so it escapes ALL layout
  // stacking contexts, overflow clipping, and z-index hierarchies.
  // The pomo-fullscreen body class (added above) hides the sidebar, header,
  // and bottom nav via CSS so nothing shows through the overlay.
  const fsOverlay = isFullscreen ? (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 2147483647 }}
      className="bg-slate-950 flex flex-col items-center justify-center select-none"
    >
      <button
        onClick={exitFullscreen}
        title="Exit fullscreen (Esc)"
        className="absolute top-5 right-5 p-2.5 rounded-xl text-slate-500 hover:text-slate-200 hover:bg-slate-800 transition-all"
      >
        <Minimize2 className="w-5 h-5" />
      </button>

      <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold mb-6 ${
        phase === "work" ? "bg-blue-900/60 text-blue-300" :
        phase === "shortBreak" ? "bg-green-900/60 text-green-300" :
        "bg-purple-900/60 text-purple-300"
      }`}>
        <span className={`w-1.5 h-1.5 rounded-full ${colors.bg} ${running ? "animate-pulse" : ""}`} />
        {phaseLabel(phase)}
      </div>

      <div className="flex gap-2 justify-center mb-8">
        {Array.from({ length: settings.sessionsBeforeLongBreak }, (_, i) => {
          const completed = sessionsCompleted % settings.sessionsBeforeLongBreak;
          const isFull = sessionsCompleted > 0 && sessionsCompleted % settings.sessionsBeforeLongBreak === 0;
          return (
            <div key={i} className={`w-2.5 h-2.5 rounded-full transition-all ${
              (isFull ? true : i < completed) ? "bg-blue-400 scale-110" : "bg-slate-700"
            }`} />
          );
        })}
      </div>

      <div className="relative w-80 h-80 mb-10">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 130 130">
          <circle cx="65" cy="65" r="58" fill="none" stroke="#1e293b" strokeWidth="8" />
          <circle
            cx="65" cy="65" r="58" fill="none"
            stroke={colors.ring} strokeWidth="8"
            strokeDasharray={fsCircumference}
            strokeDashoffset={fsCircumference * (1 - progress / 100)}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-6xl font-black text-white tabular-nums tracking-tight">{displayTime}</span>
          <span className="text-sm text-slate-400 mt-2">{phaseLabel(phase)}</span>
        </div>
      </div>

      <div className="flex gap-4 justify-center">
        <button onClick={reset} className="p-4 rounded-2xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-all" title="Reset">
          <RotateCcw className="w-6 h-6" />
        </button>
        <button
          onClick={running ? pause : start}
          className={`px-12 py-4 rounded-2xl font-bold text-lg transition-all flex items-center gap-3 ${
            running ? "bg-slate-700 text-white hover:bg-slate-600" : `${colors.bg} text-white hover:opacity-90`
          }`}
        >
          {running ? <><Pause className="w-6 h-6" /> Pause</> : <><Play className="w-6 h-6" /> Start</>}
        </button>
        <button onClick={skipPhase} className="p-4 rounded-2xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-all" title="Skip">
          <SkipForward className="w-6 h-6" />
        </button>
      </div>

      <p className="mt-6 text-xs text-slate-600">
        Sessions: {sessionsCompleted} · Press Esc to exit
      </p>
    </div>
  ) : null;

  return (
    <>
      {fsOverlay && createPortal(fsOverlay, document.body)}
      <div className="p-4 sm:p-8 max-w-lg mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-1">Pomodoro Timer</h1>
          <p className="text-gray-500 text-sm">Stay focused — study time saves every 5 minutes</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={enterFullscreen}
            title="Fullscreen mode"
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <Maximize2 className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowSettings(s => !s)}
            className={`p-2 rounded-xl transition-colors ${showSettings ? "bg-blue-50 text-blue-500" : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"}`}
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}

      {savedMinutesToday > 0 && (
        <div className="flex gap-3 mb-4 px-4 py-2.5 bg-blue-50 border border-blue-100 rounded-2xl">
          <span className="text-sm text-blue-700 font-medium">
            Today: <span className="font-bold">{fmtTime(savedMinutesToday)}</span> saved to leaderboard
          </span>
        </div>
      )}


      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center mb-5">
        <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold mb-6 ${
          phase === "work" ? "bg-blue-50 text-blue-600" :
          phase === "shortBreak" ? "bg-green-50 text-green-600" :
          "bg-purple-50 text-purple-600"
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${colors.bg} ${running ? "animate-pulse" : ""}`} />
          {phaseLabel(phase)}
          {settings.autoSwitch && <span className="ml-1 opacity-60">· Auto</span>}
        </div>

        <div className="flex gap-1.5 justify-center mb-6">
          {Array.from({ length: settings.sessionsBeforeLongBreak }, (_, i) => {
            const completed = sessionsCompleted % settings.sessionsBeforeLongBreak;
            const isFull = sessionsCompleted > 0 && sessionsCompleted % settings.sessionsBeforeLongBreak === 0;
            const filled = isFull ? true : i < completed;
            return (
              <div key={i} className={`w-2 h-2 rounded-full transition-all ${filled ? "bg-blue-500 scale-110" : "bg-gray-200"}`} />
            );
          })}
        </div>

        <div className="relative w-52 h-52 mx-auto mb-8">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="44" fill="none" stroke="#f3f4f6" strokeWidth="7" />
            <circle
              cx="50" cy="50" r="44" fill="none"
              stroke={colors.ring} strokeWidth="7"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress / 100)}
              strokeLinecap="round"
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl font-bold text-gray-900 tabular-nums">{displayTime}</span>
            <span className="text-xs text-gray-400 mt-1">{phaseLabel(phase)}</span>
          </div>
        </div>

        <div className="flex gap-3 justify-center">
          <button onClick={reset} className="p-3.5 rounded-xl bg-gray-100 text-gray-600 hover:bg-gray-200 transition-all" title="Reset">
            <RotateCcw className="w-5 h-5" />
          </button>
          <button
            onClick={running ? pause : start}
            className={`px-10 py-3.5 rounded-xl font-semibold transition-all flex items-center gap-2 ${
              running
                ? "bg-gray-800 text-white hover:bg-gray-700"
                : `${colors.bg} text-white hover:opacity-90`
            }`}
          >
            {running ? <><Pause className="w-5 h-5" /> Pause</> : <><Play className="w-5 h-5" /> Start</>}
          </button>
          <button onClick={skipPhase} className="p-3.5 rounded-xl bg-gray-100 text-gray-600 hover:bg-gray-200 transition-all" title="Skip to next phase">
            <SkipForward className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-4 text-xs text-gray-400">
          Sessions: {sessionsCompleted} · Long break every {settings.sessionsBeforeLongBreak}
          {settings.autoSwitch ? " · Auto-switch ON" : " · Manual switch"}
        </p>
      </div>

      {pendingTasks.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-blue-500" /> Focus on a task
          </h3>
          <select
            value={activeTask}
            onChange={e => setActiveTask(e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select a task…</option>
            {pendingTasks.map(t => <option key={t.id} value={t.text}>{t.text}</option>)}
          </select>
          {activeTask && (
            <div className="mt-3 px-4 py-2.5 bg-blue-50 rounded-xl text-sm text-blue-700 font-medium flex items-center gap-2">
              <Timer className="w-4 h-4 flex-shrink-0" /> {activeTask}
            </div>
          )}
        </div>
      )}

    </div>
    </>
  );
}

const POMO_FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How does the 25/5 Pomodoro study timer work for JEE, NEET, UPSC, NEB & SEE?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Study with full focus for 25 minutes, then take a 5-minute break. After 4 focus sessions, take a longer 15-minute break. For heavy numericals or mock tests, customize the timer to 50/10 or 90/15 minutes in Settings.",
      },
    },
    {
      "@type": "Question",
      name: "Do I need to register to use the Pomodoro timer?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. Anyone can use the Pomodoro timer free without signing up. Registering for a free account unlocks your personal Study Report Card, daily study streaks, and task tracking.",
      },
    },
    {
      "@type": "Question",
      name: "What is the best Pomodoro duration for students in India and Nepal?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "For SEE, Class 10–12 NEB, and CBSE revision, 25/5 works best. For JEE, NEET, UPSC, and Lok Sewa deep study blocks, 50 minutes of focus with a 10-minute break helps maintain concentration without burnout.",
      },
    },
  ],
};

const POMO_HOWTO_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How to Study Effectively with the Online Pomodoro Timer",
  description: "Use structured focus sprints and breaks to study longer without burnout.",
  step: [
    { "@type": "HowToStep", name: "Set Focus Duration", text: "Keep 25 minutes for classic Pomodoro or adjust to 50 minutes in Settings for deep work." },
    { "@type": "HowToStep", name: "Start the Timer", text: "Click Start and focus on a single chapter, past paper, or problem set." },
    { "@type": "HowToStep", name: "Take Your Break", text: "Rest for 5–10 minutes when the session finishes before starting the next sprint." },
  ],
};

const POMO_WEBAPP_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Pomodoro Timer Online Free — Study Timer for Students",
  applicationCategory: "EducationApplication",
  operatingSystem: "Web Browser",
  url: "https://www.studenthubnp.com/pomodoro",
  description: "Free online Pomodoro study timer for students in India and Nepal preparing for JEE, NEET, UPSC, NEB, SEE, and Lok Sewa exams. Customizable focus & break intervals with fullscreen mode.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

const POMO_BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.studenthubnp.com" },
    { "@type": "ListItem", position: 2, name: "Pomodoro Timer", item: "https://www.studenthubnp.com/pomodoro" },
  ],
};

export default function Pomodoro() {
  const { user } = useAuth();

  return (
    <>
      <Helmet>
        <title>Pomodoro Timer Online Free — Study Timer for JEE, NEET, UPSC &amp; NEB</title>
        <meta
          name="description"
          content="Free online Pomodoro study timer for students in Nepal and India. Custom 25/5 or 50/10 focus sprints, fullscreen mode &amp; breaks for JEE, NEET, UPSC, NEB &amp; SEE."
        />
        <meta
          name="keywords"
          content="pomodoro timer online, study timer online free, pomodoro timer nepal, pomodoro timer india, study timer for jee neet upsc, neb see study timer, 25 minute focus timer, 50 10 study timer"
        />
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
        <link rel="canonical" href="https://www.studenthubnp.com/pomodoro" />
        <meta property="og:title" content="Pomodoro Timer Online Free — Study Timer for Students" />
        <meta property="og:description" content="Free online Pomodoro timer with customizable focus &amp; break sprints and fullscreen mode for students in Nepal &amp; India." />
        <meta property="og:url" content="https://www.studenthubnp.com/pomodoro" />
        <script type="application/ld+json">{JSON.stringify(POMO_FAQ_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(POMO_HOWTO_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(POMO_WEBAPP_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(POMO_BREADCRUMB_SCHEMA)}</script>
      </Helmet>

      <PomodoroContent />

      {/* Shown ONLY to non-registered visitors & search crawlers */}
      {!user && (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pb-10 space-y-8">
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">Register to See Your Report Card &amp; Study Streak</h2>
                <p className="text-xs text-gray-600 mt-0.5">
                  You can use this Pomodoro timer without an account. Create a free account anytime to track daily study hours and view your Report Card.
                </p>
              </div>
            </div>
            <Link
              href="/login"
              className="shrink-0 inline-flex items-center justify-center px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              Register Free
            </Link>
          </div>

          <section className="space-y-6 text-gray-700">
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
              <h2 className="text-base font-bold text-gray-900 mb-2">
                Free Online Pomodoro Study Timer for Nepal &amp; India Students
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Whether you are preparing for <strong>NEB Class 11/12, SEE, Lok Sewa</strong> in Nepal or <strong>JEE, NEET, UPSC, SSC, and CBSE</strong> in India, structured 25-minute or 50-minute focus sprints eliminate procrastination and prevent burnout during long study days.
              </p>
            </div>

            <div className="overflow-x-auto border border-gray-200 rounded-2xl">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-2.5">Study Mode</th>
                    <th className="px-4 py-2.5">Focus / Break</th>
                    <th className="px-4 py-2.5">Best For</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  <tr><td className="px-4 py-2 font-semibold">Classic Pomodoro</td><td className="px-4 py-2">25m / 5m</td><td className="px-4 py-2">Daily revision, flashcards, SEE &amp; CBSE homework</td></tr>
                  <tr><td className="px-4 py-2 font-semibold">Deep Work</td><td className="px-4 py-2">50m / 10m</td><td className="px-4 py-2">JEE/NEET numericals, UPSC answer writing, NEB chapters</td></tr>
                  <tr><td className="px-4 py-2 font-semibold">Exam Sprint</td><td className="px-4 py-2">90m / 15m</td><td className="px-4 py-2">Mock tests &amp; full past year question papers</td></tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-bold text-gray-900">Frequently Asked Questions</h2>
              {POMO_FAQ_SCHEMA.mainEntity.map(q => (
                <div key={q.name} className="bg-white border border-gray-200 rounded-xl p-4">
                  <h3 className="text-sm font-bold text-gray-900 mb-1">{q.name}</h3>
                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{q.acceptedAnswer.text}</p>
                </div>
              ))}
            </div>
          </section>

          <ToolsFooterLinks currentPath="/pomodoro" />
        </div>
      )}
    </>
  );
}
