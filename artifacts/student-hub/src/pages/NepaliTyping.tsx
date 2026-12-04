import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "wouter";
import { RotateCcw, Keyboard, Eye, EyeOff, Trophy, CheckCircle2 } from "lucide-react";
import { ToolsFooterLinks } from "@/components/ToolsFooterLinks";

// ── Types ─────────────────────────────────────────────────────────────────────
export type TypingLanguage = "nepali" | "hindi" | "english";
type PracticeMode = "words" | "paragraph";
type Difficulty = "easy" | "medium" | "hard";
type DurationSec = 60 | 120 | 300 | 600;
type Finger = "LP" | "LR" | "LM" | "LI" | "RI" | "RM" | "RR" | "RP" | "T";

interface KeyDef {
  code: string;
  en: string;
  np: string;
  npS: string;
  hi: string;
  hiS: string;
  finger: Finger;
  width?: string;
}

const FINGER_LABEL: Record<Finger, string> = {
  LP: "Left Pinky",
  LR: "Left Ring",
  LM: "Left Middle",
  LI: "Left Index",
  RI: "Right Index",
  RM: "Right Middle",
  RR: "Right Ring",
  RP: "Right Pinky",
  T: "Thumb (Space)",
};

const FINGER_COLOR: Record<Finger, string> = {
  LP: "#8b5cf6",
  LR: "#3b82f6",
  LM: "#06b6d4",
  LI: "#10b981",
  RI: "#22c55e",
  RM: "#eab308",
  RR: "#f97316",
  RP: "#ef4444",
  T: "#64748b",
};

// ── Physical Keyboard Layout (Nepali Unicode Traditional + Hindi Inscript + English) ──
const ROW0: KeyDef[] = [
  { code: "Backquote", en: "`", np: "्", npS: "ँ", hi: "ो", hiS: "ओ", finger: "LP" },
  { code: "Digit1", en: "1", np: "१", npS: "!", hi: "१", hiS: "!", finger: "LP" },
  { code: "Digit2", en: "2", np: "२", npS: "@", hi: "२", hiS: "@", finger: "LR" },
  { code: "Digit3", en: "3", np: "३", npS: "#", hi: "३", hiS: "र", finger: "LM" },
  { code: "Digit4", en: "4", np: "४", npS: "$", hi: "४", hiS: "र्", finger: "LI" },
  { code: "Digit5", en: "5", np: "५", npS: "%", hi: "५", hiS: "ज्ञ", finger: "LI" },
  { code: "Digit6", en: "6", np: "६", npS: "^", hi: "६", hiS: "त्र", finger: "RI" },
  { code: "Digit7", en: "7", np: "७", npS: "&", hi: "७", hiS: "क्ष", finger: "RI" },
  { code: "Digit8", en: "8", np: "८", npS: "*", hi: "८", hiS: "श्र", finger: "RM" },
  { code: "Digit9", en: "9", np: "९", npS: "(", hi: "९", hiS: "(", finger: "RR" },
  { code: "Digit0", en: "0", np: "०", npS: ")", hi: "०", hiS: ")", finger: "RP" },
  { code: "Minus", en: "-", np: "-", npS: "_", hi: "-", hiS: "ः", finger: "RP" },
  { code: "Equal", en: "=", np: "=", npS: "+", hi: "ृ", hiS: "ऋ", finger: "RP" },
];

const ROW1: KeyDef[] = [
  { code: "KeyQ", en: "Q", np: "ट", npS: "ठ", hi: "ौ", hiS: "औ", finger: "LP" },
  { code: "KeyW", en: "W", np: "ठ", npS: "ऊ", hi: "ै", hiS: "ऐ", finger: "LR" },
  { code: "KeyE", en: "E", np: "ु", npS: "ए", hi: "ा", hiS: "आ", finger: "LM" },
  { code: "KeyR", en: "R", np: "र", npS: "ऋ", hi: "ी", hiS: "ई", finger: "LI" },
  { code: "KeyT", en: "T", np: "त", npS: "थ", hi: "ू", hiS: "ऊ", finger: "LI" },
  { code: "KeyY", en: "Y", np: "य", npS: "ञ", hi: "ब", hiS: "भ", finger: "RI" },
  { code: "KeyU", en: "U", np: "ू", npS: "उ", hi: "ह", hiS: "ङ", finger: "RI" },
  { code: "KeyI", en: "I", np: "ि", npS: "ी", hi: "ग", hiS: "घ", finger: "RM" },
  { code: "KeyO", en: "O", np: "ो", npS: "औ", hi: "द", hiS: "ध", finger: "RR" },
  { code: "KeyP", en: "P", np: "प", npS: "फ", hi: "ज", hiS: "झ", finger: "RP" },
  { code: "BracketLeft", en: "[", np: "े", npS: "ऐ", hi: "ड", hiS: "ढ", finger: "RP" },
  { code: "BracketRight", en: "]", np: "ं", npS: "अं", hi: "़", hiS: "ञ", finger: "RP" },
];

const ROW2: KeyDef[] = [
  { code: "KeyA", en: "A", np: "ा", npS: "आ", hi: "ो", hiS: "ओ", finger: "LP" },
  { code: "KeyS", en: "S", np: "स", npS: "श", hi: "े", hiS: "ए", finger: "LR" },
  { code: "KeyD", en: "D", np: "द", npS: "ध", hi: "्", hiS: "अ", finger: "LM" },
  { code: "KeyF", en: "F", np: "्", npS: "फ", hi: "ि", hiS: "इ", finger: "LI" },
  { code: "KeyG", en: "G", np: "ग", npS: "घ", hi: "ु", hiS: "उ", finger: "LI" },
  { code: "KeyH", en: "H", np: "ह", npS: "ङ", hi: "प", hiS: "फ", finger: "RI" },
  { code: "KeyJ", en: "J", np: "ज", npS: "झ", hi: "र", hiS: "ऱ", finger: "RI" },
  { code: "KeyK", en: "K", np: "क", npS: "ख", hi: "क", hiS: "ख", finger: "RM" },
  { code: "KeyL", en: "L", np: "ल", npS: "ळ", hi: "त", hiS: "थ", finger: "RR" },
  { code: "Semicolon", en: ";", np: "ः", npS: ":", hi: "च", hiS: "छ", finger: "RP" },
  { code: "Quote", en: "'", np: "'", npS: '"', hi: "ट", hiS: "ठ", finger: "RP" },
];

