import { useState, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "wouter";
import {
  Calculator,
  ChevronDown,
  Info,
  CheckCircle,
  Percent,
  Award,
  BookOpen,
  HelpCircle,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { ToolsFooterLinks } from "@/components/ToolsFooterLinks";

// ── Types & Constants ─────────────────────────────────────────────────────────
type GradeLevel = 10 | 11 | 12;
type StreamType = "science" | "management" | "humanities";
type InputMode = "marks" | "grade";

type SubjectEntry = {
  id: string;
  name: string;
  creditHours: number;
  maxTheory: number;
  maxPractical: number;
  theoryMarks: string;
  practicalMarks: string;
  theoryGP: number | null;
  practicalGP: number | null;
};

type OptionalOption = {
  value: string;
  label: string;
  maxTheory: number;
  maxPractical: number;
  creditHours: number;
};

// Official NEB / CDC Letter Grading Directive 2078/2080 Scale
const GRADE_BANDS = [
  { grade: "A+", gp: 4.0, minPct: 90, maxPct: 100, desc: "Outstanding" },
  { grade: "A",  gp: 3.6, minPct: 80, maxPct: 89.99, desc: "Excellent" },
  { grade: "B+", gp: 3.2, minPct: 70, maxPct: 79.99, desc: "Very Good" },
  { grade: "B",  gp: 2.8, minPct: 60, maxPct: 69.99, desc: "Good" },
  { grade: "C+", gp: 2.4, minPct: 50, maxPct: 59.99, desc: "Satisfactory" },
  { grade: "C",  gp: 2.0, minPct: 40, maxPct: 49.99, desc: "Acceptable" },
  { grade: "D",  gp: 1.6, minPct: 35, maxPct: 39.99, desc: "Basic" },
  { grade: "NG", gp: 0.0, minPct: 0,  maxPct: 34.99, desc: "Non-Graded" },
];

function gradeOptionsFor(maxMarks: number, isPractical = false) {
  return GRADE_BANDS.filter(b => !(isPractical && b.grade === "D")).map(b => {
    if (b.grade === "NG") {
      const cutoff = isPractical ? +(maxMarks * 0.4).toFixed(2) : +(maxMarks * 0.35).toFixed(2);
      return {
        value: b.gp,
        label: `NG  (Below ${cutoff}/${maxMarks})`,
      };
    }
    const low = +((b.minPct / 100) * maxMarks).toFixed(2);
    const high = +((b.grade === "A+" ? 1 : (b.minPct + 10) / 100) * maxMarks).toFixed(2);
    return {
      value: b.gp,
      label: `${b.grade.padEnd(2, " ")} (${low}–${high} / ${maxMarks})`,
    };
  });
}

function marksToGP(obtained: number, max: number, isPractical: boolean): number {
  if (isNaN(obtained) || obtained < 0 || max <= 0) return 0;
  const pct = (Math.min(obtained, max) / max) * 100;
  if (isPractical && pct < 40) return 0.0; // NEB requires 40% min in practical
  if (!isPractical && pct < 35) return 0.0; // NEB requires 35% min in theory
  if (pct >= 90) return 4.0;
  if (pct >= 80) return 3.6;
  if (pct >= 70) return 3.2;
  if (pct >= 60) return 2.8;
  if (pct >= 50) return 2.4;
  if (pct >= 40) return 2.0;
  if (pct >= 35) return 1.6;
  return 0.0;
}

function gpToBadge(gp: number): {
  letter: string;
  label: string;
  color: string;
  bg: string;
  division: string;
} {
  if (gp >= 3.6) return { letter: "A+", label: "Outstanding",  color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200", division: "Distinction" };
  if (gp >= 3.2) return { letter: "A",  label: "Excellent",    color: "text-green-700",   bg: "bg-green-50 border-green-200",   division: "First Division" };
  if (gp >= 2.8) return { letter: "B+", label: "Very Good",    color: "text-blue-700",    bg: "bg-blue-50 border-blue-200",     division: "First Division" };
  if (gp >= 2.4) return { letter: "B",  label: "Good",         color: "text-indigo-700",  bg: "bg-indigo-50 border-indigo-200", division: "Second Division" };
  if (gp >= 2.0) return { letter: "C+", label: "Satisfactory", color: "text-yellow-700",  bg: "bg-yellow-50 border-yellow-200", division: "Second Division" };
  if (gp >= 1.6) return { letter: "C",  label: "Acceptable",   color: "text-orange-700",  bg: "bg-orange-50 border-orange-200", division: "Third Division / Pass" };
  if (gp > 0)    return { letter: "D",  label: "Basic",        color: "text-amber-700",   bg: "bg-amber-50 border-amber-200",   division: "Basic Pass" };
  return                { letter: "NG", label: "Non-Graded",   color: "text-red-700",     bg: "bg-red-50 border-red-200",       division: "Non-Graded (Fail)" };
}

function computeSubjectResult(sub: SubjectEntry, mode: InputMode): {
  gpa: number | null;
  theoryGP: number | null;
  practicalGP: number | null;
  isNG: boolean;
} {
  let tGP: number | null = null;
  let pGP: number | null = null;

  if (mode === "marks") {
    const tNum = sub.theoryMarks.trim() === "" ? null : parseFloat(sub.theoryMarks);
    const pNum = sub.practicalMarks.trim() === "" ? null : parseFloat(sub.practicalMarks);
    if (tNum === null || pNum === null || isNaN(tNum) || isNaN(pNum)) {
      return { gpa: null, theoryGP: null, practicalGP: null, isNG: false };
    }
    tGP = marksToGP(tNum, sub.maxTheory, false);
    pGP = marksToGP(pNum, sub.maxPractical, true);
  } else {
    if (sub.theoryGP === null || sub.practicalGP === null) {
      return { gpa: null, theoryGP: null, practicalGP: null, isNG: false };
    }
    tGP = sub.theoryGP;
    pGP = sub.practicalGP;
  }

  // If either theory or practical is NG (0.0), the subject fails (NG) per NEB rules
  if (tGP === 0 || pGP === 0) {
    return { gpa: 0.0, theoryGP: tGP, practicalGP: pGP, isNG: true };
  }

  const totalMax = sub.maxTheory + sub.maxPractical;
  const weightedGpa = (tGP * sub.maxTheory + pGP * sub.maxPractical) / totalMax;
  return { gpa: weightedGpa, theoryGP: tGP, practicalGP: pGP, isNG: false };
}

// ── Subject Definitions ───────────────────────────────────────────────────────
const MANAGEMENT_OPTIONALS: OptionalOption[] = [
  { value: "accountancy",  label: "Accountancy",               maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "economics",    label: "Economics",                 maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "business",     label: "Business Studies",          maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "computer",     label: "Computer Science (50+50)",  maxTheory: 50, maxPractical: 50, creditHours: 5 },
  { value: "hotel",        label: "Hotel Management (50+50)",  maxTheory: 50, maxPractical: 50, creditHours: 5 },
  { value: "businessMath", label: "Business Mathematics",      maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "marketing",    label: "Marketing",                 maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "finance",      label: "Finance",                   maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "tourism",      label: "Tourism & Mountaineering",  maxTheory: 75, maxPractical: 25, creditHours: 5 },
];

const HUMANITIES_OPTIONALS: OptionalOption[] = [
  { value: "sociology",    label: "Sociology",                 maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "economics",    label: "Economics",                 maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "psychology",   label: "Psychology",                maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "masscomm",     label: "Mass Communication",        maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "rural",        label: "Rural Development",         maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "population",   label: "Population Studies",        maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "majorEnglish", label: "Major English",             maxTheory: 75, maxPractical: 25, creditHours: 5 },
  { value: "majorNepali",  label: "Major Nepali",              maxTheory: 75, maxPractical: 25, creditHours: 5 },
];

const SEE_OPT_I: OptionalOption[] = [
  { value: "optMath",   label: "Optional Mathematics",    maxTheory: 75, maxPractical: 25, creditHours: 4 },
  { value: "computer",  label: "Computer Science (50+50)", maxTheory: 50, maxPractical: 50, creditHours: 4 },
  { value: "economics", label: "Economics",               maxTheory: 75, maxPractical: 25, creditHours: 4 },
  { value: "geography", label: "Geography",               maxTheory: 75, maxPractical: 25, creditHours: 4 },
  { value: "history",   label: "History",                 maxTheory: 75, maxPractical: 25, creditHours: 4 },
  { value: "account",   label: "Accountancy",             maxTheory: 75, maxPractical: 25, creditHours: 4 },
];

const SEE_OPT_II: OptionalOption[] = [
  { value: "computer",    label: "Computer Science (50+50)",       maxTheory: 50, maxPractical: 50, creditHours: 4 },
  { value: "accountancy", label: "Accountancy & Office Practice",  maxTheory: 75, maxPractical: 25, creditHours: 4 },
  { value: "health",      label: "Health & Physical Education",    maxTheory: 75, maxPractical: 25, creditHours: 4 },
  { value: "economics",   label: "Economics",                      maxTheory: 75, maxPractical: 25, creditHours: 4 },
  { value: "agriculture", label: "Agriculture",                    maxTheory: 75, maxPractical: 25, creditHours: 4 },
  { value: "education",   label: "Education",                      maxTheory: 75, maxPractical: 25, creditHours: 4 },
  { value: "journalism",  label: "Journalism",                     maxTheory: 75, maxPractical: 25, creditHours: 4 },
];

function makeSubject(
  id: string,
  name: string,
  creditHours: number,
  maxTheory = 75,
  maxPractical = 25,
): SubjectEntry {
  return {
    id,
    name,
    creditHours,
    maxTheory,
    maxPractical,
    theoryMarks: "",
    practicalMarks: "",
    theoryGP: null,
    practicalGP: null,
  };
}

// ── Reusable Subject Row Component ────────────────────────────────────────────
function SubjectRow({
  sub,
  mode,
  onChange,
  selector,
}: {
  sub: SubjectEntry;
  mode: InputMode;
  onChange: (patch: Partial<SubjectEntry>) => void;
  selector?: React.ReactNode;
}) {
  const res = computeSubjectResult(sub, mode);
  const badge = res.gpa !== null ? gpToBadge(res.gpa) : null;
  const theoryGrades = useMemo(() => gradeOptionsFor(sub.maxTheory, false), [sub.maxTheory]);
  const practicalGrades = useMemo(() => gradeOptionsFor(sub.maxPractical, true), [sub.maxPractical]);

  const theoryVal = parseFloat(sub.theoryMarks);
  const practicalVal = parseFloat(sub.practicalMarks);
  const theoryOutOfRange = mode === "marks" && sub.theoryMarks !== "" && (theoryVal < 0 || theoryVal > sub.maxTheory);
  const practicalOutOfRange = mode === "marks" && sub.practicalMarks !== "" && (practicalVal < 0 || practicalVal > sub.maxPractical);

  return (
    <div className={`rounded-2xl border p-4 transition-all ${badge ? badge.bg : "bg-white border-gray-200/80 shadow-xs"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-gray-900">{sub.name}</span>
          <span className="text-[11px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
            {sub.maxTheory} Th + {sub.maxPractical} Pr · {sub.creditHours} CH
          </span>
        </div>
        {badge && (
          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border bg-white ${badge.color}`}>
            {res.isNG ? "NG (Fail)" : `${badge.letter} · ${res.gpa!.toFixed(2)} GP`}
          </span>
        )}
      </div>

      {selector && <div className="mb-3">{selector}</div>}

      {mode === "marks" ? (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-1">
              Theory Marks <span className="font-normal text-gray-400">(out of {sub.maxTheory})</span>
            </label>
            <input
              type="number"
              min={0}
              max={sub.maxTheory}
              step="0.5"
              placeholder={`0 – ${sub.maxTheory}`}
              value={sub.theoryMarks}
              onChange={e => onChange({ theoryMarks: e.target.value })}
              className={`w-full px-3 py-2 bg-white border rounded-xl text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 ${
                theoryOutOfRange ? "border-red-400 focus:ring-red-400" : "border-gray-200 focus:ring-blue-500"
              }`}
            />
            {theoryOutOfRange && (
              <p className="text-[11px] text-red-600 mt-1">Max {sub.maxTheory} marks</p>
            )}
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-1">
              Practical / Internal <span className="font-normal text-gray-400">(out of {sub.maxPractical})</span>
            </label>
            <input
              type="number"
              min={0}
              max={sub.maxPractical}
              step="0.5"
              placeholder={`0 – ${sub.maxPractical}`}
              value={sub.practicalMarks}
              onChange={e => onChange({ practicalMarks: e.target.value })}
              className={`w-full px-3 py-2 bg-white border rounded-xl text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 ${
                practicalOutOfRange ? "border-red-400 focus:ring-red-400" : "border-gray-200 focus:ring-blue-500"
              }`}
            />
            {practicalOutOfRange && (
              <p className="text-[11px] text-red-600 mt-1">Max {sub.maxPractical} marks</p>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-1">
              Theory Grade <span className="font-normal text-gray-400">({sub.maxTheory} marks)</span>
            </label>
            <div className="relative">
              <select
                value={sub.theoryGP ?? ""}
                onChange={e => onChange({ theoryGP: e.target.value === "" ? null : parseFloat(e.target.value) })}
                className="w-full appearance-none pl-3 pr-8 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="">Select grade</option>
                {theoryGrades.map(g => (
                  <option key={g.label} value={g.value}>{g.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-1">
              Practical Grade <span className="font-normal text-gray-400">({sub.maxPractical} marks)</span>
            </label>
            <div className="relative">
              <select
                value={sub.practicalGP ?? ""}
                onChange={e => onChange({ practicalGP: e.target.value === "" ? null : parseFloat(e.target.value) })}
                className="w-full appearance-none pl-3 pr-8 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="">Select grade</option>
                {practicalGrades.map(g => (
                  <option key={g.label} value={g.value}>{g.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Result Summary Panel ──────────────────────────────────────────────────────
function ResultPanel({
  subjects,
  mode,
  gradeLevel,
}: {
  subjects: SubjectEntry[];
  mode: InputMode;
  gradeLevel: GradeLevel;
}) {
  const evaluated = useMemo(() => {
    return subjects.map(sub => ({
      sub,
      res: computeSubjectResult(sub, mode),
    }));
  }, [subjects, mode]);

  const filled = evaluated.filter(e => e.res.gpa !== null);

  if (filled.length === 0) {
    return (
      <div className="rounded-2xl bg-gray-50 border border-dashed border-gray-300 p-6 text-center">
        <Calculator className="w-8 h-8 text-gray-300 mx-auto mb-2" />
        <p className="text-sm text-gray-500 font-medium">
          Enter your {mode === "marks" ? "theory & practical marks" : "letter grades"} above to calculate your{" "}
          {gradeLevel === 10 ? "SEE Class 10" : `NEB Class ${gradeLevel}`} GPA instantly.
        </p>
      </div>
    );
  }

  const hasNG = filled.some(e => e.res.isNG);
  const totalCredits = filled.reduce((acc, e) => acc + e.sub.creditHours, 0);
  const weightedSum = filled.reduce((acc, e) => acc + e.res.gpa! * e.sub.creditHours, 0);
  const finalGpa = totalCredits > 0 ? weightedSum / totalCredits : 0;
  const estPct = ((finalGpa / 4.0) * 100).toFixed(1);
  const badge = hasNG ? gpToBadge(0) : gpToBadge(finalGpa);

  const performance = hasNG
    ? "One or more subjects have NG (Non-Graded). You must pass both Theory (35%+) and Practical (40%+) to obtain an overall GPA."
    : finalGpa >= 3.6
      ? "Outstanding! You qualify for top merit scholarships and competitive university admissions in Nepal."
      : finalGpa >= 3.2
        ? "Excellent! Eligible for Science, MBBS (CEE), IOE Engineering, BSc CSIT, and top bachelor programs."
        : finalGpa >= 2.8
          ? "Very Good! Eligible for Science, Management, CSIT, BCA, BIT, and most university programs."
          : finalGpa >= 2.4
            ? "Good performance! Eligible for Management, Humanities, BBA, BBS, and standard degree programs."
            : finalGpa >= 2.0
              ? "Satisfactory. Meets minimum eligibility criteria for general college admissions."
              : "Basic pass according to NEB criteria. Consider grade improvement if aiming for competitive cutoffs.";

  return (
    <div className={`rounded-2xl border p-5 sm:p-6 ${badge.bg}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">
          {gradeLevel === 10 ? "SEE Class 10" : `NEB Class ${gradeLevel}`} Result ({filled.length}/{subjects.length} subjects)
        </span>
        <span className={`text-xs font-bold px-3 py-1 rounded-full border bg-white ${badge.color}`}>
          {hasNG ? "Grade NG — Non-Graded" : `Grade ${badge.letter} — ${badge.label}`}
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-4 mb-2">
        <div className="flex items-end gap-2">
          <span className={`text-5xl sm:text-6xl font-black leading-none ${badge.color}`}>
            {hasNG ? "NG" : finalGpa.toFixed(2)}
          </span>
          {!hasNG && <span className="text-lg text-gray-500 font-semibold mb-1">/ 4.00</span>}
        </div>
        {!hasNG && (
          <div className="bg-white/80 border border-white rounded-xl px-3 py-1.5 text-xs">
            <span className="text-gray-500 block">Approx. Percentage</span>
            <span className="font-bold text-gray-900 text-sm">{estPct}% · {badge.division}</span>
          </div>
        )}
      </div>

      <p className={`text-sm font-medium mt-3 ${badge.color}`}>{performance}</p>

      {/* Subject-wise breakdown */}
      <div className="mt-5 pt-4 border-t border-black/10 space-y-2.5">
        <p className="text-xs font-bold text-gray-600 uppercase tracking-wide">Subject-wise Breakdown</p>
        {filled.map(({ sub, res }) => {
          const b = gpToBadge(res.gpa!);
          const pct = (res.gpa! / 4.0) * 100;
          return (
            <div key={sub.id}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-gray-800 font-semibold">{sub.name}</span>
                <span className={`font-bold ${b.color}`}>
                  {res.isNG ? "NG · 0.00" : `${b.letter} · ${res.gpa!.toFixed(2)}`}
                </span>
              </div>
              <div className="h-2 bg-white/70 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    res.isNG
                      ? "bg-red-400"
                      : res.gpa! >= 3.2
                        ? "bg-emerald-500"
                        : res.gpa! >= 2.4
                          ? "bg-blue-500"
                          : "bg-amber-500"
                  }`}
                  style={{ width: `${Math.max(pct, 4)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── GPA to Percentage Converter Widget ────────────────────────────────────────
function GpaPercentageConverter() {
  const [val, setVal] = useState<string>("3.60");
  const [type, setType] = useState<"gpaToPct" | "pctToGpa">("gpaToPct");

  const num = parseFloat(val) || 0;

  const converted = useMemo(() => {
    if (type === "gpaToPct") {
      const gpa = Math.min(Math.max(num, 0), 4.0);
      const estPct = ((gpa / 4.0) * 100).toFixed(1);
      const badge = gpToBadge(gpa);
      return {
        label: "Estimated Percentage",
        result: `${estPct}%`,
        detail: `${badge.division} · Grade ${badge.letter} (${badge.label})`,
      };
    }
    const pct = Math.min(Math.max(num, 0), 100);
    let gpa = 0.0;
    if (pct >= 90) gpa = 4.0;
    else if (pct >= 80) gpa = 3.6;
    else if (pct >= 70) gpa = 3.2;
    else if (pct >= 60) gpa = 2.8;
    else if (pct >= 50) gpa = 2.4;
    else if (pct >= 40) gpa = 2.0;
    else if (pct >= 35) gpa = 1.6;
    const badge = gpToBadge(gpa);
    return {
      label: "Equivalent NEB / SEE GPA",
      result: `${gpa.toFixed(2)} / 4.00`,
      detail: `Grade ${badge.letter} · ${badge.division}`,
    };
  }, [num, type]);

  return (
    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200/80 rounded-2xl p-5 my-8 shadow-xs">
      <div className="flex items-center gap-2 mb-2">
        <Percent className="w-5 h-5 text-blue-600" />
        <h2 className="text-base font-bold text-gray-900">Instant GPA to Percentage Converter (Nepal)</h2>
      </div>
      <p className="text-xs text-gray-600 mb-4">
        Convert your NEB Class 11/12 or SEE Class 10 GPA to approximate percentage, or find your GPA from total percentage.
      </p>

      <div className="flex gap-2 mb-3">
        <button
          onClick={() => { setType("gpaToPct"); setVal("3.60"); }}
          className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all ${
            type === "gpaToPct" ? "bg-blue-600 text-white shadow-xs" : "bg-white text-gray-700 border border-gray-200"
          }`}
        >
          GPA to Percentage (%)
        </button>
        <button
          onClick={() => { setType("pctToGpa"); setVal("85"); }}
          className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all ${
            type === "pctToGpa" ? "bg-blue-600 text-white shadow-xs" : "bg-white text-gray-700 border border-gray-200"
          }`}
        >
          Percentage (%) to GPA
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">
            {type === "gpaToPct" ? "Enter GPA (0.00 – 4.00)" : "Enter Percentage (0 – 100%)"}
          </label>
          <input
            type="number"
            step={type === "gpaToPct" ? "0.01" : "1"}
            min="0"
            max={type === "gpaToPct" ? "4" : "100"}
            value={val}
            onChange={e => setVal(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-xl text-base font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="bg-white border border-blue-100 rounded-xl p-3 text-center shadow-xs">
          <span className="text-[11px] font-semibold text-gray-400 block uppercase">{converted.label}</span>
          <span className="text-2xl font-black text-blue-700 block">{converted.result}</span>
          <span className="text-xs text-gray-600 block mt-0.5">{converted.detail}</span>
        </div>
      </div>
    </div>
  );
}

// ── Schemas (No aggregateRating so Google won't show rating prefix) ───────────
const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How is NEB GPA calculated for Class 11 and Class 12 in Nepal?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "NEB calculates GPA using credit-hour weighted grade points across 6 subjects. Each subject combines Theory and Practical/Internal grade points based on their mark weight (75+25 for most subjects, 50+50 for Computer Science and Hotel Management). Final GPA = Sum of (Subject GPA × Credit Hours) ÷ Total Credit Hours.",
      },
    },
    {
      "@type": "Question",
      name: "How is SEE Class 10 GPA calculated in Nepal?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "SEE Class 10 GPA is calculated across 7 subjects (5 Compulsory + Optional I + Optional II). Most subjects have 75 Theory + 25 Internal marks, while Computer Science has 50 Theory + 50 Practical marks. Students must score at least 35% in theory and 40% in practical separately to avoid NG (Non-Graded).",
      },
    },
    {
      "@type": "Question",
      name: "What is the official NEB and SEE grading system scale?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Under the CDC Letter Grading Directive: A+ (90–100%, 4.0 GP), A (80–89%, 3.6 GP), B+ (70–79%, 3.2 GP), B (60–69%, 2.8 GP), C+ (50–59%, 2.4 GP), C (40–49%, 2.0 GP), D (35–39%, 1.6 GP), and NG (Below 35%, 0.0 GP).",
      },
    },
    {
      "@type": "Question",
      name: "What are the passing marks for NEB Class 12, Class 11, and SEE?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "To pass, students must achieve at least 35% in theory (26.25 out of 75, or 17.5 out of 50) and at least 40% in practical/internal (10 out of 25, or 20 out of 50) separately. Scoring below the minimum in either component results in NG.",
      },
    },
    {
      "@type": "Question",
      name: "How do I convert NEB or SEE GPA into percentage?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "To estimate percentage from GPA on a 4.0 scale, use (GPA ÷ 4.0) × 100. For example, 3.60 GPA is approximately 90%, 3.20 GPA is 80%, and 2.80 GPA is 70%.",
      },
    },
    {
      "@type": "Question",
      name: "What GPA is required for MBBS, Engineering (IOE), and CSIT in Nepal?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "For MBBS/BDS (CEE): Minimum 2.4 GPA (or 50% aggregate in PCB) in Class 12 Science, though top merit requires 3.2+. For IOE Engineering (TU): Minimum C grade in all subjects and 2.4+ GPA. For BSc CSIT and BCA: Minimum 2.0 GPA (C+ / C depending on university).",
      },
    },
  ],
};

const WEBAPP_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "GPA Calculator Nepal — Class 10 (SEE), Class 11 & Class 12 NEB",
  applicationCategory: "EducationApplication",
  operatingSystem: "Web Browser",
  url: "https://www.studenthubnp.com/tools/gpa-calculator",
  description:
    "Calculate your exact SEE Class 10, NEB Class 11 & Class 12 GPA in seconds. Enter marks or letter grades for Science, Management & SEE. 100% free & accurate.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "NPR" },
  featureList: [
    "Class 10 (SEE), Class 11 (NEB) & Class 12 (NEB) GPA calculation",
    "Toggle between Exact Marks mode and Letter Grade mode",
    "Science stream with Biology (75+25) or Computer Science (50+50)",
    "Management & Humanities subject selectors",
    "SEE Optional I & Optional II with Computer Science (50+50) support",
    "Official CDC credit-hour weighted GPA and NG validation",
    "Instant GPA to Percentage converter",
  ],
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.studenthubnp.com" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.studenthubnp.com/tools" },
    { "@type": "ListItem", position: 3, name: "GPA Calculator Nepal", item: "https://www.studenthubnp.com/tools/gpa-calculator" },
  ],
};

const HOWTO_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How to Calculate NEB & SEE GPA in Nepal",
  description: "Step-by-step guide to calculate your Class 10 (SEE), Class 11, or Class 12 NEB GPA using marks or letter grades.",
  step: [
    { "@type": "HowToStep", name: "Select Your Class", text: "Choose Class 10 (SEE), Class 11 (NEB), or Class 12 (NEB) at the top of the calculator." },
    { "@type": "HowToStep", name: "Choose Input Method & Stream", text: "Toggle between By Marks (Exact) or By Letter Grade, and pick Science (Biology or Computer Science), Management, or Humanities." },
    { "@type": "HowToStep", name: "Enter Marks or Grades", text: "Enter your Theory and Practical/Internal marks or grades for each subject." },
    { "@type": "HowToStep", name: "View Instant GPA & Percentage", text: "Your exact credit-hour weighted GPA, letter grade, division, and approximate percentage appear automatically." },
  ],
};

// ── Main Component ────────────────────────────────────────────────────────────
export default function GpaCalculator() {
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>(12);
  const [stream, setStream] = useState<StreamType>("science");
  const [inputMode, setInputMode] = useState<InputMode>("marks");

  // Science optional choice
  const [scienceOpt, setScienceOpt] = useState<"biology" | "computer">("biology");

  // Management Math vs Social
  const [mgmtCore, setMgmtCore] = useState<"math" | "social">("social");
  const [mgmtOpts, setMgmtOpts] = useState<[string, string, string]>([
    "accountancy",
    "economics",
    "business",
  ]);

  // Humanities 3 optionals
  const [humOpts, setHumOpts] = useState<[string, string, string]>([
    "sociology",
    "economics",
    "masscomm",
  ]);

  // SEE Optional I & II
  const [seeOpt1, setSeeOpt1] = useState<string>("optMath");
  const [seeOpt2, setSeeOpt2] = useState<string>("computer");

  // Store values by subject key so switching modes/tabs keeps data cleanly
  const [entries, setEntries] = useState<Record<string, Partial<SubjectEntry>>>({});

  const updateEntry = (id: string, patch: Partial<SubjectEntry>) => {
    setEntries(prev => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  };

  // Build active subject list dynamically
  const subjects: SubjectEntry[] = useMemo(() => {
    const merge = (base: SubjectEntry): SubjectEntry => ({
      ...base,
      ...(entries[base.id] ?? {}),
      name: base.name,
      creditHours: base.creditHours,
      maxTheory: base.maxTheory,
      maxPractical: base.maxPractical,
    });

    if (gradeLevel === 10) {
      const opt1Meta = SEE_OPT_I.find(o => o.value === seeOpt1) ?? SEE_OPT_I[0];
      const opt2Meta = SEE_OPT_II.find(o => o.value === seeOpt2) ?? SEE_OPT_II[0];
      return [
        merge(makeSubject("see_eng", "Compulsory English", 4, 75, 25)),
        merge(makeSubject("see_nep", "Compulsory Nepali", 4, 75, 25)),
        merge(makeSubject("see_math", "Compulsory Mathematics", 4, 75, 25)),
        merge(makeSubject("see_sci", "Science & Technology", 4, 75, 25)),
        merge(makeSubject("see_soc", "Social Studies", 4, 75, 25)),
        merge(makeSubject(`see_opt1_${opt1Meta.value}`, `Opt I: ${opt1Meta.label}`, opt1Meta.creditHours, opt1Meta.maxTheory, opt1Meta.maxPractical)),
        merge(makeSubject(`see_opt2_${opt2Meta.value}`, `Opt II: ${opt2Meta.label}`, opt2Meta.creditHours, opt2Meta.maxTheory, opt2Meta.maxPractical)),
      ];
    }

    if (stream === "science") {
      return [
        merge(makeSubject(`neb${gradeLevel}_eng`, "Compulsory English", 4, 75, 25)),
        merge(makeSubject(`neb${gradeLevel}_nep`, "Compulsory Nepali", 3, 75, 25)),
        merge(makeSubject(`neb${gradeLevel}_phy`, "Physics", 5, 75, 25)),
        merge(makeSubject(`neb${gradeLevel}_che`, "Chemistry", 5, 75, 25)),
        merge(makeSubject(`neb${gradeLevel}_mat`, "Mathematics", 5, 75, 25)),
        scienceOpt === "biology"
          ? merge(makeSubject(`neb${gradeLevel}_bio`, "Biology", 5, 75, 25))
          : merge(makeSubject(`neb${gradeLevel}_csc`, "Computer Science", 5, 50, 50)),
      ];
    }

    if (stream === "management") {
      const optRows = mgmtOpts.map((val, idx) => {
        const meta = MANAGEMENT_OPTIONALS.find(o => o.value === val) ?? MANAGEMENT_OPTIONALS[idx];
        return merge(makeSubject(`neb${gradeLevel}_mgmt_${idx}_${meta.value}`, meta.label, meta.creditHours, meta.maxTheory, meta.maxPractical));
      });
      return [
        merge(makeSubject(`neb${gradeLevel}_eng`, "Compulsory English", 4, 75, 25)),
        merge(makeSubject(`neb${gradeLevel}_nep`, "Compulsory Nepali", 3, 75, 25)),
        mgmtCore === "math"
          ? merge(makeSubject(`neb${gradeLevel}_mcore_math`, "Mathematics", 5, 75, 25))
          : merge(makeSubject(`neb${gradeLevel}_mcore_soc`, "Social Studies & Life Skills", 5, 75, 25)),
        ...optRows,
      ];
    }

    // Humanities
    const humRows = humOpts.map((val, idx) => {
      const meta = HUMANITIES_OPTIONALS.find(o => o.value === val) ?? HUMANITIES_OPTIONALS[idx];
      return merge(makeSubject(`neb${gradeLevel}_hum_${idx}_${meta.value}`, meta.label, meta.creditHours, meta.maxTheory, meta.maxPractical));
    });
    return [
      merge(makeSubject(`neb${gradeLevel}_eng`, "Compulsory English", 4, 75, 25)),
      merge(makeSubject(`neb${gradeLevel}_nep`, "Compulsory Nepali", 3, 75, 25)),
      merge(makeSubject(`neb${gradeLevel}_hum_soc`, "Social Studies & Life Skills", 5, 75, 25)),
      ...humRows,
    ];
  }, [gradeLevel, stream, scienceOpt, mgmtCore, mgmtOpts, humOpts, seeOpt1, seeOpt2, entries]);

  const handleReset = () => setEntries({});

  const fillSample = () => {
    const sample: Record<string, Partial<SubjectEntry>> = {};
    subjects.forEach((s, i) => {
      const tPct = i % 2 === 0 ? 0.88 : 0.82;
      const pPct = 0.94;
      sample[s.id] = {
        theoryMarks: String(Math.round(s.maxTheory * tPct)),
        practicalMarks: String(Math.round(s.maxPractical * pPct)),
        theoryGP: i % 2 === 0 ? 3.6 : 3.2,
        practicalGP: 4.0,
      };
    });
    setEntries(prev => ({ ...prev, ...sample }));
  };

  // Dynamic SEO Title & Description based on selected grade level
  const seoMeta = useMemo(() => {
    if (gradeLevel === 10) {
      return {
        title: "SEE GPA Calculator Class 10 Nepal — Calculate Exact GPA Free",
        description:
          "Calculate your exact SEE Class 10 GPA in seconds. Enter marks or letter grades for compulsory subjects, Optional Math & Computer Science (50+50). 100% free & accurate.",
      };
    }
    if (gradeLevel === 11) {
      return {
        title: "GPA Calculator Class 11 NEB Nepal — Marks & Grade Calculator",
        description:
          "Calculate your exact NEB Class 11 GPA for Science, Management & Humanities. Enter theory & practical marks or grades with Biology & Computer Science (50+50) support.",
      };
    }
    return {
      title: "GPA Calculator Nepal — Class 10 (SEE), 11 & 12 NEB Free",
      description:
        "Calculate your exact SEE Class 10, NEB Class 11 & Class 12 GPA in seconds. Enter marks or letter grades for Science & Management. 100% free & accurate.",
    };
  }, [gradeLevel]);

  return (
    <>
      <Helmet>
        <title>{seoMeta.title}</title>
        <meta name="description" content={seoMeta.description} />
        <meta
          name="keywords"
          content="gpa calculator nepal, gpa calculator class 12, gpa calculator for class 12, gpa calculator class 10, see gpa calculator, gpa calculator for class 11, neb gpa calculator, neb grade calculator, gpa to percentage nepal, class 12 gpa calculator nepal, see result gpa calculator, neb science gpa calculator, neb management gpa calculator"
        />
        <meta name="geo.region" content="NP" />
        <meta name="geo.placename" content="Nepal" />
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />

        <meta property="og:title" content={seoMeta.title} />
        <meta property="og:description" content={seoMeta.description} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://www.studenthubnp.com/tools/gpa-calculator" />
        <meta property="og:image" content="https://www.studenthubnp.com/opengraph.jpg" />
        <meta property="og:site_name" content="Student Hub Nepal" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={seoMeta.title} />
        <meta name="twitter:description" content={seoMeta.description} />

        <link rel="canonical" href="https://www.studenthubnp.com/tools/gpa-calculator" />
        <script type="application/ld+json">{JSON.stringify(FAQ_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(HOWTO_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(WEBAPP_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(BREADCRUMB_SCHEMA)}</script>
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-5">
          <Link href="/" className="hover:text-blue-600 transition-colors">Home</Link>
          <span>/</span>
          <Link href="/tools" className="hover:text-blue-600 transition-colors">Tools</Link>
          <span>/</span>
          <span className="text-gray-700 font-medium">GPA Calculator Nepal</span>
        </nav>

        {/* Header */}
        <div className="mb-6">
          <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 text-xs font-bold px-3 py-1 rounded-full mb-3">
            <Calculator className="w-3.5 h-3.5" />
            Official CDC / NEB Grading Standard
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            GPA Calculator Nepal — Class 10 (SEE), 11 & 12
          </h1>
          <p className="text-sm text-gray-600 mt-1.5">
            Select your class, stream, and enter either exact marks or letter grades to get your precise credit-hour weighted GPA instantly.
          </p>
        </div>

        {/* Top Controls: Class Selector + Input Mode Toggle */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 mb-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Grade Level */}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1.5">
                1. Select Class / Exam
              </span>
              <div className="inline-flex bg-gray-100 p-1 rounded-xl gap-1">
                {([
                  { g: 10 as GradeLevel, label: "Class 10 (SEE)" },
                  { g: 11 as GradeLevel, label: "Class 11 (NEB)" },
                  { g: 12 as GradeLevel, label: "Class 12 (NEB)" },
                ]).map(item => (
                  <button
                    key={item.g}
                    onClick={() => setGradeLevel(item.g)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      gradeLevel === item.g
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Marks vs Grade Toggle */}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1.5">
                2. Input Method
              </span>
              <div className="inline-flex bg-gray-100 p-1 rounded-xl gap-1">
                <button
                  onClick={() => setInputMode("marks")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    inputMode === "marks"
                      ? "bg-gray-900 text-white shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  By Marks (Exact)
                </button>
                <button
                  onClick={() => setInputMode("grade")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    inputMode === "grade"
                      ? "bg-gray-900 text-white shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  By Letter Grade
                </button>
              </div>
            </div>
          </div>

          {/* Stream Selector for Class 11 & 12 */}
          {gradeLevel !== 10 && (
            <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-gray-500">Stream:</span>
                {(["science", "management", "humanities"] as StreamType[]).map(st => (
                  <button
                    key={st}
                    onClick={() => setStream(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                      stream === st
                        ? "bg-blue-50 text-blue-700 border border-blue-200"
                        : "bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={fillSample}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 px-2.5 py-1 rounded-lg hover:bg-blue-50 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Try Example
                </button>
                <button
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-800 px-2.5 py-1 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>
            </div>
          )}

          {gradeLevel === 10 && (
            <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
              <span className="text-xs text-gray-500">
                7 Subjects: 5 Compulsory + Optional I + Optional II (Computer Science = 50 Th + 50 Pr)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={fillSample}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 px-2.5 py-1 rounded-lg hover:bg-blue-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Try Example
                </button>
                <button
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-800 px-2.5 py-1 rounded-lg hover:bg-gray-100"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Subject Rows */}
        <div className="space-y-3 mb-6">
          {subjects.map((sub, idx) => {
            let selector: React.ReactNode = undefined;

            // Science 6th subject switcher (Biology 75+25 vs Computer Science 50+50)
            if (gradeLevel !== 10 && stream === "science" && idx === 5) {
              selector = (
                <div className="flex gap-2">
                  <button
                    onClick={() => setScienceOpt("biology")}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      scienceOpt === "biology"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    Biology (75 Th + 25 Pr)
                  </button>
                  <button
                    onClick={() => setScienceOpt("computer")}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      scienceOpt === "computer"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    Computer Science (50 Th + 50 Pr)
                  </button>
                </div>
              );
            }

            // Management 3rd subject switcher (Social Studies vs Mathematics)
            if (gradeLevel !== 10 && stream === "management" && idx === 2) {
              selector = (
                <div className="flex gap-2">
                  <button
                    onClick={() => setMgmtCore("social")}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      mgmtCore === "social"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    Social Studies & Life Skills
                  </button>
                  <button
                    onClick={() => setMgmtCore("math")}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      mgmtCore === "math"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    Mathematics
                  </button>
                </div>
              );
            }

            // Management Optionals (indices 3, 4, 5)
            if (gradeLevel !== 10 && stream === "management" && idx >= 3) {
              const optIdx = idx - 3;
              selector = (
                <div className="relative">
                  <select
                    value={mgmtOpts[optIdx]}
                    onChange={e => {
                      const next = [...mgmtOpts] as [string, string, string];
                      next[optIdx] = e.target.value;
                      setMgmtOpts(next);
                    }}
                    className="w-full appearance-none pl-3 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {MANAGEMENT_OPTIONALS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                </div>
              );
            }

            // Humanities Optionals (indices 3, 4, 5)
            if (gradeLevel !== 10 && stream === "humanities" && idx >= 3) {
              const optIdx = idx - 3;
              selector = (
                <div className="relative">
                  <select
                    value={humOpts[optIdx]}
                    onChange={e => {
                      const next = [...humOpts] as [string, string, string];
                      next[optIdx] = e.target.value;
                      setHumOpts(next);
                    }}
                    className="w-full appearance-none pl-3 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {HUMANITIES_OPTIONALS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                </div>
              );
            }

            // SEE Opt I (idx 5) & Opt II (idx 6)
            if (gradeLevel === 10 && idx === 5) {
              selector = (
                <div className="relative">
                  <select
                    value={seeOpt1}
                    onChange={e => setSeeOpt1(e.target.value)}
                    className="w-full appearance-none pl-3 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {SEE_OPT_I.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                </div>
              );
            }
            if (gradeLevel === 10 && idx === 6) {
              selector = (
                <div className="relative">
                  <select
                    value={seeOpt2}
                    onChange={e => setSeeOpt2(e.target.value)}
                    className="w-full appearance-none pl-3 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {SEE_OPT_II.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                </div>
              );
            }

            return (
              <SubjectRow
                key={sub.id}
                sub={sub}
                mode={inputMode}
                onChange={patch => updateEntry(sub.id, patch)}
                selector={selector}
              />
            );
          })}
        </div>

        {/* Live Result Panel */}
        <ResultPanel subjects={subjects} mode={inputMode} gradeLevel={gradeLevel} />

        {/* GPA to Percentage Converter */}
        <GpaPercentageConverter />

        {/* GEO / AI-Search Direct Answer + Reference Guide */}
        <section className="mt-10 space-y-8 text-gray-700">
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-600" />
              <h2 className="text-base font-bold text-gray-900">How is GPA Calculated in Nepal for Class 10 (SEE), 11 &amp; 12 (NEB)?</h2>
            </div>
            <p className="text-sm leading-relaxed text-gray-600">
              In Nepal, the National Examinations Board (NEB) and Curriculum Development Centre (CDC) calculate GPA on a 4.00 scale using credit-hour weighted grade points. Each subject evaluates Theory and Practical/Internal marks separately, requiring at least <strong>35% in Theory</strong> and <strong>40% in Practical</strong> to pass. Most subjects carry 75 Theory + 25 Practical marks, while Computer Science and Hotel Management carry 50 Theory + 50 Practical marks.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
              <div className="bg-white border border-gray-200 rounded-xl p-3">
                <div className="font-bold text-gray-900 mb-0.5">Class 12 (NEB)</div>
                <p className="text-gray-600">6 subjects (Science, Management, Humanities). Credit-hour weighted across 27 total credit hours.</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl p-3">
                <div className="font-bold text-gray-900 mb-0.5">Class 11 (NEB)</div>
                <p className="text-gray-600">6 subjects including Biology (75+25) or Computer Science (50+50) and stream optionals.</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl p-3">
                <div className="font-bold text-gray-900 mb-0.5">Class 10 (SEE)</div>
                <p className="text-gray-600">7 subjects: 5 compulsory + Optional I + Optional II (Computer Science = 50 Th + 50 Pr).</p>
              </div>
            </div>
          </div>

          {/* Official Grading Scale Table */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-bold text-gray-900">Official NEB & SEE Letter Grading Table</h2>
            </div>
            <div className="overflow-x-auto border border-gray-200 rounded-2xl">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3">Percentage</th>
                    <th className="px-4 py-3">Grade</th>
                    <th className="px-4 py-3">Grade Point</th>
                    <th className="px-4 py-3">75 Marks</th>
                    <th className="px-4 py-3">50 Marks</th>
                    <th className="px-4 py-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  <tr><td className="px-4 py-2.5">90% – 100%</td><td className="px-4 py-2.5 font-bold text-emerald-700">A+</td><td className="px-4 py-2.5 font-semibold">4.0</td><td className="px-4 py-2.5">67.5 – 75</td><td className="px-4 py-2.5">45 – 50</td><td className="px-4 py-2.5">Outstanding</td></tr>
                  <tr><td className="px-4 py-2.5">80% – 89%</td><td className="px-4 py-2.5 font-bold text-green-700">A</td><td className="px-4 py-2.5 font-semibold">3.6</td><td className="px-4 py-2.5">60 – 67.4</td><td className="px-4 py-2.5">40 – 44.9</td><td className="px-4 py-2.5">Excellent</td></tr>
                  <tr><td className="px-4 py-2.5">70% – 79%</td><td className="px-4 py-2.5 font-bold text-blue-700">B+</td><td className="px-4 py-2.5 font-semibold">3.2</td><td className="px-4 py-2.5">52.5 – 59.9</td><td className="px-4 py-2.5">35 – 39.9</td><td className="px-4 py-2.5">Very Good</td></tr>
                  <tr><td className="px-4 py-2.5">60% – 69%</td><td className="px-4 py-2.5 font-bold text-indigo-700">B</td><td className="px-4 py-2.5 font-semibold">2.8</td><td className="px-4 py-2.5">45 – 52.4</td><td className="px-4 py-2.5">30 – 34.9</td><td className="px-4 py-2.5">Good</td></tr>
                  <tr><td className="px-4 py-2.5">50% – 59%</td><td className="px-4 py-2.5 font-bold text-yellow-700">C+</td><td className="px-4 py-2.5 font-semibold">2.4</td><td className="px-4 py-2.5">37.5 – 44.9</td><td className="px-4 py-2.5">25 – 29.9</td><td className="px-4 py-2.5">Satisfactory</td></tr>
                  <tr><td className="px-4 py-2.5">40% – 49%</td><td className="px-4 py-2.5 font-bold text-orange-700">C</td><td className="px-4 py-2.5 font-semibold">2.0</td><td className="px-4 py-2.5">30 – 37.4</td><td className="px-4 py-2.5">20 – 24.9</td><td className="px-4 py-2.5">Acceptable</td></tr>
                  <tr><td className="px-4 py-2.5">35% – 39%</td><td className="px-4 py-2.5 font-bold text-amber-700">D</td><td className="px-4 py-2.5 font-semibold">1.6</td><td className="px-4 py-2.5">26.25 – 29.9</td><td className="px-4 py-2.5">17.5 – 19.9</td><td className="px-4 py-2.5">Basic</td></tr>
                  <tr><td className="px-4 py-2.5">Below 35%</td><td className="px-4 py-2.5 font-bold text-red-700">NG</td><td className="px-4 py-2.5 font-semibold">0.0</td><td className="px-4 py-2.5">&lt; 26.25</td><td className="px-4 py-2.5">&lt; 17.5</td><td className="px-4 py-2.5">Non-Graded</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* GPA to Percentage Quick Reference Table */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">GPA to Percentage Chart (NEB &amp; SEE Nepal)</h2>
            <div className="overflow-x-auto border border-gray-200 rounded-2xl">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-2.5">GPA Range</th>
                    <th className="px-4 py-2.5">Equivalent Percentage</th>
                    <th className="px-4 py-2.5">Letter Grade</th>
                    <th className="px-4 py-2.5">Division</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  <tr><td className="px-4 py-2 font-semibold">3.61 – 4.00</td><td className="px-4 py-2">90% – 100%</td><td className="px-4 py-2 font-bold text-emerald-700">A+</td><td className="px-4 py-2">Distinction</td></tr>
                  <tr><td className="px-4 py-2 font-semibold">3.21 – 3.60</td><td className="px-4 py-2">80% – 89.9%</td><td className="px-4 py-2 font-bold text-green-700">A</td><td className="px-4 py-2">First Division</td></tr>
                  <tr><td className="px-4 py-2 font-semibold">2.81 – 3.20</td><td className="px-4 py-2">70% – 79.9%</td><td className="px-4 py-2 font-bold text-blue-700">B+</td><td className="px-4 py-2">First Division</td></tr>
                  <tr><td className="px-4 py-2 font-semibold">2.41 – 2.80</td><td className="px-4 py-2">60% – 69.9%</td><td className="px-4 py-2 font-bold text-indigo-700">B</td><td className="px-4 py-2">Second Division</td></tr>
                  <tr><td className="px-4 py-2 font-semibold">2.01 – 2.40</td><td className="px-4 py-2">50% – 59.9%</td><td className="px-4 py-2 font-bold text-yellow-700">C+</td><td className="px-4 py-2">Second Division</td></tr>
                  <tr><td className="px-4 py-2 font-semibold">1.61 – 2.00</td><td className="px-4 py-2">40% – 49.9%</td><td className="px-4 py-2 font-bold text-orange-700">C</td><td className="px-4 py-2">Third Division</td></tr>
                  <tr><td className="px-4 py-2 font-semibold">1.60</td><td className="px-4 py-2">35% – 39.9%</td><td className="px-4 py-2 font-bold text-amber-700">D</td><td className="px-4 py-2">Basic Pass</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* What is NG */}
          <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-5">
            <h2 className="text-base font-bold text-gray-900 mb-1.5">What is NG (Non-Graded) in NEB &amp; SEE Results?</h2>
            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
              Under the Letter Grading Directive 2078, a student receives <strong>NG (Non-Graded)</strong> if they score below <strong>35% in Theory</strong> (less than 26.25 out of 75, or 17.5 out of 50) OR below <strong>40% in Practical/Internal</strong> (less than 10 out of 25, or 20 out of 50). When a subject is marked NG, the overall marksheet shows NG until the student clears that subject in the NEB Grade Improvement (supplementary) exam.
            </p>
          </div>

          {/* Minimum GPA Cutoffs */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Award className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-bold text-gray-900">Minimum GPA Needed for Higher Studies in Nepal</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { title: "MBBS / BDS / Nursing (CEE)", gpa: "2.4+ GPA (50% in PCB)", desc: "Class 12 Science with Biology, Chemistry & Physics." },
                { title: "IOE Engineering (TU / KU / PU)", gpa: "2.4+ GPA (Min C in PCM)", desc: "Class 12 Science with Physics, Chemistry & Mathematics." },
                { title: "BSc CSIT / BIT / BCA", gpa: "2.0+ GPA (C+ / C)", desc: "Open to Science & Management (with Math/CS) students." },
                { title: "BBA / BBS / CA", gpa: "1.8 – 2.0+ GPA", desc: "Eligible across Science, Management, and Humanities streams." },
              ].map(card => (
                <div key={card.title} className="bg-white border border-gray-200 rounded-xl p-4">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-bold text-gray-900">{card.title}</span>
                    <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                  </div>
                  <div className="text-xs font-bold text-blue-700 mb-1">{card.gpa}</div>
                  <p className="text-xs text-gray-500">{card.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* FAQs */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <HelpCircle className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-bold text-gray-900">Frequently Asked Questions</h2>
            </div>
            <div className="space-y-3">
              {FAQ_SCHEMA.mainEntity.map(q => (
                <div key={q.name} className="bg-white border border-gray-200 rounded-xl p-4">
                  <h3 className="text-sm font-bold text-gray-900 mb-1">{q.name}</h3>
                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{q.acceptedAnswer.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <ToolsFooterLinks currentPath="/tools/gpa-calculator" />
      </div>
    </>
  );
}
