import { useState, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "wouter";
import { CalendarCheck, AlertTriangle, CheckCircle, XCircle, Plus, Trash2, Globe } from "lucide-react";
import { ToolsFooterLinks } from "@/components/ToolsFooterLinks";

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How do I calculate my attendance percentage?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Attendance Percentage = (Classes Attended ÷ Total Classes Held) × 100. For example, if you attended 68 out of 80 classes, your attendance is (68 ÷ 80) × 100 = 85%. Enter your numbers in the attendance calculator above for an instant breakdown.",
      },
    },
    {
      "@type": "Question",
      name: "How many classes can I miss (bunk) and stay above 75%?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Classes you can miss = Floor(Total Classes × (1 − Required% ÷ 100)) − Classes already missed. For example, out of 100 classes with a 75% requirement, you can miss 25 total. If you have already missed 10, you can safely miss 15 more.",
      },
    },
    {
      "@type": "Question",
      name: "How many classes do I need to attend to reach 75% or 80%?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Consecutive classes needed = Ceil((Required% × Total − 100 × Attended) ÷ (100 − Required%)). For example, at 40/60 (66.7%) with a 75% target, you must attend 20 consecutive classes without missing any.",
      },
    },
    {
      "@type": "Question",
      name: "What are the attendance requirements in USA, UK, Canada, Australia, and India?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "India (UGC, CBSE, DU, VTU, Anna University, IITs/NITs) mandates 75% attendance (80% for medical). Australia enforces 80% for Student Visa (Subclass 500) under the ESOS Act. UK universities enforce 85–90% for Student Route visas. Canada colleges typically require 80–85%. USA universities set 75–85% per syllabus and require full-time F-1 SEVIS compliance.",
      },
    },
    {
      "@type": "Question",
      name: "Can I use this bunk calculator for 80%, 85%, or 90% rules?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. Click any preset (75%, 80%, 85%, 90%) or type any custom percentage in the Required % box. The calculator updates immediately.",
      },
    },
  ],
};

const HOWTO_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How to Calculate College Attendance & Bunkable Classes",
  description: "Calculate your exact attendance percentage, safe classes to skip, or classes needed to recover.",
  step: [
    { "@type": "HowToStep", name: "Pick Your Target %", text: "Choose 75% (India UGC), 80% (Australia ESOS / Medical), 85% (UK / Canada), or enter a custom syllabus %." },
    { "@type": "HowToStep", name: "Enter Total Classes Held", text: "Type the total number of lectures or classes conducted so far." },
    { "@type": "HowToStep", name: "Enter Classes Attended", text: "Type the number of classes you have attended." },
    { "@type": "HowToStep", name: "Read Safe Bunks or Recovery Classes", text: "Instantly see your current percentage, how many classes you can miss, or how many consecutive classes to attend." },
  ],
};

const WEBAPP_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Attendance Calculator & Bunk Calculator",
  applicationCategory: "EducationApplication",
  operatingSystem: "Web Browser",
  url: "https://www.studenthubnp.com/tools/attendance-calculator",
  description:
    "Free Attendance Calculator & Bunk Calculator for college and university students in USA, UK, Canada, Australia & India. Check attendance %, safe classes to skip, and recovery classes for 75%, 80%, 85%, or 90%.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "Instant attendance percentage calculation",
    "Safe bunk / skip class counter",
    "Recovery classes needed calculator",
    "Country presets for USA, UK, Canada, Australia & India",
    "Multi-subject semester tracker",
  ],
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.studenthubnp.com" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.studenthubnp.com/tools" },
    { "@type": "ListItem", position: 3, name: "Attendance Calculator", item: "https://www.studenthubnp.com/tools/attendance-calculator" },
  ],
};

function calcAttendance(total: number, attended: number, required: number) {
  if (total <= 0 || required <= 0 || required >= 100) return null;
  const safeAttended = Math.min(Math.max(0, attended), total);
  const current = (safeAttended / total) * 100;
  const canMiss = Math.max(0, Math.floor((100 * safeAttended - required * total) / required));
  const needed =
    current >= required
      ? 0
      : Math.max(0, Math.ceil((required * total - 100 * safeAttended) / (100 - required)));
  return {
    current: Math.round(current * 10) / 10,
    canMiss,
    needed,
    safe: current >= required,
  };
}

interface SubjectItem {
  id: string;
  name: string;
  total: string;
  attended: string;
}