const ROW3: KeyDef[] = [
  { code: "KeyZ", en: "Z", np: "ँ", npS: "ङ", hi: "े", hiS: "ए", finger: "LP" },
  { code: "KeyX", en: "X", np: "ं", npS: "क्ष", hi: "ं", hiS: "ँ", finger: "LR" },
  { code: "KeyC", en: "C", np: "च", npS: "छ", hi: "म", hiS: "ण", finger: "LM" },
  { code: "KeyV", en: "V", np: "व", npS: "ण", hi: "न", hiS: "ऩ", finger: "LI" },
  { code: "KeyB", en: "B", np: "ब", npS: "भ", hi: "व", hiS: "ळ", finger: "LI" },
  { code: "KeyN", en: "N", np: "न", npS: "ण", hi: "ल", hiS: "ळ", finger: "RI" },
  { code: "KeyM", en: "M", np: "म", npS: "म", hi: "स", hiS: "श", finger: "RI" },
  { code: "Comma", en: ",", np: ",", npS: "<", hi: ",", hiS: "ष", finger: "RM" },
  { code: "Period", en: ".", np: "।", npS: ">", hi: ".", hiS: "।", finger: "RR" },
  { code: "Slash", en: "/", np: "्", npS: "?", hi: "य", hiS: "?", finger: "RP" },
];

const ALL_ROWS = [ROW0, ROW1, ROW2, ROW3];

// Build fast lookup maps per language
function buildKeyMaps(lang: TypingLanguage) {
  const codeToChar: Record<string, string> = { Space: " " };
  const codeToShiftChar: Record<string, string> = { Space: " " };
  const charToKey: Record<string, { code: string; shift: boolean; finger: Finger }> = {
    " ": { code: "Space", shift: false, finger: "T" },
  };

  for (const row of ALL_ROWS) {
    for (const k of row) {
      const normal = lang === "nepali" ? k.np : lang === "hindi" ? k.hi : k.en.toLowerCase();
      const shifted = lang === "nepali" ? k.npS : lang === "hindi" ? k.hiS : k.en;
      codeToChar[k.code] = normal;
      codeToShiftChar[k.code] = shifted;
      if (normal && !charToKey[normal]) {
        charToKey[normal] = { code: k.code, shift: false, finger: k.finger };
      }
      if (shifted && !charToKey[shifted]) {
        charToKey[shifted] = { code: k.code, shift: true, finger: k.finger };
      }
    }
  }
  return { codeToChar, codeToShiftChar, charToKey };
}

// ── Word Banks & Paragraphs ───────────────────────────────────────────────────
const NEPALI_WORDS: Record<Difficulty, string[]> = {
  easy: [
    "घर", "काम", "नाम", "जल", "मन", "फल", "कल", "पर", "तर", "सब",
    "राम", "हरि", "गम", "रस", "लत", "मत", "सपना", "नहर", "सहर", "बजार",
    "नेपाल", "हिमाल", "नदी", "हावा", "पानी", "आमा", "बाबा", "किताब", "कलम", "सफल",
  ],
  medium: [
    "नेपाली", "कम्प्युटर", "विद्यालय", "सरकारी", "कार्यालय", "अभ्यास", "परीक्षा",
    "लोकसेवा", "जनता", "विकास", "शिक्षा", "स्वास्थ्य", "अधिकार", "कर्तव्य",
    "समृद्धि", "संविधान", "प्रशासन", "सूचना", "प्रविधि", "इतिहास",
  ],
  hard: [
    "लोकसेवा", "आयोगको", "कम्प्युटर", "अधिकृत", "प्रशासकीय", "व्यवस्थापन",
    "संवैधानिक", "नागरिकता", "अर्थतन्त्र", "प्रौद्योगिकी", "विश्वविद्यालय",
    "जनसांख्यिकी", "सार्वजनिक", "कार्यसम्पादन", "मूल्याङ्कन", "उत्तरदायित्व",
  ],
};

const NEPALI_PARAGRAPHS: Record<Difficulty, string[]> = {
  easy: [
    "नेपाल सुन्दर देश हो। यहाँ हिमाल पहाड र तराई छन्। हामी सब नेपाली हौं। राम आज घर गयो। सिता किताब पढ्दै छिन्।",
    "समय अमूल्य छ। हरेक दिन काम गर्नुपर्छ। बिहान सबेरै उठेर पढाइ गर्नुपर्छ। मिहिनेत गरे फल मीठो हुन्छ।",
  ],
  medium: [
    "लोकसेवा आयोगको परीक्षा पास गर्न नियमित नेपाली टाइपिंग अभ्यास आवश्यक छ। दैनिक पन्ध्र मिनेट अभ्यास गर्नाले गति र शुद्धता दुवै बढ्छ।",
    "सूचना प्रविधिको विकासले सरकारी कार्यालयको काम छिटो र सहज बनाएको छ। टाइपिंग सीप आजको युगमा सबैका लागि उपयोगी छ।",
  ],
  hard: [
    "नेपालको संविधानले प्रत्येक नागरिकलाई शिक्षा, स्वास्थ्य र रोजगारीको मौलिक हक प्रदान गरेको छ। सार्वजनिक प्रशासनलाई पारदर्शी र उत्तरदायी बनाउन आधुनिक प्रविधिको प्रयोग अनिवार्य छ।",
    "कम्प्युटर अपरेटर र खरिदार पदको प्रयोगात्मक परीक्षामा शुद्धता र गति दुवैको मूल्याङ्कन गरिन्छ। कम्तीमा पैंतीस शब्द प्रति मिनेट गति हासिल गर्न नियमित अभ्यास जरुरी हुन्छ।",
  ],
};

