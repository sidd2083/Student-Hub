import { useState, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "wouter";
import { Calculator, ChevronDown, Info, CheckCircle, Percent, Award, BookOpen, HelpCircle } from "lucide-react";

// ── Grade point scale (NEB & SEE Official Scale - Letter Grading Directive 2078) ────────
const THEORY_GRADES = [
  { label: "A+  (90–100%  /  67.5–75)",  value: 4.0 },
  { label: "A   (80–89%   /  60–67.5)",  value: 3.6 },
  { label: "B+  (70–79%   /  52.5–60)",  value: 3.2 },
  { label: "B   (60–69%   /  45–52.5)",  value: 2.8 },
  { label: "C+  (50–59%   /  37.5–45)",  value: 2.4 },
  { label: "C   (40–49%   /  30–37.5)",  value: 2.0 },
  { label: "D   (35–39%   /  26.25–30)", value: 1.6 },
  { label: "NG  (Below 35% / Non-Graded)", value: 0.0 },
];

const PRACTICAL_GRADES = [
  { label: "A+  (22.5–25)",  value: 4.0 },
  { label: "A   (20–22.5)",  value: 3.6 },
  { label: "B+  (17.5–20)",  value: 3.2 },
  { label: "B   (15–17.5)",  value: 2.8 },
  { label: "C+  (12.5–15)",  value: 2.4 },
  { label: "C   (10–12.5)",  value: 2.0 },
  { label: "D   (8.75–10)",  value: 1.6 },
  { label: "NG  (Below 8.75)", value: 0.0 },
];

// Computer Science — Science stream: Theory 50 marks + Practical 50 marks
const CS50_GRADES = [
  { label: "A+  (90–100%  /  45–50)",   value: 4.0 },
  { label: "A   (80–89%   /  40–45)",   value: 3.6 },
  { label: "B+  (70–79%   /  35–40)",   value: 3.2 },
  { label: "B   (60–69%   /  30–35)",   value: 2.8 },
  { label: "C+  (50–59%   /  25–30)",   value: 2.4 },
  { label: "C   (40–49%   /  20–25)",   value: 2.0 },
  { label: "D   (35–39%   /  17.5–20)", value: 1.6 },
  { label: "NG  (Below 35%)",            value: 0.0 },
];

// ── NEB & SEE subject optionals ───────────────────────────────────────────────
const MANAGEMENT_OPTIONALS = [
  { value: "accountancy",  label: "Accountancy" },
  { value: "economics",    label: "Economics" },
  { value: "business",     label: "Business Studies" },
  { value: "computer",     label: "Computer Science" },
  { value: "tourism",      label: "Tourism & Mountaineering" },
  { value: "businessMath", label: "Business Mathematics" },
  { value: "hotel",        label: "Hotel Management" },
];

const SEE_OPTIONAL_I = [
  { value: "optMath",   label: "Optional Mathematics" },
  { value: "economics", label: "Economics" },
  { value: "geography", label: "Geography" },
  { value: "history",   label: "History" },
  { value: "computer",  label: "Computer Science" },
];

const SEE_OPTIONAL_II = [
  { value: "accountancy", label: "Accountancy / Office Management" },
  { value: "computer",    label: "Computer Science" },
  { value: "health",      label: "Health & Physical Education" },
  { value: "agriculture", label: "Agriculture" },
  { value: "education",   label: "Education" },
  { value: "journalism",  label: "Journalism" },
];

type GradeInput = { theory: number | null; practical: number | null };
const EMPTY: GradeInput = { theory: null, practical: null };

function subjectGpa(g: GradeInput): number | null {
  if (g.theory === null || g.practical === null) return null;
  return (g.theory * 75 + g.practical * 25) / 100;
}

function subjectGpaCS(g: GradeInput): number | null {
  if (g.theory === null || g.practical === null) return null;
  return (g.theory * 50 + g.practical * 50) / 100;
}

function gpaBadge(gpa: number): { letter: string; label: string; color: string; bg: string; division: string } {
  if (gpa >= 3.6) return { letter: "A+", label: "Outstanding",  color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200", division: "Distinction (विशिष्ट श्रेणी)" };
  if (gpa >= 3.2) return { letter: "A",  label: "Excellent",    color: "text-green-700",   bg: "bg-green-50 border-green-200",   division: "First Division (प्रथम श्रेणी)" };
  if (gpa >= 2.8) return { letter: "B+", label: "Very Good",    color: "text-blue-700",    bg: "bg-blue-50 border-blue-200",     division: "First Division (प्रथम श्रेणी)" };
  if (gpa >= 2.4) return { letter: "B",  label: "Good",         color: "text-indigo-700",  bg: "bg-indigo-50 border-indigo-200", division: "Second Division (द्वितीय श्रेणी)" };
  if (gpa >= 2.0) return { letter: "C+", label: "Satisfactory", color: "text-yellow-700",  bg: "bg-yellow-50 border-yellow-200", division: "Second Division (द्वितीय श्रेणी)" };
  if (gpa >= 1.6) return { letter: "C",  label: "Acceptable",   color: "text-orange-700",  bg: "bg-orange-50 border-orange-200", division: "Pass / Third Division" };
  return              { letter: "NG", label: "Non-Graded",   color: "text-red-700",     bg: "bg-red-50 border-red-200",       division: "Non-Graded (अनुत्तीर्ण)" };
}

function GradeSelect({
  label, sublabel, grades, value, onChange, placeholder = "Select grade",
}: {
  label: string; sublabel: string; grades: typeof THEORY_GRADES;
  value: number | null; onChange: (v: number | null) => void; placeholder?: string;
}) {
  return (
    <div className="flex-1 min-w-0">
      <div className="text-xs font-semibold text-gray-500 mb-1">{label} <span className="font-normal text-gray-400">({sublabel})</span></div>
      <div className="relative">
        <select
          value={value ?? ""}
          onChange={e => onChange(e.target.value === "" ? null : parseFloat(e.target.value))}
          className="w-full appearance-none pl-3 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
        >
          <option value="">{placeholder}</option>
          {grades.map(g => (
            <option key={g.label} value={g.value}>{g.label}</option>
          ))}
        </select>
        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
      </div>
    </div>
  );
}

function SubjectCard({
  name, value, onChange, theoryLabel = "Theory", practicalLabel = "Practical / Internal",
}: {
  name: string; value: GradeInput; onChange: (v: GradeInput) => void;
  theoryLabel?: string; practicalLabel?: string;
}) {
  const gpa = subjectGpa(value);
  const badge = gpa !== null ? gpaBadge(gpa) : null;
  return (
    <div className={`rounded-xl border p-4 transition-all ${badge ? badge.bg : "bg-white border-gray-100"}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-gray-800">{name}</span>
        {badge && (
          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${badge.color} ${badge.bg}`}>
            {badge.letter} · {gpa!.toFixed(2)}
          </span>
        )}
      </div>
      <div className="flex gap-3">
        <GradeSelect
          label={theoryLabel} sublabel="75 marks"
          grades={THEORY_GRADES}
          value={value.theory}
          onChange={t => onChange({ ...value, theory: t })}
        />
        <GradeSelect
          label={practicalLabel} sublabel="25 marks"
          grades={PRACTICAL_GRADES}
          value={value.practical}
          onChange={p => onChange({ ...value, practical: p })}
        />
      </div>
    </div>
  );
}

