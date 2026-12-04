import { useState, useRef, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "wouter";
import { Camera, Download, Upload, ZoomIn, RotateCcw, Grid } from "lucide-react";
import { ToolsFooterLinks } from "@/components/ToolsFooterLinks";

type PhotoPreset = {
  id: string;
  label: string;
  desc: string;
  widthPx: number;
  heightPx: number;
  mmLabel: string;
};

const PRESETS: PhotoPreset[] = [
  { id: "np_in_35x45", label: "Nepal & India Standard (35×45 mm)", desc: "Lok Sewa, Passport, SSC, UPSC, PAN", widthPx: 413, heightPx: 531, mmLabel: "35 × 45 mm (300 DPI)" },
  { id: "us_2x2", label: "2×2 Inch Visa / OCI (51×51 mm)", desc: "US Visa, Indian OCI, DV Lottery", widthPx: 600, heightPx: 600, mmLabel: "51 × 51 mm (300 DPI)" },
  { id: "np_license", label: "License / ID Card (30×40 mm)", desc: "Driving License, College ID, Admit Card", widthPx: 354, heightPx: 472, mmLabel: "30 × 40 mm (300 DPI)" },
];

const BG_COLORS = [
  { label: "Pure White", value: "#ffffff" },
  { label: "Light Blue", value: "#dbeafe" },
  { label: "Soft Gray", value: "#f3f4f6" },
];

const QUANTITIES = [1, 4, 6, 8, 12] as const;

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What is the standard passport size photo in mm for Nepal and India?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "The official passport, Lok Sewa Aayog (Nepal), SSC, and UPSC (India) photo size is 35×45 mm (3.5×4.5 cm), which equals 413×531 pixels at 300 DPI. For US Visa and Indian OCI, the size is 2×2 inches (51×51 mm / 600×600 px).",
      },
    },
    {
      "@type": "Question",
      name: "How can I make multiple passport size photos on a 4×6 sheet for printing?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Upload your photo, align your face inside the oval guide, select your quantity (4, 6, 8, or 12 copies), and click Download Print Sheet (4×6). You get a high-resolution 300 DPI printable sheet ready for any photo lab or home printer.",
      },
    },
    {
      "@type": "Question",
      name: "Is my photo uploaded to any server?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. All cropping, resizing, and sheet generation happens 100% locally inside your browser using HTML5 Canvas. Your photo never leaves your device.",
      },
    },
  ],
};

const HOWTO_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How to Make a Passport Size Photo Online",
  description: "Create a 35×45 mm or 2×2 inch passport photo and printable 4×6 sheet in seconds.",
  step: [
    { "@type": "HowToStep", name: "Upload Your Portrait", text: "Select any JPG, PNG, or WebP photo from your phone or computer." },
    { "@type": "HowToStep", name: "Pick Country & Size Preset", text: "Choose Nepal & India 35×45 mm (Lok Sewa, Passport, SSC, UPSC) or 2×2 inch (US Visa, OCI)." },
    { "@type": "HowToStep", name: "Adjust Crop & Quantity", text: "Zoom and center your face, pick a background color, and choose 1 to 12 photos per sheet." },
    { "@type": "HowToStep", name: "Download 300 DPI Image", text: "Download a single high-resolution photo or a ready-to-print 4×6 inch sheet." },
  ],
};

const WEBAPP_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Passport Size Photo Maker Online Free",
  applicationCategory: "PhotographyApplication",
  operatingSystem: "Web Browser",
  url: "https://www.studenthubnp.com/tools/passport-photo-maker",
  description: "Free 300 DPI Passport Size Photo Maker for Nepal (Lok Sewa, Passport) and India (SSC, UPSC, Passport). Crop to 35×45 mm or 2×2 inch and export 4×6 print sheets.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "35×45 mm (413×531 px) Nepal & India Passport / Lok Sewa / SSC / UPSC size",
    "2×2 inch (600×600 px) US Visa & OCI size",
    "Multi-photo 4×6 inch print sheet (4, 6, 8, or 12 copies)",
    "100% private client-side processing in browser",
  ],
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.studenthubnp.com" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.studenthubnp.com/tools" },
    { "@type": "ListItem", position: 3, name: "Passport Photo Maker", item: "https://www.studenthubnp.com/tools/passport-photo-maker" },
  ],
};

