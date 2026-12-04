import { useState, useRef, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "wouter";
import { PenTool, Undo2, Trash2, CheckCircle2, Download, Type } from "lucide-react";
import { ToolsFooterLinks } from "@/components/ToolsFooterLinks";

type Mode = "draw" | "type";

const PEN_COLORS = [
  { label: "Black Ink", value: "#111827" },
  { label: "Royal Blue", value: "#1d4ed8" },
  { label: "Dark Navy", value: "#1e293b" },
];

const CURSIVE_FONTS = [
  { label: "Classic Script", family: "'Brush Script MT', 'Segoe Script', cursive" },
  { label: "Elegant", family: "Georgia, 'Times New Roman', serif" },
  { label: "Modern Flow", family: "'Lucida Handwriting', cursive" },
];

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How do I create a transparent PNG digital signature online?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Draw your signature on the pad (or type your name in cursive), click Confirm Signature, and choose Download Transparent PNG. It automatically trims extra whitespace and exports a crisp high-resolution PNG ready for PDFs and forms.",
      },
    },
    {
      "@type": "Question",
      name: "Can I use this signature for Lok Sewa, SSC, UPSC, and government forms?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. After confirming your signature, you can download either a Transparent PNG for PDFs/Word documents or a White Background JPG/PNG suitable for Lok Sewa, SSC, UPSC, and university online application portals.",
      },
    },
  ],
};

const HOWTO_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How to Create a Digital Signature Online",
  description: "Draw or type a clean digital signature and download as transparent PNG or white JPG.",
  step: [
    { "@type": "HowToStep", name: "Draw or Type Signature", text: "Use Draw mode with mouse/touch/stylus or switch to Type mode and pick a cursive style." },
    { "@type": "HowToStep", name: "Refine with Undo & Color", text: "Choose black or blue ink, adjust pen thickness, and use Undo or Clear if needed." },
    { "@type": "HowToStep", name: "Confirm Signature", text: "Click Confirm Signature to auto-crop extra whitespace and inspect the clean preview." },
    { "@type": "HowToStep", name: "Download PNG or JPG", text: "Download a Transparent PNG for PDFs or White JPG for Lok Sewa, SSC, and UPSC portals." },
  ],
};

const WEBAPP_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Digital Signature Generator Online Free",
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Web Browser",
  url: "https://www.studenthubnp.com/tools/signature-generator",
  description: "Free online Digital Signature Generator. Draw or type your signature, undo or clear anytime, confirm preview, and export transparent PNG or white JPG.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "Smooth touch & mouse signature pad with Undo and Clear",
    "Type-to-signature cursive generator",
    "Auto-crop whitespace on confirmation",
    "Transparent PNG & White JPG downloads",
  ],
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.studenthubnp.com" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.studenthubnp.com/tools" },
    { "@type": "ListItem", position: 3, name: "Digital Signature Generator", item: "https://www.studenthubnp.com/tools/signature-generator" },
  ],
};