const HINDI_WORDS: Record<Difficulty, string[]> = {
  easy: [
    "घर", "काम", "नाम", "जल", "मन", "फल", "कल", "सब", "राम", "कर",
    "भारत", "नगर", "सड़क", "समय", "किताब", "कलम", "पानी", "सफल", "सरल", "देश",
    "आज", "पढ़ना", "लिखना", "चलना", "बोलना", "सपना", "मेहनत", "जीवन", "राह", "सुबह",
  ],
  medium: [
    "सरकारी", "परीक्षा", "कार्यालय", "अभ्यास", "कंप्यूटर", "प्रशासन", "विकास",
    "शिक्षा", "स्वास्थ्य", "अधिकार", "कर्तव्य", "संविधान", "सूचना", "तकनीक",
    "योजना", "प्रगति", "नागरिक", "रोजगार", "सफलता", "योग्यता",
  ],
  hard: [
    "लोकसेवा", "सिविल", "प्रशासकीय", "अधिनियम", "संवैधानिक", "अर्थव्यवस्था",
    "सार्वजनिक", "उत्तरदायित्व", "मूल्यांकन", "प्रौद्योगिकी", "विश्वविद्यालय",
    "पारदर्शिता", "कार्यपालिका", "न्यायपालिका", "प्रबंधन", "अधिकारी",
  ],
};

const HINDI_PARAGRAPHS: Record<Difficulty, string[]> = {
  easy: [
    "भारत एक महान देश है। यहाँ अनेक भाषाएं बोली जाती हैं। समय बहुत कीमती है। हमें रोज मेहनत करनी चाहिए और आगे बढ़ना चाहिए।",
    "अच्छी किताबें हमारी सबसे अच्छी मित्र होती हैं। रोज सुबह उठकर अभ्यास करने से मन शांत रहता है और काम सफल होता है।",
  ],
  medium: [
    "सरकारी नौकरी और एसएससी परीक्षा में सफलता पाने के लिए हिंदी टाइपिंग का नियमित अभ्यास बहुत जरूरी है। रोज पंद्रह मिनट अभ्यास करने से गति और सटीकता दोनों बढ़ते हैं।",
    "डिजिटल भारत के युग में कंप्यूटर और टाइपिंग का ज्ञान हर छात्र और कर्मचारी के लिए आवश्यक हो गया है। सही उंगलियों से टाइप करने पर गलती कम होती है।",
  ],
  hard: [
    "भारतीय संविधान प्रत्येक नागरिक को समानता, स्वतंत्रता और शिक्षा का मौलिक अधिकार प्रदान करता है। लोक प्रशासन को पारदर्शी और प्रभावी बनाने के लिए आधुनिक तकनीक का उपयोग आवश्यक है।",
    "उत्तर प्रदेश लोक सेवा आयोग तथा कर्मचारी चयन आयोग की टाइपिंग परीक्षा में निर्धारित गति और शुद्धता प्राप्त करने के लिए मंगल इनस्क्रिप्ट लेआउट का निरंतर अभ्यास आवश्यक है।",
  ],
};

const ENGLISH_WORDS: Record<Difficulty, string[]> = {
  easy: [
    "time", "work", "home", "read", "book", "fast", "good", "help", "word", "line",
    "study", "learn", "write", "clean", "focus", "skill", "grade", "exam", "test", "plan",
    "note", "mind", "goal", "path", "best", "true", "free", "open", "easy", "play",
  ],
  medium: [
    "practice", "keyboard", "accuracy", "speed", "government", "banking", "officer",
    "computer", "internet", "document", "schedule", "progress", "training", "language",
    "education", "success", "student", "system", "record", "public",
  ],
  hard: [
    "administration", "responsibility", "infrastructure", "constitutional", "examination",
    "efficiency", "implementation", "accountability", "productivity", "organization",
    "qualification", "parliamentary", "communication", "characteristic", "development",
  ],
};

const ENGLISH_PARAGRAPHS: Record<Difficulty, string[]> = {
  easy: [
    "Typing is a useful skill for every student and job seeker. Keep your fingers on the home row and look at the screen instead of the keyboard.",
    "Daily practice helps you type faster with fewer mistakes. Start slow, focus on accuracy first, and your speed will grow naturally over time.",
  ],
  medium: [
    "Government and banking examinations require strong typing speed and high accuracy. Practicing for fifteen minutes every day builds muscle memory across all ten fingers.",
    "Consistent touch typing improves productivity at school, college, and work. Keep your wrists relaxed, sit upright, and follow the finger placement guide below.",
  ],
  hard: [
    "Modern administrative and civil service examinations evaluate candidates on both net words per minute and strict error tolerance. Developing disciplined touch-typing habits ensures reliable performance under timed exam conditions.",
    "Public sector digital transformation relies on accurate documentation, rapid data entry, and clear written communication. Mastering keyboard ergonomics eliminates fatigue during extended examination sessions.",
  ],
};