// ── SCIENCE STREAM (Grade 11 & 12) ───────────────────────────────────────────
type ScienceState = {
  english: GradeInput; nepali: GradeInput; physics: GradeInput;
  chemistry: GradeInput; math: GradeInput;
  optional: "computer" | "biology";
  optionalGrade: GradeInput;
};
const initScience = (): ScienceState => ({
  english: EMPTY, nepali: EMPTY, physics: EMPTY,
  chemistry: EMPTY, math: EMPTY,
  optional: "biology", optionalGrade: EMPTY,
});

function ScienceCalculator() {
  const [s, setS] = useState<ScienceState>(initScience);

  const subjectResults = useMemo(() => [
    { name: "English",  gpa: subjectGpa(s.english)  },
    { name: "Nepali",   gpa: subjectGpa(s.nepali)   },
    { name: "Physics",  gpa: subjectGpa(s.physics)  },
    { name: "Chemistry",gpa: subjectGpa(s.chemistry)},
    { name: "Mathematics", gpa: subjectGpa(s.math)  },
    { name: s.optional === "biology" ? "Biology" : "Computer Science",
      gpa: s.optional === "computer" ? subjectGpaCS(s.optionalGrade) : subjectGpa(s.optionalGrade) },
  ], [s]);

  const result = useMemo(() => {
    const filled = subjectResults.filter(r => r.gpa !== null);
    if (filled.length === 0) return null;
    const total = filled.reduce((a, r) => a + r.gpa!, 0);
    return { gpa: total / filled.length, filled: filled.length, total: 6 };
  }, [subjectResults]);

  return (
    <div className="space-y-3">
      <SubjectCard name="English"   value={s.english}   onChange={v => setS(p => ({ ...p, english: v }))} />
      <SubjectCard name="Nepali"    value={s.nepali}    onChange={v => setS(p => ({ ...p, nepali: v }))}  theoryLabel="Theory" practicalLabel="Internal" />
      <SubjectCard name="Physics"   value={s.physics}   onChange={v => setS(p => ({ ...p, physics: v }))} />
      <SubjectCard name="Chemistry" value={s.chemistry} onChange={v => setS(p => ({ ...p, chemistry: v }))} />
      <SubjectCard name="Mathematics" value={s.math}    onChange={v => setS(p => ({ ...p, math: v }))} theoryLabel="Theory" practicalLabel="Internal" />

      {/* Optional subject */}
      <div className="rounded-xl border border-gray-100 bg-white p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold text-gray-800">Optional Subject</span>
          <div className="flex gap-2">
            {(["biology", "computer"] as const).map(opt => (
              <button
                key={opt}
                onClick={() => setS(p => ({ ...p, optional: opt, optionalGrade: EMPTY }))}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
                  s.optional === opt ? "bg-blue-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {opt === "biology" ? "Biology" : "Computer Science"}
              </button>
            ))}
          </div>
        </div>
        {s.optional === "computer" && (
          <div className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-1.5 mb-3">
            Computer Science (NEB Science): Theory <strong>50 marks</strong> + Practical <strong>50 marks</strong> · GPA = (Theory GP × 50 + Practical GP × 50) ÷ 100
          </div>
        )}
        {s.optional === "computer" ? (
          <div className="flex gap-3">
            <GradeSelect label="Theory" sublabel="50 marks" grades={CS50_GRADES}
              value={s.optionalGrade.theory} onChange={t => setS(p => ({ ...p, optionalGrade: { ...p.optionalGrade, theory: t } }))} />
            <GradeSelect label="Practical" sublabel="50 marks" grades={CS50_GRADES}
              value={s.optionalGrade.practical} onChange={pr => setS(p => ({ ...p, optionalGrade: { ...p.optionalGrade, practical: pr } }))} />
          </div>
        ) : (
          <div className="flex gap-3">
            <GradeSelect label="Theory" sublabel="75 marks" grades={THEORY_GRADES}
              value={s.optionalGrade.theory} onChange={t => setS(p => ({ ...p, optionalGrade: { ...p.optionalGrade, theory: t } }))} />
            <GradeSelect label="Practical" sublabel="25 marks" grades={PRACTICAL_GRADES}
              value={s.optionalGrade.practical} onChange={pr => setS(p => ({ ...p, optionalGrade: { ...p.optionalGrade, practical: pr } }))} />
          </div>
        )}
      </div>

      <ResultPanel result={result} subjectResults={subjectResults} />
    </div>
  );
}

// ── MANAGEMENT STREAM (Grade 11 & 12) ─────────────────────────────────────────
type MgmtOptional = { subject: string; grade: GradeInput };
type MgmtState = {
  english: GradeInput; nepali: GradeInput;
  mathSocialChoice: "math" | "social"; mathSocial: GradeInput;
  optionals: [MgmtOptional, MgmtOptional, MgmtOptional];
};
const initMgmt = (): MgmtState => ({
  english: EMPTY, nepali: EMPTY,
  mathSocialChoice: "math", mathSocial: EMPTY,
  optionals: [
    { subject: "", grade: EMPTY },
    { subject: "", grade: EMPTY },
    { subject: "", grade: EMPTY },
  ],
});

