import { useState, useEffect } from "react";
import { collection, getDocs, addDoc, deleteDoc, updateDoc, doc, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { toSlug } from "@/lib/slugs";
import { triggerSitemapUpdate } from "@/lib/sitemapUpdate";
import { toast } from "@/hooks/use-toast";
import { Plus, Trash2, Pencil, ExternalLink } from "lucide-react";
import type { FireBlog } from "@/pages/Blog";

const CATEGORIES = [
  "Study Guides",
  "NEB & SEE",
  "Lok Sewa & Exams",
  "Global Study",
  "Tech & Tools",
];

export function ManageBlogs() {
  const [blogs, setBlogs] = useState<FireBlog[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [author, setAuthor] = useState("Student Hub Team");
  const [saving, setSaving] = useState(false);

  const loadBlogs = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, "blogs"), orderBy("createdAt", "desc")));
      setBlogs(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<FireBlog, "id">) })));
    } catch {
      const snap = await getDocs(collection(db, "blogs"));
      setBlogs(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<FireBlog, "id">) })));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBlogs();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setSlug("");
    setCategory(CATEGORIES[0]);
    setExcerpt("");
    setContent("");
    setCoverImage("");
    setAuthor("Student Hub Team");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    const finalSlug = (slug.trim() || toSlug(title)).slice(0, 180);
    const payload = {
      title: title.trim(),
      slug: finalSlug,
      category,
      excerpt: excerpt.trim() || content.replace(/<[^>]+>/g, " ").trim().slice(0, 155),
      content: content.trim(),
      coverImage: coverImage.trim(),
      author: author.trim() || "Student Hub Team",
      createdAt: new Date().toISOString(),
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, "blogs", editingId), payload);
        toast({ title: "Blog updated", description: "Sitemap refresh queued automatically." });
      } else {
        await addDoc(collection(db, "blogs"), payload);
        toast({ title: "Blog published", description: "Added to /blog and queued sitemap update." });
      }
      triggerSitemapUpdate("blog");
      resetForm();
      await loadBlogs();
    } catch (err: unknown) {
      toast({
        title: "Failed to save blog",
        description: err instanceof Error ? err.message : "Permission error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (b: FireBlog) => {
    setEditingId(b.id);
    setTitle(b.title);
    setSlug(b.slug);
    setCategory(b.category);
    setExcerpt(b.excerpt);
    setContent(b.content);
    setCoverImage(b.coverImage ?? "");
    setAuthor(b.author ?? "Student Hub Team");
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this blog post?")) return;
    await deleteDoc(doc(db, "blogs", id));
    triggerSitemapUpdate("blog_delete");
    toast({ title: "Blog deleted" });
    await loadBlogs();
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Manage Blogs</h1>
        <p className="text-sm text-gray-500">
          Publish categorized articles directly to /blog and update sitemap.xml automatically.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-600 block mb-1">Blog Title *</label>
            <input
              required
              value={title}
              onChange={e => {
                setTitle(e.target.value);
                if (!editingId) setSlug(toSlug(e.target.value));
              }}
              placeholder="e.g. How to Score 3.8+ GPA in NEB Class 12"
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-600 block mb-1">URL Slug *</label>
            <input
              required
              value={slug}
              onChange={e => setSlug(toSlug(e.target.value))}
              placeholder="how-to-score-3-8-gpa-neb-class-12"
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-600 block mb-1">Category *</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white"
            >
              {CATEGORIES.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-gray-600 block mb-1">Author</label>
            <input
              value={author}
              onChange={e => setAuthor(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-600 block mb-1">Cover Image URL (optional)</label>
            <input
              value={coverImage}
              onChange={e => setCoverImage(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-gray-600 block mb-1">Short Meta Excerpt (150 chars)</label>
          <input
            value={excerpt}
            onChange={e => setExcerpt(e.target.value)}
            placeholder="Brief SEO summary shown on Google and the /blog card..."
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-gray-600 block mb-1">Article Content (Plain text or HTML) *</label>
          <textarea
            required
            rows={10}
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="Write your full article here..."
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-sans"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 text-white text-sm font-bold hover:bg-purple-700 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {saving ? "Saving..." : editingId ? "Update Blog Post" : "Publish Blog Post"}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-gray-500 hover:text-gray-800">
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
        <h2 className="text-base font-bold text-gray-900 mb-3">Published Blogs ({blogs.length})</h2>
        {loading ? (
          <p className="text-xs text-gray-500">Loading blogs...</p>
        ) : blogs.length === 0 ? (
          <p className="text-xs text-gray-500">No blog posts yet.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {blogs.map(b => (
              <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      {b.category}
                    </span>
                    <span className="text-sm font-bold text-gray-900 truncate">{b.title}</span>
                  </div>
                  <div className="text-xs text-gray-400 font-mono truncate">/blog/{b.slug}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a href={`/blog/${b.slug}`} target="_blank" rel="noreferrer" className="p-1.5 text-gray-400 hover:text-blue-600" title="View">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button onClick={() => handleEdit(b)} className="p-1.5 text-gray-400 hover:text-purple-600" title="Edit">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(b.id)} className="p-1.5 text-gray-400 hover:text-rose-600" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
