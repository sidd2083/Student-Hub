import { useState, useEffect, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "wouter";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { BookOpen, Search, Clock, ArrowRight, Tag } from "lucide-react";

export interface FireBlog {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string;
  coverImage?: string;
  author?: string;
  createdAt: string;
}

const CATEGORIES = [
  "All",
  "Study Guides",
  "NEB & SEE",
  "Lok Sewa & Exams",
  "Global Study",
  "Tech & Tools",
];

function estimateReadTime(text: string): number {
  const words = text.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export default function Blog() {
  const [blogs, setBlogs] = useState<FireBlog[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const snap = await getDocs(query(collection(db, "blogs"), orderBy("createdAt", "desc")));
        setBlogs(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<FireBlog, "id">) })));
      } catch {
        // Fallback without orderBy if index/field missing
        try {
          const snap = await getDocs(collection(db, "blogs"));
          setBlogs(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<FireBlog, "id">) })));
        } catch {}
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    return blogs.filter(b => {
      const catOk = category === "All" || b.category.toLowerCase() === category.toLowerCase();
      const q = search.trim().toLowerCase();
      const qOk =
        !q ||
        b.title.toLowerCase().includes(q) ||
        (b.excerpt ?? "").toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [blogs, category, search]);

  return (
    <>
      <Helmet>
        <title>Blog — Study Guides, Exam Tips &amp; Student Resources | Student Hub</title>
        <meta
          name="description"
          content="Read practical study guides, NEB &amp; SEE exam tips, Lok Sewa typing strategies, attendance rules, and student productivity articles on Student Hub."
        />
        <link rel="canonical" href="https://www.studenthubnp.com/blog" />
      </Helmet>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-7">
          <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 text-xs font-bold px-3 py-1 rounded-full mb-3">
            <BookOpen className="w-3.5 h-3.5" />
            Student Hub Blog
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Study Guides, Exam Tips &amp; Articles
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Helpful guides for NEB, SEE, Lok Sewa, SSC, UPPSC, and university students worldwide.
          </p>
        </div>

        {/* Search & Category Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-1.5 flex-wrap">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                  category === cat
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search articles..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-44 bg-gray-100 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-gray-50 border border-dashed border-gray-300 rounded-2xl p-10 text-center">
            <BookOpen className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-gray-700">No blog posts found in this category yet.</p>
            <p className="text-xs text-gray-500 mt-1">Check back soon or explore our free student tools.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map(post => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-md hover:border-blue-200 transition-all flex flex-col"
              >
                {post.coverImage && (
                  <img
                    src={post.coverImage}
                    alt={post.title}
                    className="w-full h-44 object-cover"
                    loading="lazy"
                  />
                )}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      <Tag className="w-3 h-3" />
                      {post.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-gray-400">
                      <Clock className="w-3 h-3" />
                      {estimateReadTime(post.content)} min read
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-gray-900 group-hover:text-blue-600 transition-colors mb-2 line-clamp-2">
                    {post.title}
                  </h2>
                  <p className="text-xs text-gray-600 line-clamp-3 mb-4 flex-1">
                    {post.excerpt || post.content.replace(/<[^>]+>/g, " ").slice(0, 140)}
                  </p>
                  <div className="flex items-center justify-between text-xs text-gray-400 pt-3 border-t border-gray-100">
                    <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ""}</span>
                    <span className="inline-flex items-center gap-1 font-bold text-blue-600">
                      Read Article <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