export default function AttendanceCalculator() {
  const [total, setTotal] = useState<string>("60");
  const [attended, setAttended] = useState<string>("48");
  const [required, setRequired] = useState<string>("75");

  const [subjects, setSubjects] = useState<SubjectItem[]>([
    { id: "1", name: "Mathematics", total: "40", attended: "34" },
    { id: "2", name: "Computer Science", total: "36", attended: "26" },
  ]);

  const res = useMemo(() => {
    const t = parseInt(total, 10);
    const a = parseInt(attended, 10);
    const r = parseFloat(required);
    if (isNaN(t) || isNaN(a) || isNaN(r)) return null;
    return calcAttendance(t, a, r);
  }, [total, attended, required]);

  const reqNum = parseFloat(required) || 75;

  return (
    <>
      <Helmet>
        <title>Attendance Calculator — Free Bunk &amp; Class Skip Calculator</title>
        <meta
          name="description"
          content="Free Attendance &amp; Bunk Calculator for USA, UK, Canada, Australia &amp; India. Check your attendance %, how many classes you can miss, or classes needed for 75%–85%."
        />
        <meta
          name="keywords"
          content="attendance calculator, bunk calculator, how many classes can i miss, 75 percent attendance calculator, class attendance calculator, college attendance percentage calculator, skip class calculator, uni attendance calculator australia, student visa attendance calculator uk, f1 visa attendance usa, ugc 75 attendance rule india, du vtu anna university attendance calculator"
        />
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
        <link rel="canonical" href="https://www.studenthubnp.com/tools/attendance-calculator" />

        <meta property="og:title" content="Attendance Calculator — Free Bunk &amp; Class Skip Calculator" />
        <meta
          property="og:description"
          content="Instantly calculate your attendance %, how many classes you can safely skip, and how many classes you need to attend to reach 75%, 80%, or 85%."
        />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://www.studenthubnp.com/tools/attendance-calculator" />
        <meta property="og:image" content="https://www.studenthubnp.com/opengraph.jpg" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Attendance Calculator — Free Bunk &amp; Class Skip Calculator" />
        <meta
          name="twitter:description"
          content="Free Attendance &amp; Bunk Calculator for college &amp; university students in USA, UK, Canada, Australia &amp; India."
        />

        <script type="application/ld+json">{JSON.stringify(FAQ_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(HOWTO_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(WEBAPP_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(BREADCRUMB_SCHEMA)}</script>
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-5">
          <Link href="/" className="hover:text-blue-600">Home</Link>
          <span>/</span>
          <Link href="/tools" className="hover:text-blue-600">Tools</Link>
          <span>/</span>
          <span className="text-gray-700 font-medium">Attendance Calculator</span>
        </nav>

        <div className="mb-6">
          <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1 rounded-full mb-3">
            <Globe className="w-3.5 h-3.5" />
            USA · UK · Canada · Australia · India
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Attendance Calculator &amp; Bunk Calculator
          </h1>
          <p className="text-sm text-gray-600 mt-1.5">
            Find out your exact attendance percentage, how many classes you can safely skip, or how many consecutive classes you need to attend to hit 75%, 80%, or 85%.
          </p>
        </div>

        {/* Country Presets */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 mb-5 shadow-xs space-y-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
              Quick University / Visa Presets
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "India UGC / CBSE (75%)", val: "75" },
                { label: "Australia Subclass 500 / Medical (80%)", val: "80" },
                { label: "UK / Canada Uni (85%)", val: "85" },
                { label: "USA Strict / Honors (90%)", val: "90" },
              ].map(p => (
                <button
                  key={p.val}
                  onClick={() => setRequired(p.val)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    required === p.val
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1">Total Classes Held</label>
              <input
                type="number"
                min="1"
                value={total}
                onChange={e => setTotal(e.target.value)}
                placeholder="e.g. 60"
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1">Classes Attended</label>
              <input
                type="number"
                min="0"
                value={attended}
                onChange={e => setAttended(e.target.value)}
                placeholder="e.g. 48"
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1">Required %</label>
              <input
                type="number"
                min="1"
                max="99"
                step="1"
                value={required}
                onChange={e => setRequired(e.target.value)}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Live Result Card */}
        {res ? (
          <div
            className={`rounded-2xl border p-5 sm:p-6 mb-7 ${
              res.safe
                ? "bg-emerald-50 border-emerald-200"
                : "bg-rose-50 border-rose-200"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wide text-gray-600">
                Your Attendance Status
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-white border ${
                  res.safe ? "text-emerald-700 border-emerald-200" : "text-rose-700 border-rose-200"
                }`}
              >
                {res.safe ? <CheckCircle className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                {res.safe ? `Safe (Above ${required}%)` : `Shortage (Below ${required}%)`}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-4 mb-3">
              <span className={`text-5xl font-black ${res.safe ? "text-emerald-700" : "text-rose-700"}`}>
                {res.current}%
              </span>
              {res.safe ? (
                <p className="text-sm sm:text-base font-bold text-emerald-800">
                  You can safely miss (bunk) <span className="underline">{res.canMiss}</span> more{" "}
                  {res.canMiss === 1 ? "class" : "classes"} and still stay at or above {required}%.
                </p>
              ) : (
                <p className="text-sm sm:text-base font-bold text-rose-800">
                  You must attend <span className="underline">{res.needed}</span> consecutive{" "}
                  {res.needed === 1 ? "class" : "classes"} without missing any to reach {required}%.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-gray-50 border border-dashed border-gray-300 p-6 text-center mb-7">
            <CalendarCheck className="w-7 h-7 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-gray-500">Enter total and attended classes above to see your result.</p>
          </div>
        )}

        {/* Subject-Wise Tracker */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5 mb-8 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-gray-900">Subject-Wise Attendance Tracker</h2>
            <button
              onClick={() =>
                setSubjects(prev => [
                  ...prev,
                  { id: String(Date.now()), name: `Course ${prev.length + 1}`, total: "20", attended: "16" },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" /> Add Subject
            </button>
          </div>
          <div className="space-y-2.5">
            {subjects.map(sub => {
              const r = calcAttendance(parseInt(sub.total, 10) || 0, parseInt(sub.attended, 10) || 0, reqNum);
              return (
                <div key={sub.id} className="grid grid-cols-12 gap-2 items-center bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  <input
                    value={sub.name}
                    onChange={e =>
                      setSubjects(prev => prev.map(x => (x.id === sub.id ? { ...x, name: e.target.value } : x)))
                    }
                    className="col-span-5 px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-800"
                    placeholder="Subject"
                  />
                  <input
                    type="number"
                    value={sub.attended}
                    onChange={e =>
                      setSubjects(prev => prev.map(x => (x.id === sub.id ? { ...x, attended: e.target.value } : x)))
                    }
                    className="col-span-2 px-2 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold text-center"
                    placeholder="Att"
                  />
                  <input
                    type="number"
                    value={sub.total}
                    onChange={e =>
                      setSubjects(prev => prev.map(x => (x.id === sub.id ? { ...x, total: e.target.value } : x)))
                    }
                    className="col-span-2 px-2 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold text-center"
                    placeholder="Tot"
                  />
                  <div className="col-span-2 text-right text-xs font-extrabold">
                    {r ? (
                      <span className={r.safe ? "text-emerald-700" : "text-rose-600"}>
                        {r.current}%
                      </span>
                    ) : (
                      "—"
                    )}
                  </div>
                  <button
                    onClick={() => setSubjects(prev => prev.filter(x => x.id !== sub.id))}
                    className="col-span-1 flex justify-center text-gray-400 hover:text-rose-600"
                    aria-label="Remove subject"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Global SEO & AI Overview Section */}
        <section className="space-y-8 text-gray-700">
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 space-y-2">
            <h2 className="text-base font-bold text-gray-900">How to Calculate Classes You Can Miss (Bunk Formula)</h2>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              To find out how many classes you can skip while staying above your university&apos;s threshold: <strong>Safe Skips = Floor((100 × Attended − Required% × Total) ÷ Required%)</strong>. If you are already below the target, <strong>Classes Needed = Ceil((Required% × Total − 100 × Attended) ÷ (100 − Required%))</strong>.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">
              University &amp; Visa Attendance Rules by Country (USA, UK, Canada, Australia, India)
            </h2>
            <div className="overflow-x-auto border border-gray-200 rounded-2xl">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3">Country</th>
                    <th className="px-4 py-3">Rule / Governing Body</th>
                    <th className="px-4 py-3">Minimum %</th>
                    <th className="px-4 py-3">Key Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  <tr><td className="px-4 py-2.5 font-semibold">India</td><td className="px-4 py-2.5">UGC, AICTE, CBSE, DU, VTU, Anna Univ</td><td className="px-4 py-2.5 font-bold text-emerald-700">75% (80% Medical)</td><td className="px-4 py-2.5">Mandatory for semester exams</td></tr>
                  <tr><td className="px-4 py-2.5 font-semibold">Australia</td><td className="px-4 py-2.5">ESOS Act (Subclass 500 Visa)</td><td className="px-4 py-2.5 font-bold text-emerald-700">80%</td><td className="px-4 py-2.5">Monitored for international students</td></tr>
                  <tr><td className="px-4 py-2.5 font-semibold">United Kingdom</td><td className="px-4 py-2.5">UKVI Student Route Visa</td><td className="px-4 py-2.5 font-bold text-emerald-700">85% – 90%</td><td className="px-4 py-2.5">Tracked via campus tap-in / lectures</td></tr>
                  <tr><td className="px-4 py-2.5 font-semibold">Canada</td><td className="px-4 py-2.5">Universities &amp; DLI Colleges</td><td className="px-4 py-2.5 font-bold text-emerald-700">80% – 85%</td><td className="px-4 py-2.5">Strict for labs &amp; co-op eligibility</td></tr>
                  <tr><td className="px-4 py-2.5 font-semibold">United States</td><td className="px-4 py-2.5">Course Syllabus / F-1 SEVIS</td><td className="px-4 py-2.5 font-bold text-emerald-700">75% – 85%</td><td className="px-4 py-2.5">Affects participation grade &amp; F-1 status</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Frequently Asked Questions</h2>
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

        <ToolsFooterLinks currentPath="/tools/attendance-calculator" />
      </div>
    </>
  );
}