export default function PassportPhotoMaker() {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<string>("np_in_35x45");
  const [bgColor, setBgColor] = useState<string>("#ffffff");
  const [zoom, setZoom] = useState<number>(1.0);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [quantity, setQuantity] = useState<(typeof QUANTITIES)[number]>(6);
  const [format, setFormat] = useState<"image/jpeg" | "image/png">("image/jpeg");

  const imgRef = useRef<HTMLImageElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const preset = PRESETS.find(p => p.id === presetId) ?? PRESETS[0];

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        setImageSrc(url);
        setZoom(1.0);
        setOffsetX(0);
        setOffsetY(0);
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  // Draw single passport photo onto a target canvas
  const drawSinglePhoto = (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = preset.widthPx;
    canvas.height = preset.heightPx;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const img = imgRef.current;
    if (!img) return;

    const baseScale = Math.max(canvas.width / img.width, canvas.height / img.height);
    const scale = baseScale * zoom;
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = (canvas.width - drawW) / 2 + offsetX;
    const dy = (canvas.height - drawH) / 2 + offsetY;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  };

  useEffect(() => {
    if (previewCanvasRef.current) {
      drawSinglePhoto(previewCanvasRef.current);
    }
  });

  const downloadSingle = () => {
    if (!imgRef.current) return;
    const c = document.createElement("canvas");
    drawSinglePhoto(c);
    const ext = format === "image/png" ? "png" : "jpg";
    const link = document.createElement("a");
    link.download = `passport-photo-${preset.id}.${ext}`;
    link.href = c.toDataURL(format, 0.96);
    link.click();
  };

  const downloadSheet = () => {
    if (!imgRef.current) return;
    const single = document.createElement("canvas");
    drawSinglePhoto(single);

    // 4x6 inch sheet @ 300 DPI (landscape 1800 x 1200)
    const sheet = document.createElement("canvas");
    sheet.width = 1800;
    sheet.height = 1200;
    const ctx = sheet.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sheet.width, sheet.height);

    const cols = quantity <= 4 ? 4 : quantity <= 8 ? 4 : 4;
    const rows = Math.ceil(quantity / cols);
    const gap = 28;
    const totalW = cols * preset.widthPx + (cols - 1) * gap;
    const totalH = rows * preset.heightPx + (rows - 1) * gap;

    // Scale down slightly if 12 photos exceed 1200px height
    const fitScale = Math.min(1, (sheet.width - 80) / totalW, (sheet.height - 80) / totalH);
    const cellW = preset.widthPx * fitScale;
    const cellH = preset.heightPx * fitScale;
    const startX = (sheet.width - (cols * cellW + (cols - 1) * gap * fitScale)) / 2;
    const startY = (sheet.height - (rows * cellH + (rows - 1) * gap * fitScale)) / 2;

    let drawn = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (drawn >= quantity) break;
        const x = startX + c * (cellW + gap * fitScale);
        const y = startY + r * (cellH + gap * fitScale);
        ctx.drawImage(single, x, y, cellW, cellH);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cellW, cellH);
        drawn++;
      }
    }

    const ext = format === "image/png" ? "png" : "jpg";
    const link = document.createElement("a");
    link.download = `passport-sheet-${quantity}x-${preset.id}.${ext}`;
    link.href = sheet.toDataURL(format, 0.96);
    link.click();
  };

  return (
    <>
      <Helmet>
        <title>Passport Size Photo Maker Online Free — Nepal &amp; India (35×45 mm)</title>
        <meta
          name="description"
          content="Free Passport Size Photo Maker for Nepal (Lok Sewa, MRP) &amp; India (SSC, UPSC, Passport). Upload a photo, crop to 35×45 mm or 2×2 inch, pick quantity (4–12) &amp; download."
        />
        <meta
          name="keywords"
          content="passport size photo maker, passport size photo maker online free, lok sewa photo size nepal, 35x45mm photo maker, ssc upsc passport photo maker india, 4x6 passport photo sheet maker, online passport photo crop"
        />
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content="Passport Size Photo Maker Online Free — Nepal &amp; India (35×45 mm)" />
        <meta property="og:description" content="Create official 35×45 mm or 2×2 inch passport photos for Lok Sewa, Passport, SSC &amp; UPSC. Choose 1–12 copies and download 300 DPI PNG/JPG." />
        <meta property="og:url" content="https://www.studenthubnp.com/tools/passport-photo-maker" />
        <meta property="og:image" content="https://www.studenthubnp.com/opengraph.jpg" />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="canonical" href="https://www.studenthubnp.com/tools/passport-photo-maker" />
        <script type="application/ld+json">{JSON.stringify(FAQ_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(HOWTO_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(WEBAPP_SCHEMA)}</script>
        <script type="application/ld+json">{JSON.stringify(BREADCRUMB_SCHEMA)}</script>
      </Helmet>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-5">
          <Link href="/" className="hover:text-blue-600">Home</Link>
          <span>/</span>
          <Link href="/tools" className="hover:text-blue-600">Tools</Link>
          <span>/</span>
          <span className="text-gray-700 font-medium">Passport Photo Maker</span>
        </nav>

        <div className="mb-6">
          <div className="inline-flex items-center gap-2 bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full mb-3">
            <Camera className="w-3.5 h-3.5" />
            300 DPI Print-Ready · 100% Private in Browser
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Passport Size Photo Maker Online Free
          </h1>
          <p className="text-sm text-gray-600 mt-1.5">
            Create official 35×45 mm or 2×2 inch passport photos for Lok Sewa, Passport, SSC, UPSC, and Visa forms. Choose your quantity and download in seconds.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Controls */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 shadow-xs">
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-blue-300 bg-blue-50/40 hover:bg-blue-50 rounded-2xl p-5 cursor-pointer transition-colors">
              <Upload className="w-6 h-6 text-blue-600 mb-1.5" />
              <span className="text-sm font-bold text-blue-700">
                {imageSrc ? "Change Photo" : "Upload Portrait Photo"}
              </span>
              <span className="text-xs text-gray-500 mt-0.5">JPG, PNG, or WebP</span>
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>

            <div>
              <label className="text-xs font-bold text-gray-600 block mb-1.5">Photo Size Preset</label>
              <div className="space-y-1.5">
                {PRESETS.map(p => (
                  <button
                    key={p.id}
                    onClick={() => setPresetId(p.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-all ${
                      presetId === p.id
                        ? "bg-blue-50 border-blue-500 text-blue-900"
                        : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    <div className="font-bold">{p.label}</div>
                    <div className="text-[11px] text-gray-500">{p.desc} · {p.mmLabel}</div>
                  </button>
                ))}
              </div>
            </div>

            {imageSrc && (
              <>
                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-gray-600 mb-1">
                    <span className="inline-flex items-center gap-1"><ZoomIn className="w-3.5 h-3.5" /> Zoom</span>
                    <span>{zoom.toFixed(2)}×</span>
                  </div>
                  <input type="range" min="0.8" max="2.5" step="0.05" value={zoom} onChange={e => setZoom(parseFloat(e.target.value))} className="w-full" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-gray-600 block mb-1">Move Left / Right</label>
                    <input type="range" min="-150" max="150" value={offsetX} onChange={e => setOffsetX(parseInt(e.target.value, 10))} className="w-full" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-600 block mb-1">Move Up / Down</label>
                    <input type="range" min="-150" max="150" value={offsetY} onChange={e => setOffsetY(parseInt(e.target.value, 10))} className="w-full" />
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-600 block mb-1.5">Background Fill</label>
                <div className="flex gap-1.5">
                  {BG_COLORS.map(c => (
                    <button
                      key={c.value}
                      onClick={() => setBgColor(c.value)}
                      className={`w-8 h-8 rounded-lg border-2 ${bgColor === c.value ? "border-blue-600 scale-105" : "border-gray-300"}`}
                      style={{ backgroundColor: c.value }}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-600 block mb-1.5">File Format</label>
                <div className="flex gap-1.5">
                  <button onClick={() => setFormat("image/jpeg")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${format === "image/jpeg" ? "bg-gray-900 text-white border-gray-900" : "bg-gray-50 text-gray-700 border-gray-200"}`}>JPG</button>
                  <button onClick={() => setFormat("image/png")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${format === "image/png" ? "bg-gray-900 text-white border-gray-900" : "bg-gray-50 text-gray-700 border-gray-200"}`}>PNG</button>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-600 block mb-1.5">Print Sheet Quantity (4×6 inch)</label>
              <div className="flex gap-1.5 flex-wrap">
                {QUANTITIES.map(q => (
                  <button
                    key={q}
                    onClick={() => setQuantity(q)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      quantity === q ? "bg-blue-600 text-white border-blue-600" : "bg-gray-50 text-gray-700 border-gray-200"
                    }`}
                  >
                    {q} {q === 1 ? "Photo" : "Photos"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Preview & Downloads */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col items-center shadow-xs">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">
              Live Preview ({preset.mmLabel})
            </span>
            <div className="relative border-2 border-gray-200 rounded-xl overflow-hidden bg-gray-50 mb-4">
              <canvas
                ref={previewCanvasRef}
                className="max-w-[220px] h-auto block"
              />
              {!imageSrc && (
                <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-400 font-medium p-4 text-center">
                  Upload a photo to preview
                </div>
              )}
            </div>

            <div className="w-full space-y-2.5">
              <button
                onClick={downloadSingle}
                disabled={!imageSrc}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-40"
              >
                <Download className="w-4 h-4" />
                Download Single Photo
              </button>
              <button
                onClick={downloadSheet}
                disabled={!imageSrc}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gray-900 text-white text-sm font-bold hover:bg-gray-800 disabled:opacity-40"
              >
                <Grid className="w-4 h-4" />
                Download {quantity}-Photo Print Sheet (4×6&quot;)
              </button>
              {imageSrc && (
                <button
                  onClick={() => { setZoom(1); setOffsetX(0); setOffsetY(0); }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-gray-500 hover:text-gray-800"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Crop Position
                </button>
              )}
            </div>
          </div>
        </div>

        {/* SEO Guide & FAQs */}
        <section className="mt-10 space-y-6 text-gray-700">
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
            <h2 className="text-base font-bold text-gray-900 mb-2">
              Official Passport &amp; Exam Photo Size Guide (Nepal &amp; India)
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              For Nepal Passports (MRP/e-Passport), Lok Sewa Aayog forms, Indian Passports, SSC, and UPSC applications, the standard photo dimension is <strong>35×45 mm</strong> (413×531 pixels at 300 DPI) against a plain white or light background. For US Visas and Indian OCI applications, select the <strong>2×2 inch (51×51 mm)</strong> preset above.
            </p>
          </div>
          <div className="space-y-3">
            {FAQ_SCHEMA.mainEntity.map(q => (
              <div key={q.name} className="bg-white border border-gray-200 rounded-xl p-4">
                <h3 className="text-sm font-bold text-gray-900 mb-1">{q.name}</h3>
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{q.acceptedAnswer.text}</p>
              </div>
            ))}
          </div>
        </section>

        <ToolsFooterLinks currentPath="/tools/passport-photo-maker" />
      </div>
    </>
  );
}