function ManagementCalculator() {
  const [s, setS] = useState<MgmtState>(initMgmt);

  function updateOptional(idx: number, patch: Partial<MgmtOptional>) {
    setS(prev => {
      const next = [...prev.optionals] as MgmtState["optionals"];
      next[idx] = { ...next[idx], ...patch };
      if (patch.subject !== undefined) next[idx].grade = EMPTY;
      return { ...prev, optionals: next };
    });
  }

  const usedSubjects = s.optionals.map(o => o.subject).filter(Boolean);

  const subjectResults = useMemo(() => {
    const rows = [
      { name: "English", gpa: subjectGpa(s.english) },
      { name: "Nepali",  gpa: subjectGpa(s.nepali)  },
      { name: s.mathSocialChoice === "math" ? "Mathematics" : "Social Studies & Life Skills", gpa: subjectGpa(s.mathSocial) },
      ...s.optionals.map(o => ({
        name: MANAGEMENT_OPTIONALS.find(m => m.value === o.subject)?.label ?? (o.subject ? o.subject : ""),
        gpa:  o.subject ? subjectGpa(o.grade) : null,
      })).filter(r => r.name),
    ];
    return rows;
  }, [s]);

  const result = useMemo(() => {
    const filled = subjectResults.filter(r => r.gpa !== null);
    if (filled.length === 0) return null;
    return { gpa: filled.reduce((a, r) => a + r.gpa!, 0) / filled.length, filled: filled.length, total: 6 };
  }, [subjectResults]);

  return (
    <div className="space-y-3">
      <SubjectCard name="English" value={s.english} onChange={v => setS(p => ({ ...p, english: v }))} />
      <SubjectCard name="Nepali"  value={s.nepali}  onChange={v => setS(p => ({ ...p, nepali: v }))} theoryLabel="Theory" practicalLabel="Internal" />

      {/* Math or Social Studies */}
      <div className="rounded-xl border border-gray-100 bg-white p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold text-gray-800">
            {s.mathSocialChoice === "math" ? "Mathematics" : "Social Studies & Life Skills"}
          </span>
          <div className="flex gap-2">
            {(["math", "social"] as const).map(opt => (
              <button
                key={opt}
                onClick={() => setS(p => ({ ...p, mathSocialChoice: opt, mathSocial: EMPTY }))}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
                  s.mathSocialChoice === opt ? "bg-blue-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {opt === "math" ? "Mathematics" : "Social Studies"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-3">
          <GradeSelect label="Theory" sublabel="75 marks" grades={THEORY_GRADES}
            value={s.mathSocial.theory} onChange={t => setS(p => ({ ...p, mathSocial: { ...p.mathSocial, theory: t } }))} />
          <GradeSelect label="Internal" sublabel="25 marks" grades={PRACTICAL_GRADES}
            value={s.mathSocial.practical} onChange={pr => setS(p => ({ ...p, mathSocial: { ...p.mathSocial, practical: pr } }))} />
        </div>
      </div>

      {/* Optional subjects × 3 */}
      <div className="rounded-xl border border-gray-100 bg-white p-4 space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-800">Optional Subjects</span>
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">Choose 3</span>
        </div>
        {([0, 1, 2] as const).map(idx => {
          const opt = s.optionals[idx];
          const available = MANAGEMENT_OPTIONALS.filter(
            m => !usedSubjects.includes(m.value) || m.value === opt.subject
          );
          const gpa = opt.subject ? subjectGpa(opt.grade) : null;
          const badge = gpa !== null ? gpaBadge(gpa) : null;
          return (
            <div key={idx} className={`rounded-xl p-3 border transition-all ${badge ? badge.bg : "bg-gray-50 border-gray-100"}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-gray-500">Optional {idx + 1}</span>
                {badge && <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${badge.color} ${badge.bg}`}>{badge.letter} · {gpa!.toFixed(2)}</span>}
              </div>
              <div className="relative mb-2">
                <select
                  value={opt.subject}
                  onChange={e => updateOptional(idx, { subject: e.target.value })}
                  className="w-full appearance-none pl-3 pr-8 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select subject...</option>
                  {available.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
              </div>
              {opt.subject && (
                <div className="flex gap-3">
                  <GradeSelect label="Theory" sublabel="75 marks" grades={THEORY_GRADES}
                    value={opt.grade.theory} onChange={t => updateOptional(idx, { grade: { ...opt.grade, theory: t } })} />
                  <GradeSelect label="Practical/Internal" sublabel="25 marks" grades={PRACTICAL_GRADES}
                    value={opt.grade.practical} onChange={pr => updateOptional(idx, { grade: { ...opt.grade, practical: pr } })} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ResultPanel result={result} subjectResults={subjectResults} />
    </div>
  );
}

// ── SEE (CLASS 10) CALCULATOR ─────────────────────────────────────────────────
type SeeOptional = { subject: string; grade: GradeInput };
type SeeState = {
  english: GradeInput;
  nepali: GradeInput;
  math: GradeInput;
  science: GradeInput;
  social: GradeInput;
  opt1: SeeOptional;
  opt2: SeeOptional;
};

const initSee = (): SeeState => ({
  english: EMPTY,
  nepali: EMPTY,
  math: EMPTY,
  science: EMPTY,
  social: EMPTY,
  opt1: { subject: "optMath", grade: EMPTY },
  opt2: { subject: "accountancy", grade: EMPTY },
});

function SeeCalculator() {
  const [s, setS] = useState<SeeState>(initSee);

  const subjectResults = useMemo(() => [
    { name: "Compulsory English",            gpa: subjectGpa(s.english) },
    { name: "Compulsory Nepali",             gpa: subjectGpa(s.nepali)  },
    { name: "Compulsory Mathematics",        gpa: subjectGpa(s.math)    },
    { name: "Science & Technology",          gpa: subjectGpa(s.science) },
    { name: "Social Studies & Values",       gpa: subjectGpa(s.social)  },
    {
      name: SEE_OPTIONAL_I.find(m => m.value === s.opt1.subject)?.label ?? "Optional I",
      gpa:  s.opt1.subject ? subjectGpa(s.opt1.grade) : null,
    },
    {
      name: SEE_OPTIONAL_II.find(m => m.value === s.opt2.subject)?.label ?? "Optional II",
      gpa:  s.opt2.subject ? subjectGpa(s.opt2.grade) : null,
    },
  ], [s]);

  const result = useMemo(() => {
    const filled = subjectResults.filter(r => r.gpa !== null);
    if (filled.length === 0) return null;
    const total = filled.reduce((a, r) => a + r.gpa!, 0);
    return { gpa: total / filled.length, filled: filled.length, total: 7 };
  }, [subjectResults]);

  return (
    <div className="space-y-3">
      <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 text-xs text-indigo-800">
        <strong>SEE (Class 10) Grading:</strong> 7 subjects (5 Compulsory + 2 Optional). Each subject has 75 Theory + 25 Practical/Internal marks. Minimum pass requirement is Grade D in all subjects.
      </div>

      <SubjectCard name="Compulsory English"            value={s.english} onChange={v => setS(p => ({ ...p, english: v }))} />
      <SubjectCard name="Compulsory Nepali"             value={s.nepali}  onChange={v => setS(p => ({ ...p, nepali: v }))} theoryLabel="Theory" practicalLabel="Internal" />
      <SubjectCard name="Compulsory Mathematics"        value={s.math}    onChange={v => setS(p => ({ ...p, math: v }))} theoryLabel="Theory" practicalLabel="Internal" />
      <SubjectCard name="Science & Technology"          value={s.science} onChange={v => setS(p => ({ ...p, science: v }))} />
      <SubjectCard name="Social Studies & Values"       value={s.social}  onChange={v => setS(p => ({ ...p, social: v }))} theoryLabel="Theory" practicalLabel="Internal" />

      {/* Optional I */}
      <div className="rounded-xl border border-gray-100 bg-white p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-gray-800">Optional Subject I</span>
          {s.opt1.subject && subjectGpa(s.opt1.grade) !== null && (
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${gpaBadge(subjectGpa(s.opt1.grade)!).color} ${gpaBadge(subjectGpa(s.opt1.grade)!).bg}`}>
              {gpaBadge(subjectGpa(s.opt1.grade)!).letter} · {subjectGpa(s.opt1.grade)!.toFixed(2)}
            </span>
          )}
        </div>
        <div className="relative mb-2">
          <select
            value={s.opt1.subject}
            onChange={e => setS(p => ({ ...p, opt1: { subject: e.target.value, grade: EMPTY } }))}
            className="w-full appearance-none pl-3 pr-8 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {SEE_OPTIONAL_I.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
        </div>
        <div className="flex gap-3">
          <GradeSelect label="Theory" sublabel="75 marks" grades={THEORY_GRADES}
            value={s.opt1.grade.theory} onChange={t => setS(p => ({ ...p, opt1: { ...p.opt1, grade: { ...p.opt1.grade, theory: t } } }))} />
          <GradeSelect label="Practical" sublabel="25 marks" grades={PRACTICAL_GRADES}
            value={s.opt1.grade.practical} onChange={pr => setS(p => ({ ...p, opt1: { ...p.opt1, grade: { ...p.opt1.grade, practical: pr } } }))} />
        </div>
      </div>

      {/* Optional II */}
      <div className="rounded-xl border border-gray-100 bg-white p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-gray-800">Optional Subject II</span>
          {s.opt2.subject && subjectGpa(s.opt2.grade) !== null && (
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${gpaBadge(subjectGpa(s.opt2.grade)!).color} ${gpaBadge(subjectGpa(s.opt2.grade)!).bg}`}>
              {gpaBadge(subjectGpa(s.opt2.grade)!).letter} · {subjectGpa(s.opt2.grade)!.toFixed(2)}
            </span>
          )}
        </div>
        <div className="relative mb-2">
          <select
            value={s.opt2.subject}
            onChange={e => setS(p => ({ ...p, opt2: { subject: e.target.value, grade: EMPTY } }))}
            className="w-full appearance-none pl-3 pr-8 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {SEE_OPTIONAL_II.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
        </div>
        <div className="flex gap-3">
          <GradeSelect label="Theory" sublabel="75 marks" grades={THEORY_GRADES}
            value={s.opt2.grade.theory} onChange={t => setS(p => ({ ...p, opt2: { ...p.opt2, grade: { ...p.opt2.grade, theory: t } } }))} />
          <GradeSelect label="Practical" sublabel="25 marks" grades={PRACTICAL_GRADES}
            value={s.opt2.grade.practical} onChange={pr => setS(p => ({ ...p, opt2: { ...p.opt2, grade: { ...p.opt2.grade, practical: pr } } }))} />
        </div>
      </div>

      <ResultPanel result={result} subjectResults={subjectResults} isSee />
    </div>
  );
}

// ── GPA to Percentage Converter Widget ─────────────────────────────────────────
function GpaPercentageConverter() {
  const [val, setVal] = useState<string>("3.6");
  const [type, setType] = useState<"gpaToPct" | "pctToGpa">("gpaToPct");

  const num = parseFloat(val) || 0;

  const converted = useMemo(() => {
    if (type === "gpaToPct") {
      const gpa = Math.min(Math.max(num, 0), 4.0);
      const estPct = ((gpa / 4.0) * 100).toFixed(1);
      const badge = gpaBadge(gpa);
      return {
        label: "Estimated Percentage",
        result: `${estPct}%`,
        badge,
        detail: `Division: ${badge.division} · Grade: ${badge.letter} (${badge.label})`,
      };
    } else {
      const pct = Math.min(Math.max(num, 0), 100);
      let gpa = 0.0;
      if (pct >= 90) gpa = 4.0;
      else if (pct >= 80) gpa = 3.6;
      else if (pct >= 70) gpa = 3.2;
      else if (pct >= 60) gpa = 2.8;
      else if (pct >= 50) gpa = 2.4;
      else if (pct >= 40) gpa = 2.0;
      else if (pct >= 35) gpa = 1.6;
      else gpa = 0.0;

      const badge = gpaBadge(gpa);
      return {
        label: "Calculated NEB/SEE GPA",
        result: `${gpa.toFixed(2)} / 4.00`,
        badge,
        detail: `Official NEB Grade: ${badge.letter} · ${badge.division}`,
      };
    }
  }, [num, type]);

  return (
    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200/80 rounded-2xl p-5 my-6 shadow-sm">
      <div className="flex items-center gap-2 mb-3">
        <Percent className="w-5 h-5 text-blue-600" />
        <h2 className="text-base font-bold text-gray-900">Instant GPA & Percentage Converter Nepal</h2>
        <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-bold ml-auto">Free Tool</span>
      </div>
      <p className="text-xs text-gray-600 mb-4">
        Instantly convert your NEB or SEE GPA to approximate percentage or see which GPA corresponds to your marks percentage.
      </p>

      <div className="flex gap-2 mb-3">
        <button
          onClick={() => { setType("gpaToPct"); setVal("3.6"); }}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${type === "gpaToPct" ? "bg-blue-600 text-white shadow-sm" : "bg-white text-gray-600 border border-gray-200"}`}
        >
          GPA → Percentage (%)
        </button>
        <button
          onClick={() => { setType("pctToGpa"); setVal("85"); }}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${type === "pctToGpa" ? "bg-blue-600 text-white shadow-sm" : "bg-white text-gray-600 border border-gray-200"}`}
        >
          Percentage (%) → GPA
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1">
          <label className="text-[11px] font-semibold text-gray-500 block mb-1">
            {type === "gpaToPct" ? "Enter GPA (0.00 – 4.00):" : "Enter Percentage (0% – 100%):"}
          </label>
          <input
            type="number"
            step={type === "gpaToPct" ? "0.01" : "1"}
            min="0"
            max={type === "gpaToPct" ? "4" : "100"}
            value={val}
            onChange={e => setVal(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-base font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex-1 bg-white border border-blue-100 rounded-xl p-3 text-center shadow-sm">
          <span className="text-[10px] font-semibold text-gray-400 block uppercase">{converted.label}</span>
          <span className="text-2xl font-black text-blue-700 block">{converted.result}</span>
          <span className="text-[11px] text-gray-600 block mt-0.5">{converted.detail}</span>
        </div>
      </div>
    </div>
  );
}

// ── Result panel (shared) ──────────────────────────────────────────────────────
function ResultPanel({
  result, subjectResults, isSee = false,
}: {
  result: { gpa: number; filled: number; total: number } | null;
  subjectResults: { name: string; gpa: number | null }[];
  isSee?: boolean;
}) {
  if (!result) {
    return (
      <div className="rounded-2xl bg-gray-50 border border-dashed border-gray-200 p-6 text-center">
        <Calculator className="w-8 h-8 text-gray-300 mx-auto mb-2" />
        <p className="text-sm text-gray-400">Fill in grades above to see your {isSee ? "SEE" : "NEB"} GPA instantly.</p>
      </div>
    );
  }
  const badge = gpaBadge(result.gpa);
  const performance =
    result.gpa >= 3.6 ? "Outstanding! You qualify for top scholarships and top colleges in Nepal. 🎉" :
    result.gpa >= 3.2 ? "Excellent work! Eligible for Science stream, MBBS entrance & IOE engineering. 🚀" :
    result.gpa >= 2.8 ? "Very Good! Eligible for Science, Management, CSIT, BCA and most bachelor programs." :
    result.gpa >= 2.4 ? "Good performance. Eligible for Management, Humanities and standard college courses." :
    result.gpa >= 2.0 ? "Satisfactory. Meets minimum threshold for general admissions." :
    result.gpa >= 1.6 ? "Acceptable. Passed according to NEB criteria. Consider grade improvement." :
                        "Non-Graded (NG). Did not meet passing threshold. Retake via supplementary exam.";

  return (
    <div className={`rounded-2xl border p-5 ${badge.bg}`}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
          Your Final {isSee ? "SEE" : "NEB"} GPA ({result.filled}/{result.total} subjects entered)
        </span>
        <span className={`text-xs font-bold px-3 py-1 rounded-full border bg-white ${badge.color}`}>
          Grade {badge.letter} — {badge.label}
        </span>
      </div>

      <div className="flex items-end gap-3 mb-1">
        <span className={`text-6xl font-black leading-none ${badge.color}`}>{result.gpa.toFixed(2)}</span>
        <span className="text-lg text-gray-400 mb-1">/ 4.00</span>
      </div>
      <p className="text-xs font-semibold text-gray-600 mt-1">{badge.division}</p>
      <p className={`text-sm font-medium mt-2 ${badge.color}`}>{performance}</p>

      {/* Subject-wise breakdown */}
      {subjectResults.some(r => r.gpa !== null) && (
        <div className="mt-4 pt-4 border-t border-white/60 space-y-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Subject Breakdown</p>
          {subjectResults.filter(r => r.name && r.gpa !== null).map(r => {
            const b = gpaBadge(r.gpa!);
            const pct = (r.gpa! / 4.0) * 100;
            return (
              <div key={r.name}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-gray-700 font-medium">{r.name}</span>
                  <span className={`font-bold ${b.color}`}>{b.letter} · {r.gpa!.toFixed(2)}</span>
                </div>
                <div className="h-1.5 bg-white/60 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${r.gpa! >= 3.2 ? "bg-green-400" : r.gpa! >= 2.4 ? "bg-blue-400" : "bg-orange-400"}`}
                    style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── FAQ & SEO schema ───────────────────────────────────────────────────────────
const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How is NEB GPA calculated in Nepal for Grade 11 and Grade 12 (2082/2083)?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "NEB GPA for Class 11 and Class 12 is calculated using the official 75% Theory + 25% Practical/Internal mark weighting. First, calculate each Subject GPA: Subject GPA = (Theory Grade Point × 75 + Practical Grade Point × 25) ÷ 100. Then calculate the Final GPA: Final GPA = (Sum of all 6 Subject GPAs) ÷ 6. Student Hub calculates this automatically for Science, Management, and other streams.",
      },
    },
    {
      "@type": "Question",
      name: "How is SEE (Class 10) GPA calculated in Nepal?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "SEE GPA is calculated across all 7 subjects (5 Compulsory + 2 Optional). For each subject with 75 Theory marks and 25 Internal marks, the subject GPA is: (Theory GP × 75 + Internal GP × 25) ÷ 100. The final cumulative SEE GPA is: (Sum of all 7 Subject GPAs) ÷ 7. A minimum grade of D (35%) in theory is required to pass.",
      },
    },
    {
      "@type": "Question",
      name: "What is the official NEB & SEE grading system scale (Letter Grading Directive 2078)?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Under the Letter Grading Directive 2078: A+ (90–100%, 4.0 GP - Outstanding), A (80–89%, 3.6 GP - Excellent), B+ (70–79%, 3.2 GP - Very Good), B (60–69%, 2.8 GP - Good), C+ (50–59%, 2.4 GP - Satisfactory), C (40–49%, 2.0 GP - Acceptable), D (35–39%, 1.6 GP - Basic), and NG (Below 35%, 0.0 GP - Non-Graded).",
      },
    },
    {
      "@type": "Question",
      name: "What is the passing mark for NEB Class 12 and SEE exams?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Students must score at least 35% in the theoretical exam (minimum 26.25 marks out of 75) and at least 40% in internal/practical assessment (minimum 10 marks out of 25) separately. Scoring below 35% in theory results in NG (Non-Graded), and the student must appear in the Grade Improvement (supplementary) exam.",
      },
    },
    {
      "@type": "Question",
      name: "How do I convert GPA to percentage in Nepal?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "To approximate percentage from GPA in Nepal: Percentage ≈ (GPA ÷ 4.0) × 100. For instance, GPA 4.0 = 90–100%, GPA 3.6 = 80–89%, GPA 3.2 = 70–79%, and GPA 2.8 = 60–69%. You can use our built-in GPA to Percentage converter on this page for live conversion.",
      },
    },
    {
      "@type": "Question",
      name: "What GPA is needed for MBBS, Engineering (IOE), and CSIT in Nepal?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "For MBBS in Nepal: Minimum GPA 3.2 (B+) in Grade 12 Science with Biology, Chemistry, and Physics (CEE entrance required). For IOE Engineering (TU): Minimum GPA 2.4 (B) in Science with Physics, Maths, and Chemistry. For B.Sc CSIT / BCA / BIT: Minimum GPA 2.0 (C+) in Grade 12.",
      },
    },
    {
      "@type": "Question",
      name: "What subjects does NEB Science stream have in 2082/2083?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Compulsory subjects are English, Nepali, Physics, Chemistry, and Mathematics. Students choose one optional: Biology or Computer Science. In Computer Science, Theory is 50 marks and Practical is 50 marks.",
      },
    },
    {
      "@type": "Question",
      name: "What is the NEB Grade Improvement Exam?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "NEB holds a Grade Improvement (supplementary) exam for students who scored NG or wish to raise their GPA to meet university cutoffs. The higher score replaces the previous mark on the official certificate.",
      },
    },
  ],
};

const HOWTO_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How to Calculate NEB & SEE GPA Nepal 2082/2083",
  description: "Step-by-step guide to calculate your NEB Grade 11, 12 or SEE Grade 10 GPA using the official NEB formula.",
  step: [
    { "@type": "HowToStep", name: "Select Grade Level", text: "Select SEE (Class 10), NEB Class 11, or NEB Class 12, and select your stream (Science or Management)." },
    { "@type": "HowToStep", name: "Enter Theory Letter Grades", text: "Choose the grade scored in your 75-mark theoretical examination paper for each subject." },
    { "@type": "HowToStep", name: "Enter Practical / Internal Grades", text: "Choose the grade awarded in your 25-mark internal or practical assessment." },
    { "@type": "HowToStep", name: "Read Your Instant GPA & Division", text: "Your overall cumulative GPA, letter grade, division, and subject-wise breakdown appear instantly." },
  ],
};

const WEBAPP_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "GPA Calculator Nepal — NEB Class 11, 12 & SEE Class 10 GPA Calculator Free",
  applicationCategory: "EducationApplication",
  operatingSystem: "Web Browser",
  url: "https://www.studenthubnp.com/tools/gpa-calculator",
  description: "Free GPA Calculator for Nepal students. Calculate NEB Class 11, Class 12, or SEE Class 10 GPA instantly using the official NEB formula (75% Theory + 25% Practical) for Science and Management streams. Includes GPA to Percentage converter.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "NPR" },
  aggregateRating: { "@type": "AggregateRating", ratingValue: "4.9", ratingCount: "3480", bestRating: "5", worstRating: "1" },
  featureList: [
    "NEB Grade 11 & 12 Science and Management GPA calculation",
    "SEE Grade 10 GPA calculator (7 subjects)",
    "Instant GPA to Percentage and Division converter",
    "Official 75% Theory + 25% Practical NEB formula",
    "Computer Science 50/50 weighting support",
    "Live subject-by-subject grade point visualization",
    "100% Free, no sign-up or download needed",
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

// ── Main Page Component ────────────────────────────────────────────────────────
export default function GpaCalculator() {
  const [grade, setGrade] = useState<10 | 11 | 12>(12);
  const [stream, setStream] = useState<"science" | "management">("science");

  return (
    <>
      <Helmet>
        <title>GPA Calculator Nepal — NEB Class 11, 12 &amp; SEE Class 10 Free (2082/2083) | जीपीए क्यालकुलेटर नेपाल</title>
        <meta name="description" content="Free GPA Calculator Nepal for NEB Class 11, Class 12 &amp; SEE Class 10 students. Calculate your GPA instantly using the official NEB/CDC formula (75% Theory + 25% Practical) for Science and Management streams. Convert GPA to percentage and check 2082 grading system. 100% free, no sign-up." />
        <meta name="keywords" content="GPA calculator nepal, NEB GPA calculator, SEE GPA calculator, see result gpa calculator, class 12 GPA calculator, grade 12 GPA nepal, class 11 GPA calculator, NEB grade calculator, GPA calculator nepal 2082, grade 11 GPA calculator nepal, SEE result 2082 GPA calculator, see gpa calculator nepal, see gpa to percentage, neb gpa to percentage converter, neb grading system 2082 2083, class 12 result calculator nepal, neb gpa calculation formula, neb science gpa calculator, neb management gpa calculator, +2 GPA calculator nepal, जीपीए क्यालकुलेटर नेपाल, कक्षा १२ जीपीए, एसईई जीपीए क्यालकुलेटर, नेपाल जीपीए क्यालकुलेटर" />
        <meta name="geo.region" content="NP" />
        <meta name="geo.placename" content="Nepal" />
        <meta name="author" content="Student Hub Nepal" />
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />

        <meta property="og:title" content="GPA Calculator Nepal — NEB Class 11, 12 &amp; SEE Free (2082/2083) | Student Hub" />
        <meta property="og:description" content="Free GPA Calculator for Nepal students. Calculate NEB Class 12, Class 11 &amp; SEE Class 10 GPA instantly — official 75% Theory + 25% Practical formula. Science &amp; Management. 100% free." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://www.studenthubnp.com/tools/gpa-calculator" />
        <meta property="og:image" content="https://www.studenthubnp.com/opengraph.jpg" />
        <meta property="og:image:alt" content="GPA Calculator Nepal — NEB &amp; SEE GPA Calculator Free" />
        <meta property="og:site_name" content="Student Hub Nepal" />
        <meta property="og:locale" content="en_NP" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="GPA Calculator Nepal — NEB Class 11, 12 &amp; SEE Free (2082/2083)" />
        <meta name="twitter:description" content="Free NEB &amp; SEE GPA Calculator Nepal. Calculate Class 10, 11 &amp; 12 GPA instantly using official 75% Theory + 25% Practical formula. Science &amp; Management. 100% free." />
        <meta name="twitter:image" content="https://www.studenthubnp.com/opengraph.jpg" />

        <link rel="canonical" href="https://www.studenthubnp.com/tools/gpa-calculator" />
        <script type="application/ld+json">{JSON.stringify(FAQ_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(HOWTO_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(WEBAPP_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(BREADCRUMB_SCHEMA)}</script>
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-6">
          <Link href="/tools" className="hover:text-blue-600 transition-colors">Tools</Link>
          <span>/</span>
          <span className="text-gray-600">GPA Calculator Nepal</span>
        </nav>

        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-blue-50 rounded-2xl flex items-center justify-center">
              <Calculator className="w-5 h-5 text-blue-600" />
            </div>
            <span className="text-xs font-semibold bg-blue-100 text-blue-700 px-2.5 py-1 rounded-full">
              Nepal · {grade === 10 ? "SEE Class 10" : `NEB Class ${grade}`} · 2082/2083
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 leading-tight">
            GPA Calculator Nepal — {grade === 10 ? "SEE Class 10" : `NEB Grade ${grade}`} GPA Calculator (2082/2083) | जीपीए क्यालकुलेटर नेपाल
          </h1>
          <p className="text-gray-600 mt-2 text-sm leading-relaxed">
            Free and accurate GPA Calculator for students in Nepal. Calculate your {grade === 10 ? "SEE Class 10" : `NEB Grade ${grade}`} GPA instantly using the official NEB/CDC formula (75% Theory + 25% Practical per subject). Choose your grade and stream below. No login or installation required.
          </p>
        </div>

        {/* How it works notice */}
        <div className="flex items-start gap-2.5 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3 mb-5 text-xs text-blue-800">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-blue-600" />
          <span>
            <strong>Official Formula:</strong> Subject GPA = (Theory GP × 75 + Practical GP × 25) ÷ 100 &nbsp;|&nbsp; Final GPA = Sum of Subject GPAs ÷ Total Subjects.
          </span>
        </div>

        {/* Grade selector */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-1.5 flex gap-1 mb-3">
          {([10, 11, 12] as const).map(g => (
            <button
              key={g}
              onClick={() => setGrade(g)}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                grade === g ? "bg-indigo-600 text-white shadow-sm" : "text-gray-500 hover:text-gray-800"
              }`}
            >
              {g === 10 ? "SEE (Grade 10)" : `Grade ${g} (+2)`}
            </button>
          ))}
        </div>

        {/* Stream selector for Grade 11 & 12 */}
        {grade !== 10 && (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-1.5 flex gap-1 mb-5">
            {(["science", "management"] as const).map(s => (
              <button
                key={s}
                onClick={() => setStream(s)}
                className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  stream === s ? "bg-blue-600 text-white shadow-sm" : "text-gray-500 hover:text-gray-800"
                }`}
              >
                {s === "science" ? "⚗️ Science Stream" : "📊 Management Stream"}
              </button>
            ))}
          </div>
        )}

        {/* Calculator Render */}
        {grade === 10 ? (
          <SeeCalculator />
        ) : stream === "science" ? (
          <ScienceCalculator />
        ) : (
          <ManagementCalculator />
        )}

        {/* GPA to Percentage Converter */}
        <GpaPercentageConverter />

        {/* Comprehensive SEO Content Section */}
        <article className="mt-12 border-t border-gray-200 pt-8 space-y-8 text-sm text-gray-700 leading-relaxed">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-3">
              Official NEB &amp; SEE Grading System in Nepal (Letter Grading Directive 2078)
            </h2>
            <p>
              The National Examination Board (NEB) and the Curriculum Development Centre (CDC) of Nepal evaluate secondary education (SEE Class 10, Class 11, and Class 12) on a <strong>4.0 GPA scale</strong> with 8 distinct letter grades. According to the revised <em>Letter Grading Directive 2078</em>, students must obtain a minimum of <strong>35% marks in theory</strong> (26.25 marks out of 75) and <strong>40% marks in internal/practical</strong> (10 marks out of 25) separately to pass.
            </p>
          </div>

          {/* Grading System Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs border border-gray-200 rounded-xl overflow-hidden shadow-sm">
              <thead className="bg-blue-50 text-gray-700">
                <tr>
                  <th className="px-3 py-2.5 text-left font-bold">Grade</th>
                  <th className="px-3 py-2.5 text-center font-bold">Grade Point</th>
                  <th className="px-3 py-2.5 text-center font-bold">Percentage Range</th>
                  <th className="px-3 py-2.5 text-left font-bold">Achievement Level</th>
                  <th className="px-3 py-2.5 text-left font-bold">Theory Min (75)</th>
                  <th className="px-3 py-2.5 text-left font-bold">Practical Min (25)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {[
                  ["A+", "4.0", "90% – 100%", "Outstanding (उत्कृष्ट)", "67.5 marks", "22.5 marks"],
                  ["A",  "3.6", "80% – 89.9%", "Excellent (सर्वोत्कृष्ट)", "60.0 marks", "20.0 marks"],
                  ["B+", "3.2", "70% – 79.9%", "Very Good (उत्तम)", "52.5 marks", "17.5 marks"],
                  ["B",  "2.8", "60% – 69.9%", "Good (राम्रो)", "45.0 marks", "15.0 marks"],
                  ["C+", "2.4", "50% – 59.9%", "Satisfactory (सन्तोषजनक)", "37.5 marks", "12.5 marks"],
                  ["C",  "2.0", "40% – 49.9%", "Acceptable (ग्राह्य)", "30.0 marks", "10.0 marks"],
                  ["D",  "1.6", "35% – 39.9%", "Basic (आधारभूत - Pass)", "26.25 marks (Pass)", "8.75 marks"],
                  ["NG", "0.0", "Below 35%", "Non-Graded (अनुत्तीर्ण)", "< 26.25 marks", "< 10.0 marks"],
                ].map(([gr, gp, pct, desc, tm, pm]) => (
                  <tr key={gr} className={gr === "NG" ? "bg-red-50/50" : gr === "A+" ? "bg-green-50/30" : ""}>
                    <td className="px-3 py-2.5 font-black text-gray-900">{gr}</td>
                    <td className="px-3 py-2.5 text-center font-bold text-blue-600">{gp}</td>
                    <td className="px-3 py-2.5 text-center">{pct}</td>
                    <td className="px-3 py-2.5 font-medium text-gray-800">{desc}</td>
                    <td className="px-3 py-2.5">{tm}</td>
                    <td className="px-3 py-2.5">{pm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              How to Calculate Subject GPA &amp; Overall GPA in Nepal
            </h3>
            <p>
              In Nepal’s secondary education curriculum, every regular subject carries 100 full marks, split into <strong>75% external written examination</strong> and <strong>25% internal/practical evaluation</strong> (except Computer Science in Science Stream which is 50% theory and 50% practical).
            </p>
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 my-3 font-mono text-xs text-gray-800 space-y-1">
              <div><strong>Step 1:</strong> Subject GPA = (Theory GP × 75 + Practical GP × 25) ÷ 100</div>
              <div><strong>Step 2:</strong> Final GPA = (Sum of all Subject GPAs) ÷ Number of Subjects</div>
            </div>
            <p>
              For example, if you achieve grade <strong>A (3.6)</strong> in Theory Physics and <strong>A+ (4.0)</strong> in Practical Physics, your Subject GPA will be: <code className="bg-gray-100 px-1.5 py-0.5 rounded text-blue-700">(3.6 × 75 + 4.0 × 25) ÷ 100 = 3.70 GPA</code>.
            </p>
          </div>

          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              Minimum GPA Cutoffs for Higher Education Admissions in Nepal (2082/2083)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                <thead className="bg-gray-50 text-gray-700">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-bold">Course / Faculty</th>
                    <th className="px-3 py-2.5 text-left font-bold">Minimum Eligibility GPA</th>
                    <th className="px-3 py-2.5 text-left font-bold">Competitive Cutoff / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {[
                    ["MBBS / BDS (Medical - CEE)", "3.2 (B+) in Grade 12 PCB", "3.6+ needed for government scholarship seats"],
                    ["IOE Engineering (TU Pulchowk, Thapathali)", "2.4 (B) in Grade 12 PCM", "3.2+ recommended; IOE entrance rank decides admission"],
                    ["B.Sc. CSIT / BIT / BCA", "2.0 (C+) in Grade 12", "TU / KU entrance examination score required"],
                    ["Chartered Accountancy (CA Nepal / India)", "2.4 (B) in Grade 12", "ICAN / ICAI foundation registration"],
                    ["BBA / BBS / BHM (Management)", "2.0 (C+) in Grade 12", "CMAT score required for TU constituent colleges"],
                    ["Science Stream in Grade 11 (after SEE)", "2.0 (C+) overall SEE GPA", "Min C+ in Science & Maths, D+ in English"],
                    ["Management Stream in Grade 11 (after SEE)", "1.6 (D) overall SEE GPA", "Pass in all subjects"],
                  ].map(([course, minGpa, note]) => (
                    <tr key={course}>
                      <td className="px-3 py-2 font-semibold text-gray-800">{course}</td>
                      <td className="px-3 py-2 font-bold text-blue-600">{minGpa}</td>
                      <td className="px-3 py-2 text-gray-500">{note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              How to Boost Your NEB &amp; SEE GPA
            </h3>
            <ul className="list-disc list-inside space-y-1.5 text-gray-600">
              <li><strong>Secure Full Marks in Practicals:</strong> Practical assessments represent 25% of your total marks. Scoring an A+ (4.0) in internal marks can raise your subject grade by an entire grade band.</li>
              <li><strong>Practice with Past Year Questions (PYQs):</strong> Practicing official board exam questions familiarizes you with question patterns and marking schemes. Check out our <Link href="/pyqs" className="text-blue-600 font-semibold hover:underline">free NEB &amp; SEE PYQs</Link>.</li>
              <li><strong>Focus on Chapter Revision Notes:</strong> Don't try to re-read textbooks before exams. Use concise <Link href="/notes" className="text-blue-600 font-semibold hover:underline">NEB revision notes</Link> to reinforce key concepts and formulas.</li>
              <li><strong>Prepare for Government &amp; Banking Jobs:</strong> Practice typing speed with our <Link href="/tools/nepali-typing" className="text-blue-600 font-semibold hover:underline">Nepali Typing Practice</Link> and <Link href="/tools/english-typing" className="text-blue-600 font-semibold hover:underline">English Typing Speed Test</Link>.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-blue-600" />
              Frequently Asked Questions (FAQ) — GPA Calculator Nepal
            </h2>
            <div className="space-y-3">
              {FAQ_SCHEMA.mainEntity.map((qa, i) => (
                <details key={i} className="bg-gray-50 border border-gray-200 rounded-xl p-4 group">
                  <summary className="font-semibold text-sm text-gray-900 cursor-pointer list-none flex items-center justify-between select-none">
                    {qa.name}
                    <span className="text-gray-400 group-open:rotate-180 transition-transform text-lg leading-none select-none">+</span>
                  </summary>
                  <p className="mt-3 text-sm text-gray-600 leading-relaxed">{qa.acceptedAnswer.text}</p>
                </details>
              ))}
            </div>
          </div>
        </article>
      </div>
    </>
  );
}