export default function SignatureGenerator() {
  const [mode, setMode] = useState<Mode>("draw");
  const [color, setColor] = useState("#111827");
  const [thickness, setThickness] = useState(3);
  const [typedName, setTypedName] = useState("Siddhant");
  const [fontIdx, setFontIdx] = useState(0);
  const [confirmedUrl, setConfirmedUrl] = useState<string | null>(null);
  const [hasStrokes, setHasStrokes] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const historyRef = useRef<ImageData[]>([]);

  // Initialize high-DPI canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 720;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    }
  }, []);

  // Re-render typed signature when in type mode
  useEffect(() => {
    if (mode !== "type") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!typedName.trim()) {
      setHasStrokes(false);
      return;
    }
    ctx.fillStyle = color;
    ctx.font = `italic 64px ${CURSIVE_FONTS[fontIdx].family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(typedName, canvas.width / 2, canvas.height / 2);
    setHasStrokes(true);
    setConfirmedUrl(null);
  }, [mode, typedName, fontIdx, color]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== "draw") return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (historyRef.current.length > 30) historyRef.current.shift();

    drawingRef.current = true;
    const { x, y } = getPos(e);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
    setHasStrokes(true);
    setConfirmedUrl(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || mode !== "draw") return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || historyRef.current.length === 0) return;
    const prev = historyRef.current.pop()!;
    ctx.putImageData(prev, 0, 0);
    setConfirmedUrl(null);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [];
    setHasStrokes(false);
    setConfirmedUrl(null);
    if (mode === "type") setTypedName("");
  };

  // Auto-trim transparent padding around signature and confirm
  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = canvas;
    const data = ctx.getImageData(0, 0, width, height).data;

    let minX = width, minY = height, maxX = 0, maxY = 0;
    let found = false;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 10) {
          found = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (!found) return;

    const pad = 24;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(width - sx, maxX - minX + pad * 2);
    const sh = Math.min(height - sy, maxY - minY + pad * 2);

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    out.getContext("2d")?.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    setConfirmedUrl(out.toDataURL("image/png"));
  };

  const downloadSignature = (bg: "transparent" | "white", ext: "png" | "jpg") => {
    if (!confirmedUrl) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d")!;
      if (bg === "white" || ext === "jpg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, c.width, c.height);
      }
      ctx.drawImage(img, 0, 0);
      const link = document.createElement("a");
      link.download = `digital-signature.${ext}`;
      link.href = c.toDataURL(ext === "jpg" ? "image/jpeg" : "image/png", 0.96);
      link.click();
    };
    img.src = confirmedUrl;
  };

  return (
    <>
      <Helmet>
        <title>Digital Signature Generator Online Free — Draw &amp; Download PNG</title>
        <meta
          name="description"
          content="Free Online Digital Signature Generator. Draw or type your signature, undo or clear anytime, confirm preview, and download crisp transparent PNG or white JPG instantly."
        />
        <meta
          name="keywords"
          content="digital signature generator, online signature maker free, draw signature online, transparent png signature maker, electronic signature creator, signature generator for pdf, ssc upsc signature maker, lok sewa digital signature"
        />
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content="Digital Signature Generator Online Free — Draw &amp; Download PNG" />
        <meta property="og:description" content="Draw or type your signature online, confirm the clean cropped preview, and download transparent PNG or white JPG instantly." />
        <meta property="og:url" content="https://www.studenthubnp.com/tools/signature-generator" />
        <meta property="og:image" content="https://www.studenthubnp.com/opengraph.jpg" />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="canonical" href="https://www.studenthubnp.com/tools/signature-generator" />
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
          <span className="text-gray-700 font-medium">Digital Signature Generator</span>
        </nav>

        <div className="mb-6">
          <div className="inline-flex items-center gap-2 bg-purple-50 text-purple-700 text-xs font-bold px-3 py-1 rounded-full mb-3">
            <PenTool className="w-3.5 h-3.5" />
            Transparent PNG &amp; Print JPG · Instant Download
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Digital Signature Generator Online Free
          </h1>
          <p className="text-sm text-gray-600 mt-1.5">
            Draw or type your signature below, confirm the clean cropped preview, and download as a transparent PNG or white-background JPG.
          </p>
        </div>

        {/* Toolbar */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 mb-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex bg-gray-100 p-1 rounded-xl gap-1">
              <button
                onClick={() => { setMode("draw"); handleClear(); }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${mode === "draw" ? "bg-white text-gray-900 shadow-xs" : "text-gray-600"}`}
              >
                <PenTool className="w-3.5 h-3.5" /> Draw
              </button>
              <button
                onClick={() => setMode("type")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${mode === "type" ? "bg-white text-gray-900 shadow-xs" : "text-gray-600"}`}
              >
                <Type className="w-3.5 h-3.5" /> Type
              </button>
            </div>

            <div className="flex items-center gap-2">
              {PEN_COLORS.map(c => (
                <button
                  key={c.value}
                  onClick={() => setColor(c.value)}
                  className={`w-6 h-6 rounded-full border-2 ${color === c.value ? "border-blue-500 scale-110" : "border-gray-300"}`}
                  style={{ backgroundColor: c.value }}
                  title={c.label}
                />
              ))}
              {mode === "draw" && (
                <input
                  type="range"
                  min="1"
                  max="7"
                  value={thickness}
                  onChange={e => setThickness(parseInt(e.target.value, 10))}
                  className="w-20 ml-2"
                  title="Pen thickness"
                />
              )}
            </div>
          </div>

          {mode === "type" && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
              <input
                value={typedName}
                onChange={e => setTypedName(e.target.value)}
                placeholder="Type your name..."
                className="flex-1 min-w-[180px] px-3 py-2 border border-gray-200 rounded-xl text-sm font-semibold"
              />
              <div className="flex gap-1.5">
                {CURSIVE_FONTS.map((f, i) => (
                  <button
                    key={f.label}
                    onClick={() => setFontIdx(i)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${fontIdx === i ? "bg-blue-600 text-white border-blue-600" : "bg-gray-50 text-gray-700 border-gray-200"}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Drawing Pad */}
        <div className="bg-white border-2 border-gray-200 rounded-2xl overflow-hidden mb-4 shadow-xs">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="w-full h-52 sm:h-60 touch-none cursor-crosshair bg-white block"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <div className="flex gap-2">
            {mode === "draw" && (
              <button
                onClick={handleUndo}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50"
              >
                <Undo2 className="w-3.5 h-3.5" /> Undo
              </button>
            )}
            <button
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
          <button
            onClick={handleConfirm}
            disabled={!hasStrokes}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-40"
          >
            <CheckCircle2 className="w-4 h-4" />
            Confirm Signature
          </button>
        </div>

        {/* Confirmed Preview & Downloads */}
        {confirmedUrl && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 mb-8">
            <div className="text-xs font-bold text-emerald-800 uppercase tracking-wide mb-3">
              Confirmed Signature Ready to Download
            </div>
            <div className="bg-white border border-emerald-100 rounded-xl p-4 flex items-center justify-center mb-4">
              <img src={confirmedUrl} alt="Confirmed digital signature" className="max-h-28 object-contain" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={() => downloadSignature("transparent", "png")}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700"
              >
                <Download className="w-4 h-4" />
                Download Transparent PNG
              </button>
              <button
                onClick={() => downloadSignature("white", "jpg")}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gray-900 text-white text-sm font-bold hover:bg-gray-800"
              >
                <Download className="w-4 h-4" />
                Download White JPG (Forms)
              </button>
            </div>
          </div>
        )}

        {/* SEO & FAQ Section */}
        <section className="mt-8 space-y-4 text-gray-700">
          {FAQ_SCHEMA.mainEntity.map(q => (
            <div key={q.name} className="bg-white border border-gray-200 rounded-xl p-4">
              <h2 className="text-sm font-bold text-gray-900 mb-1">{q.name}</h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{q.acceptedAnswer.text}</p>
            </div>
          ))}
        </section>

        <ToolsFooterLinks currentPath="/tools/signature-generator" />
      </div>
    </>
  );
}