function generateText(lang: TypingLanguage, mode: PracticeMode, diff: Difficulty): string {
  if (mode === "paragraph") {
    const pool =
      lang === "nepali"
        ? NEPALI_PARAGRAPHS[diff]
        : lang === "hindi"
          ? HINDI_PARAGRAPHS[diff]
          : ENGLISH_PARAGRAPHS[diff];
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const words =
    lang === "nepali"
      ? NEPALI_WORDS[diff]
      : lang === "hindi"
        ? HINDI_WORDS[diff]
        : ENGLISH_WORDS[diff];
  const picked: string[] = [];
  for (let i = 0; i < 28; i++) {
    picked.push(words[Math.floor(Math.random() * words.length)]);
  }
  return picked.join(" ");
}

// ── Realistic SVG Hands Component ─────────────────────────────────────────────
function RealHandsGuide({ activeFinger }: { activeFinger: Finger | null }) {
  const isLit = (f: Finger) => activeFinger === f;
  const fillFor = (f: Finger) => (isLit(f) ? FINGER_COLOR[f] : "#fde4cf");
  const strokeFor = (f: Finger) => (isLit(f) ? "#111827" : "#d9a98b");

  return (
    <div className="mt-3 flex flex-col items-center">
      <div className="flex items-center justify-center gap-6 sm:gap-14 w-full max-w-2xl">
        {/* Left Hand */}
        <svg viewBox="0 0 210 155" className="w-40 sm:w-48 h-auto select-none" aria-label="Left hand finger guide">
          {/* Palm */}
          <path
            d="M42 90 C38 118 52 146 95 148 C138 148 156 128 158 95 L155 72 L45 72 Z"
            fill="#fde4cf"
            stroke="#d9a98b"
            strokeWidth="2.2"
          />
          {/* Left Pinky (LP) */}
          <rect x="38" y="34" width="22" height="54" rx="11" fill={fillFor("LP")} stroke={strokeFor("LP")} strokeWidth="2.2" />
          <rect x="42" y="38" width="14" height="10" rx="5" fill="#fff5ee" opacity="0.7" />
          {/* Left Ring (LR) */}
          <rect x="65" y="16" width="23" height="66" rx="11.5" fill={fillFor("LR")} stroke={strokeFor("LR")} strokeWidth="2.2" />
          <rect x="69" y="20" width="15" height="11" rx="5" fill="#fff5ee" opacity="0.7" />
          {/* Left Middle (LM) */}
          <rect x="93" y="8" width="24" height="72" rx="12" fill={fillFor("LM")} stroke={strokeFor("LM")} strokeWidth="2.2" />
          <rect x="97" y="12" width="16" height="11" rx="5" fill="#fff5ee" opacity="0.7" />
          {/* Left Index (LI) */}
          <rect x="122" y="18" width="24" height="65" rx="12" fill={fillFor("LI")} stroke={strokeFor("LI")} strokeWidth="2.2" />
          <rect x="126" y="22" width="16" height="11" rx="5" fill="#fff5ee" opacity="0.7" />
          {/* Left Thumb (T) */}
          <rect
            x="154"
            y="78"
            width="24"
            height="50"
            rx="12"
            transform="rotate(32 166 103)"
            fill={fillFor("T")}
            stroke={strokeFor("T")}
            strokeWidth="2.2"
          />
          <text x="98" y="126" textAnchor="middle" fontSize="11" fontWeight="700" fill="#9a6b4c">
            LEFT HAND
          </text>
        </svg>

        {/* Right Hand */}
        <svg viewBox="0 0 210 155" className="w-40 sm:w-48 h-auto select-none" aria-label="Right hand finger guide">
          {/* Palm */}
          <path
            d="M52 95 C54 128 72 148 115 148 C158 146 172 118 168 90 L165 72 L55 72 Z"
            fill="#fde4cf"
            stroke="#d9a98b"
            strokeWidth="2.2"
          />
          {/* Right Thumb (T) */}
          <rect
            x="32"
            y="78"
            width="24"
            height="50"
            rx="12"
            transform="rotate(-32 44 103)"
            fill={fillFor("T")}
            stroke={strokeFor("T")}
            strokeWidth="2.2"
          />
          {/* Right Index (RI) */}
          <rect x="64" y="18" width="24" height="65" rx="12" fill={fillFor("RI")} stroke={strokeFor("RI")} strokeWidth="2.2" />
          <rect x="68" y="22" width="16" height="11" rx="5" fill="#fff5ee" opacity="0.7" />
          {/* Right Middle (RM) */}
          <rect x="93" y="8" width="24" height="72" rx="12" fill={fillFor("RM")} stroke={strokeFor("RM")} strokeWidth="2.2" />
          <rect x="97" y="12" width="16" height="11" rx="5" fill="#fff5ee" opacity="0.7" />
          {/* Right Ring (RR) */}
          <rect x="122" y="16" width="23" height="66" rx="11.5" fill={fillFor("RR")} stroke={strokeFor("RR")} strokeWidth="2.2" />
          <rect x="126" y="20" width="15" height="11" rx="5" fill="#fff5ee" opacity="0.7" />
          {/* Right Pinky (RP) */}
          <rect x="150" y="34" width="22" height="54" rx="11" fill={fillFor("RP")} stroke={strokeFor("RP")} strokeWidth="2.2" />
          <rect x="154" y="38" width="14" height="10" rx="5" fill="#fff5ee" opacity="0.7" />
          <text x="112" y="126" textAnchor="middle" fontSize="11" fontWeight="700" fill="#9a6b4c">
            RIGHT HAND
          </text>
        </svg>
      </div>

      {activeFinger && (
        <div className="mt-1 inline-flex items-center gap-2 text-xs font-semibold text-gray-700 bg-gray-100 px-3 py-1 rounded-full">
          <span
            className="w-2.5 h-2.5 rounded-full inline-block"
            style={{ backgroundColor: FINGER_COLOR[activeFinger] }}
          />
          Use <strong>{FINGER_LABEL[activeFinger]}</strong>
        </div>
      )}
    </div>
  );
}

// ── Physical Keyboard Component ───────────────────────────────────────────────
function PhysicalKeyboard({
  lang,
  nextKey,
  pressedCode,
}: {
  lang: TypingLanguage;
  nextKey: { code: string; shift: boolean; finger: Finger } | null;
  pressedCode: string | null;
}) {
  const renderKey = (k: KeyDef) => {
    const isTarget = nextKey?.code === k.code;
    const isPressed = pressedCode === k.code;
    const primary = lang === "nepali" ? k.np : lang === "hindi" ? k.hi : k.en;
    const shifted = lang === "nepali" ? k.npS : lang === "hindi" ? k.hiS : "";

    return (
      <div
        key={k.code}
        className={`relative flex flex-col items-center justify-center h-10 sm:h-11 flex-1 min-w-[26px] rounded-md border text-xs select-none transition-all ${
          isTarget
            ? "bg-blue-600 text-white border-blue-800 shadow-sm -translate-y-0.5 ring-2 ring-blue-300"
            : isPressed
              ? "bg-gray-300 text-gray-900 border-gray-400 translate-y-0.5"
              : "bg-white text-gray-800 border-gray-300 shadow-[0_2px_0_#d1d5db]"
        }`}
      >
        {lang !== "english" && (
          <span className={`absolute top-0.5 left-1 text-[9px] font-medium ${isTarget ? "text-blue-100" : "text-gray-400"}`}>
            {k.en}
          </span>
        )}
        {shifted && (
          <span className={`absolute top-0.5 right-1 text-[9px] ${isTarget ? "text-blue-100" : "text-gray-400"}`}>
            {shifted}
          </span>
        )}
        <span className={`font-bold ${lang === "english" ? "text-xs sm:text-sm" : "text-sm sm:text-base mt-1"}`}>
          {primary}
        </span>
      </div>
    );
  };

  const shiftNeeded = Boolean(nextKey?.shift);

  return (
    <div className="bg-gray-100 border border-gray-300 rounded-xl p-2 sm:p-3 space-y-1.5 shadow-inner overflow-x-auto">
      <div className="min-w-[540px] space-y-1.5">
        {/* Row 0 */}
        <div className="flex gap-1">
          {ROW0.map(renderKey)}
          <div className="flex items-center justify-center h-10 sm:h-11 px-2.5 rounded-md border border-gray-300 bg-gray-200 text-[11px] font-semibold text-gray-600 shadow-[0_2px_0_#cbd5e1]">
            ⌫
          </div>
        </div>
        {/* Row 1 */}
        <div className="flex gap-1">
          <div className="flex items-center justify-center h-10 sm:h-11 px-2.5 rounded-md border border-gray-300 bg-gray-200 text-[11px] font-semibold text-gray-600 shadow-[0_2px_0_#cbd5e1]">
            Tab
          </div>
          {ROW1.map(renderKey)}
        </div>
        {/* Row 2 */}
        <div className="flex gap-1">
          <div className="flex items-center justify-center h-10 sm:h-11 px-3 rounded-md border border-gray-300 bg-gray-200 text-[11px] font-semibold text-gray-600 shadow-[0_2px_0_#cbd5e1]">
            Caps
          </div>
          {ROW2.map(renderKey)}
          <div className="flex items-center justify-center h-10 sm:h-11 px-3 rounded-md border border-gray-300 bg-gray-200 text-[11px] font-semibold text-gray-600 shadow-[0_2px_0_#cbd5e1]">
            Enter
          </div>
        </div>
        {/* Row 3 */}
        <div className="flex gap-1">
          <div
            className={`flex items-center justify-center h-10 sm:h-11 px-4 rounded-md border text-[11px] font-bold transition-all ${
              shiftNeeded
                ? "bg-amber-500 text-white border-amber-700 ring-2 ring-amber-300"
                : "bg-gray-200 text-gray-600 border-gray-300 shadow-[0_2px_0_#cbd5e1]"
            }`}
          >
            Shift
          </div>
          {ROW3.map(renderKey)}
          <div
            className={`flex items-center justify-center h-10 sm:h-11 px-4 rounded-md border text-[11px] font-bold transition-all ${
              shiftNeeded
                ? "bg-amber-500 text-white border-amber-700 ring-2 ring-amber-300"
                : "bg-gray-200 text-gray-600 border-gray-300 shadow-[0_2px_0_#cbd5e1]"
            }`}
          >
            Shift
          </div>
        </div>
        {/* Spacebar */}
        <div className="flex justify-center pt-0.5">
          <div
            className={`flex items-center justify-center h-9 sm:h-10 w-64 rounded-md border text-xs font-semibold transition-all ${
              nextKey?.code === "Space"
                ? "bg-blue-600 text-white border-blue-800 ring-2 ring-blue-300"
                : "bg-white text-gray-500 border-gray-300 shadow-[0_2px_0_#d1d5db]"
            }`}
          >
            Space
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Typing Practice Component ────────────────────────────────────────────
export function TypingPractice({
  defaultLanguage = "nepali",
}: {
  defaultLanguage?: TypingLanguage;
}) {
  const [lang, setLang] = useState<TypingLanguage>(defaultLanguage);
  const [mode, setMode] = useState<PracticeMode>("paragraph");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [duration, setDuration] = useState<DurationSec>(120);
  const [showKeyboard, setShowKeyboard] = useState(true);

  const [targetText, setTargetText] = useState<string>(() =>
    generateText(defaultLanguage, "paragraph", "medium"),
  );
  const [typedText, setTypedText] = useState<string>("");
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number>(120);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [pressedCode, setPressedCode] = useState<string | null>(null);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const keyMaps = useMemo(() => buildKeyMaps(lang), [lang]);

  const resetSession = useCallback(
    (
      newLang: TypingLanguage = lang,
      newMode: PracticeMode = mode,
      newDiff: Difficulty = difficulty,
      newDur: DurationSec = duration,
    ) => {
      setTargetText(generateText(newLang, newMode, newDiff));
      setTypedText("");
      setStarted(false);
      setFinished(false);
      setTimeLeft(newDur);
      setTotalKeystrokes(0);
      setCorrectKeystrokes(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    },
    [lang, mode, difficulty, duration],
  );

  // Countdown timer
  useEffect(() => {
    if (!started || finished) return;
    const id = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [started, finished]);

  // Compute live stats
  const elapsedSec = Math.max(1, duration - timeLeft);
  const elapsedMin = elapsedSec / 60;
  const grossWpm = started ? Math.round(totalKeystrokes / 5 / elapsedMin) : 0;
  const errorCount = Math.max(0, totalKeystrokes - correctKeystrokes);
  const netWpm = started ? Math.max(0, Math.round(grossWpm - errorCount / elapsedMin)) : 0;
  const accuracy = totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 100;

  // Next expected character and key highlight
  const nextChar = targetText[typedText.length] ?? "";
  const nextKey = nextChar ? keyMaps.charToKey[nextChar] ?? null : null;

  // Handle physical keystrokes for Nepali / Hindi / English
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (finished) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    setPressedCode(e.code);
    setTimeout(() => setPressedCode(null), 120);

    if (e.key === "Backspace") {
      e.preventDefault();
      setTypedText(prev => prev.slice(0, -1));
      return;
    }

    // For Nepali & Hindi: map physical key code directly so no OS IME is required
    if (lang === "nepali" || lang === "hindi") {
      const mapped = e.shiftKey ? keyMaps.codeToShiftChar[e.code] : keyMaps.codeToChar[e.code];
      if (!mapped) return;
      e.preventDefault();
      if (!started) setStarted(true);

      const expected = targetText[typedText.length];
      setTotalKeystrokes(k => k + 1);
      if (mapped === expected) {
        setCorrectKeystrokes(k => k + 1);
      }

      const nextTyped = typedText + mapped;
      if (nextTyped.length >= targetText.length) {
        if (mode === "words") {
          // Stream next batch of words seamlessly
          setTargetText(generateText(lang, mode, difficulty));
          setTypedText("");
        } else {
          setTypedText(nextTyped);
          setFinished(true);
        }
      } else {
        setTypedText(nextTyped);
      }
      return;
    }

    // English: handle printable characters cleanly
    if (e.key.length === 1) {
      e.preventDefault();
      if (!started) setStarted(true);
      const expected = targetText[typedText.length];
      setTotalKeystrokes(k => k + 1);
      if (e.key === expected) {
        setCorrectKeystrokes(k => k + 1);
      }
      const nextTyped = typedText + e.key;
      if (nextTyped.length >= targetText.length) {
        if (mode === "words") {
          setTargetText(generateText(lang, mode, difficulty));
          setTypedText("");
        } else {
          setTypedText(nextTyped);
          setFinished(true);
        }
      } else {
        setTypedText(nextTyped);
      }
    }
  };

  // Dynamic SEO Meta based on active language
  const seo = useMemo(() => {
    if (lang === "hindi") {
      return {
        title: "Hindi Typing Practice Online Free (हिंदी टाइपिंग) — SSC, UPPSC & UPSC",
        desc: "Free Hindi typing practice (हिंदी टाइपिंग अभ्यास) on Mangal Inscript for SSC CGL, CHSL, UPPSC, UPSC & CPCT. Live keyboard, finger guide, WPM & accuracy stats.",
        canonical: "https://www.studenthubnp.com/tools/hindi-typing",
      };
    }
    if (lang === "english") {
      return {
        title: "English, Nepali & Hindi Typing Practice Online Free — WPM Speed Test",
        desc: "Boost your English, Nepali & Hindi typing speed online free for Lok Sewa, SSC, UPPSC & UPSC exams. Practice word drills or paragraphs with live keyboard & finger guide.",
        canonical: "https://www.studenthubnp.com/tools/nepali-typing",
      };
    }
    return {
      title: "नेपाली टाइपिंग अभ्यास — Free Nepali Typing Practice & Speed Test",
      desc: "Practice नेपाली टाइपिंग (Nepali Typing) online free like Typeshala. Test WPM & accuracy for Lok Sewa with live keyboard, hand guide & paragraph drills.",
      canonical: "https://www.studenthubnp.com/tools/nepali-typing",
    };
  }, [lang]);

  const faqSchema = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "How can I practice Nepali typing (नेपाली टाइपिंग अभ्यास) online for free?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Select Nepali above, choose Words or Paragraph mode, pick your difficulty (Easy, Medium, or Hard) and timer (1 to 10 minutes), and start typing directly on your keyboard. Live WPM, accuracy, and the on-screen Devanagari keyboard with finger guide update automatically.",
          },
        },
        {
          "@type": "Question",
          name: "What typing speed is required for Lok Sewa Aayog (लोकसेवा आयोग) in Nepal?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Most Lok Sewa Aayog, Kharidar, Nayab Subba, and Computer Operator skill tests require 35 to 40 WPM in Nepali Unicode and English with at least 90% accuracy.",
          },
        },
        {
          "@type": "Question",
          name: "How do I practice Hindi typing (हिंदी टाइपिंग) for SSC, UPPSC, and UPSC?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Switch the language tab to Hindi to practice the standard Mangal Inscript layout used in SSC CGL, CHSL, UPPSC, UPSC, High Court, and CPCT exams. Aim for 30+ WPM in Hindi with 90%+ accuracy.",
          },
        },
        {
          "@type": "Question",
          name: "Which fingers go on the home row for Nepali and Hindi typing?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Place your left fingers on A, S, D, F and right fingers on J, K, L, ; while your thumbs rest on the Spacebar. Our interactive real-hand guide highlights the exact finger for every character.",
          },
        },
      ],
    }),
    [],
  );

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const passTarget = lang === "hindi" ? 30 : 35;

  return (
    <>
      <Helmet>
        <title>{seo.title}</title>
        <meta name="description" content={seo.desc} />
        <meta
          name="keywords"
          content="nepali typing, nepali typing practice, नेपाली टाइपिंग, नेपाली टाइपिंग अभ्यास, नेपाली टाइपिङ, typeshala online, hindi typing, hindi typing practice, हिंदी टाइपिंग, हिंदी टाइपिंग अभ्यास, uppsc typing practice, upsc typing practice, ssc typing test, mangal inscript hindi typing, lok sewa typing test, english typing test"
        />
        <link rel="canonical" href={seo.canonical} />
        <meta property="og:title" content={seo.title} />
        <meta property="og:description" content={seo.desc} />
        <meta property="og:url" content={seo.canonical} />
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>

      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-7">
        {/* Compact Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">
              {lang === "nepali"
                ? "Nepali Typing Practice (नेपाली टाइपिंग अभ्यास)"
                : lang === "hindi"
                  ? "Hindi Typing Practice (हिंदी टाइपिंग अभ्यास)"
                  : "English Typing Practice & WPM Speed Test"}
            </h1>
            <p className="text-xs text-gray-500">
              Practice Nepali, Hindi, and English typing online with live WPM, accuracy, and finger guide.
            </p>
          </div>
          <Link
            href="/tools"
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            All Study Tools
          </Link>
        </div>

        {/* Classic Clean Toolbar */}
        <div className="bg-white border border-gray-200 rounded-xl p-3 mb-4 flex flex-wrap items-center justify-between gap-2 shadow-xs">
          {/* Language */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
            {([
              { id: "nepali", label: "Nepali" },
              { id: "hindi", label: "Hindi" },
              { id: "english", label: "English" },
            ] as const).map(item => (
              <button
                key={item.id}
                onClick={() => {
                  setLang(item.id);
                  resetSession(item.id, mode, difficulty, duration);
                }}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                  lang === item.id ? "bg-blue-600 text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Mode: Words vs Paragraph */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
            {([
              { id: "words", label: "Words" },
              { id: "paragraph", label: "Paragraph" },
            ] as const).map(m => (
              <button
                key={m.id}
                onClick={() => {
                  setMode(m.id);
                  resetSession(lang, m.id, difficulty, duration);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                  mode === m.id ? "bg-white text-gray-900 shadow-xs" : "text-gray-600"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Difficulty */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
            {(["easy", "medium", "hard"] as Difficulty[]).map(d => (
              <button
                key={d}
                onClick={() => {
                  setDifficulty(d);
                  resetSession(lang, mode, d, duration);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-all ${
                  difficulty === d ? "bg-white text-gray-900 shadow-xs" : "text-gray-600"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          {/* Duration */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
            {([60, 120, 300, 600] as DurationSec[]).map(sec => (
              <button
                key={sec}
                onClick={() => {
                  setDuration(sec);
                  resetSession(lang, mode, difficulty, sec);
                }}
                className={`px-2 py-1 rounded-md text-xs font-semibold transition-all ${
                  duration === sec ? "bg-white text-gray-900 shadow-xs" : "text-gray-600"
                }`}
              >
                {sec / 60}m
              </button>
            ))}
          </div>

          {/* Keyboard toggle + Reset */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowKeyboard(s => !s)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              title="Toggle keyboard & hands"
            >
              {showKeyboard ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              Keys
            </button>
            <button
              onClick={() => resetSession()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart
            </button>
          </div>
        </div>

        {/* Live Stats Strip */}
        <div className="grid grid-cols-4 gap-2 mb-3">
          <div className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-center">
            <div className="text-[11px] text-gray-500 font-medium">Time</div>
            <div className={`text-lg font-extrabold ${timeLeft <= 10 && started ? "text-red-600" : "text-gray-900"}`}>
              {formatTime(timeLeft)}
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-center">
            <div className="text-[11px] text-gray-500 font-medium">Net WPM</div>
            <div className="text-lg font-extrabold text-blue-600">{netWpm}</div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-center">
            <div className="text-[11px] text-gray-500 font-medium">Accuracy</div>
            <div className="text-lg font-extrabold text-emerald-600">{accuracy}%</div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-center">
            <div className="text-[11px] text-gray-500 font-medium">Errors</div>
            <div className="text-lg font-extrabold text-rose-600">{errorCount}</div>
          </div>
        </div>

        {/* Typing Box */}
        <div
          onClick={() => inputRef.current?.focus()}
          className="relative bg-white border-2 border-gray-200 focus-within:border-blue-500 rounded-2xl p-4 sm:p-5 mb-4 cursor-text shadow-xs"
        >
          {/* Prompt text with character highlighting */}
          <div
            className="text-lg sm:text-xl leading-relaxed tracking-wide font-medium select-none mb-3 break-words"
            style={{ fontFamily: lang === "english" ? "inherit" : "'Noto Sans Devanagari', sans-serif" }}
          >
            {targetText.split("").map((ch, idx) => {
              let cls = "text-gray-400";
              if (idx < typedText.length) {
                cls = typedText[idx] === ch ? "text-emerald-700 bg-emerald-50 rounded-xs" : "text-red-700 bg-red-100 rounded-xs underline";
              } else if (idx === typedText.length) {
                cls = "text-gray-900 bg-blue-100 border-b-2 border-blue-600 rounded-xs";
              }
              return (
                <span key={idx} className={cls}>
                  {ch}
                </span>
              );
            })}
          </div>

          {/* User input display / hidden capture textarea */}
          <textarea
            ref={inputRef}
            value={typedText}
            onChange={() => {}}
            onKeyDown={handleKeyDown}
            disabled={finished}
            rows={2}
            placeholder={
              started
                ? ""
                : `Click here and start typing in ${lang === "nepali" ? "Nepali" : lang === "hindi" ? "Hindi" : "English"}...`
            }
            className="w-full resize-none bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-base text-gray-900 focus:outline-none focus:bg-white"
          />
        </div>

        {/* Completion Stats Panel */}
        {finished && (
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-5 mb-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <h2 className="text-lg font-extrabold text-gray-900">Typing Test Complete</h2>
              </div>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full ${
                  netWpm >= passTarget && accuracy >= 90
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {netWpm >= passTarget && accuracy >= 90
                  ? `Exam Ready (${passTarget}+ WPM & 90%+ Accuracy)`
                  : `Target: ${passTarget} WPM & 90% Accuracy`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              <div className="bg-white rounded-xl p-3 border border-blue-100 text-center">
                <div className="text-xs text-gray-500">Net WPM</div>
                <div className="text-2xl font-black text-blue-700">{netWpm}</div>
              </div>
              <div className="bg-white rounded-xl p-3 border border-blue-100 text-center">
                <div className="text-xs text-gray-500">Gross WPM</div>
                <div className="text-2xl font-black text-gray-800">{grossWpm}</div>
              </div>
              <div className="bg-white rounded-xl p-3 border border-blue-100 text-center">
                <div className="text-xs text-gray-500">Accuracy</div>
                <div className="text-2xl font-black text-emerald-600">{accuracy}%</div>
              </div>
              <div className="bg-white rounded-xl p-3 border border-blue-100 text-center">
                <div className="text-xs text-gray-500">Keystrokes</div>
                <div className="text-2xl font-black text-gray-800">
                  {correctKeystrokes}/{totalKeystrokes}
                </div>
              </div>
            </div>

            <button
              onClick={() => resetSession()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-bold rounded-xl hover:bg-blue-700"
            >
              <RotateCcw className="w-4 h-4" />
              Practice Again
            </button>
          </div>
        )}

        {/* Real Keyboard + Real Hands Display */}
        {showKeyboard && (
          <div className="mb-8">
            <PhysicalKeyboard lang={lang} nextKey={nextKey} pressedCode={pressedCode} />
            <RealHandsGuide activeFinger={nextKey?.finger ?? null} />
          </div>
        )}

        {/* Rich SEO & AI Overview (GEO) Guide */}
        <section className="mt-10 border-t border-gray-200 pt-7 space-y-8 text-gray-700">
          {/* Direct-Answer Blocks for Google AI Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
              <h2 className="text-base font-bold text-gray-900 mb-2">
                Nepali Typing Practice (नेपाली टाइपिंग अभ्यास) Online
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Student Hub&apos;s free <strong>Nepali Typing Practice</strong> works like classic Typeshala directly in your browser. It uses the standard <strong>Nepali Unicode</strong> layout required for Nepal&apos;s <strong>Lok Sewa Aayog</strong>, Kharidar, Nayab Subba, and banking exams, featuring real-time WPM, accuracy %, word drills, full paragraphs, and a 10-finger hand guide.
              </p>
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
              <h2 className="text-base font-bold text-gray-900 mb-2">
                Hindi Typing Practice (हिंदी टाइपिंग) for SSC, UPPSC, UPSC &amp; CPCT
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Switch to <strong>Hindi</strong> above to practice <strong>Mangal Inscript</strong> typing for <strong>SSC CGL DEST (8,000 KDPH), SSC CHSL, UPPSC RO/ARO, UPSC, High Court, and MP CPCT</strong> skill tests. Build speed from 15 to 40+ WPM with Easy, Medium, and Hard government exam passages and instant error tracking.
              </p>
            </div>
          </div>

          {/* Exam Speed Benchmark Table */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">
              Typing Speed Requirements for Nepal &amp; India Government Exams
            </h2>
            <div className="overflow-x-auto border border-gray-200 rounded-2xl">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3">Exam / Organization</th>
                    <th className="px-4 py-3">Language / Layout</th>
                    <th className="px-4 py-3">Required Speed</th>
                    <th className="px-4 py-3">Min Accuracy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  <tr><td className="px-4 py-2.5 font-semibold">Lok Sewa Aayog (Nepal)</td><td className="px-4 py-2.5">Nepali Unicode &amp; English</td><td className="px-4 py-2.5 font-bold text-blue-700">35 – 40 WPM</td><td className="px-4 py-2.5">90%+</td></tr>
                  <tr><td className="px-4 py-2.5 font-semibold">NRB / RBB / NBL Banking (Nepal)</td><td className="px-4 py-2.5">Nepali &amp; English</td><td className="px-4 py-2.5 font-bold text-blue-700">30 – 35 WPM</td><td className="px-4 py-2.5">90%+</td></tr>
                  <tr><td className="px-4 py-2.5 font-semibold">SSC CGL / CHSL (India)</td><td className="px-4 py-2.5">Hindi Inscript / English</td><td className="px-4 py-2.5 font-bold text-emerald-700">30 WPM (Hi) / 35 WPM (En)</td><td className="px-4 py-2.5">93% – 95%</td></tr>
                  <tr><td className="px-4 py-2.5 font-semibold">UPPSC / UPSC / High Court (India)</td><td className="px-4 py-2.5">Hindi Mangal / English</td><td className="px-4 py-2.5 font-bold text-emerald-700">25 – 30 WPM (Hi) / 35 WPM (En)</td><td className="px-4 py-2.5">90%+</td></tr>
                  <tr><td className="px-4 py-2.5 font-semibold">CPCT (Madhya Pradesh)</td><td className="px-4 py-2.5">Hindi Inscript &amp; English</td><td className="px-4 py-2.5 font-bold text-emerald-700">20+ WPM (Hi) / 30+ WPM (En)</td><td className="px-4 py-2.5">90%+</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Home Row Keyboard Quick Reference */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">
              Home Row Finger Placement Chart (Nepali Unicode, Hindi Inscript &amp; English)
            </h2>
            <div className="overflow-x-auto border border-gray-200 rounded-2xl">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-2.5">Finger</th>
                    <th className="px-4 py-2.5">English Key</th>
                    <th className="px-4 py-2.5">Nepali Unicode (नेपाली)</th>
                    <th className="px-4 py-2.5">Hindi Inscript (हिंदी)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  <tr><td className="px-4 py-2 font-medium">Left Pinky</td><td className="px-4 py-2 font-mono font-bold">A</td><td className="px-4 py-2">ा (Shift: आ)</td><td className="px-4 py-2">ो (Shift: ओ)</td></tr>
                  <tr><td className="px-4 py-2 font-medium">Left Ring</td><td className="px-4 py-2 font-mono font-bold">S</td><td className="px-4 py-2">स (Shift: श)</td><td className="px-4 py-2">े (Shift: ए)</td></tr>
                  <tr><td className="px-4 py-2 font-medium">Left Middle</td><td className="px-4 py-2 font-mono font-bold">D</td><td className="px-4 py-2">द (Shift: ध)</td><td className="px-4 py-2">् (Shift: अ)</td></tr>
                  <tr><td className="px-4 py-2 font-medium">Left Index</td><td className="px-4 py-2 font-mono font-bold">F / G</td><td className="px-4 py-2">् / ग (Shift: फ / घ)</td><td className="px-4 py-2">ि / ु (Shift: इ / उ)</td></tr>
                  <tr><td className="px-4 py-2 font-medium">Right Index</td><td className="px-4 py-2 font-mono font-bold">H / J</td><td className="px-4 py-2">ह / ज (Shift: ङ / झ)</td><td className="px-4 py-2">प / र (Shift: फ / ऱ)</td></tr>
                  <tr><td className="px-4 py-2 font-medium">Right Middle</td><td className="px-4 py-2 font-mono font-bold">K</td><td className="px-4 py-2">क (Shift: ख)</td><td className="px-4 py-2">क (Shift: ख)</td></tr>
                  <tr><td className="px-4 py-2 font-medium">Right Ring</td><td className="px-4 py-2 font-mono font-bold">L</td><td className="px-4 py-2">ल (Shift: ळ)</td><td className="px-4 py-2">त (Shift: थ)</td></tr>
                  <tr><td className="px-4 py-2 font-medium">Right Pinky</td><td className="px-4 py-2 font-mono font-bold">;</td><td className="px-4 py-2">ः (Shift: :)</td><td className="px-4 py-2">च (Shift: छ)</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* FAQs */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Frequently Asked Questions</h2>
            <div className="space-y-3">
              {faqSchema.mainEntity.map(q => (
                <div key={q.name} className="bg-white border border-gray-200 rounded-xl p-4">
                  <h3 className="text-sm font-bold text-gray-900 mb-1">{q.name}</h3>
                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{q.acceptedAnswer.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <ToolsFooterLinks currentPath={lang === "hindi" ? "/tools/hindi-typing" : "/tools/nepali-typing"} />
      </div>
    </>
  );
}

export default function NepaliTyping() {
  return <TypingPractice defaultLanguage="nepali" />;
}
