import { Link } from "wouter";

const LINKS = [
  { href: "/tools/gpa-calculator", label: "GPA Calculator Nepal (Class 10, 11, 12)" },
  { href: "/tools/attendance-calculator", label: "Attendance & Bunk Calculator (Global)" },
  { href: "/tools/nepali-typing", label: "Nepali Typing Practice (Typeshala)" },
  { href: "/tools/hindi-typing", label: "Hindi Typing Practice (SSC / UPPSC)" },
  { href: "/tools/passport-photo-maker", label: "Passport Size Photo Maker" },
  { href: "/tools/signature-generator", label: "Digital Signature Generator" },
  { href: "/pomodoro", label: "Pomodoro Study Timer" },
  { href: "/blog", label: "Study Guides & Blog" },
];

export function ToolsFooterLinks({ currentPath }: { currentPath: string }) {
  return (
    <nav
      aria-label="More free student tools"
      className="mt-10 pt-6 border-t border-gray-200"
    >
      <h2 className="text-sm font-bold text-gray-900 mb-3">More Free Online Tools</h2>
      <div className="flex flex-wrap gap-2">
        {LINKS.filter(l => l.href !== currentPath).map(l => (
          <Link
            key={l.href}
            href={l.href}
            className="text-xs font-semibold px-3 py-1.5 rounded-full bg-gray-100 text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
          >
            {l.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
