import { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useRoute } from "wouter";
import { collection, getDocs, query, where, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ArrowLeft, Calendar, Clock, Tag, User } from "lucide-react";
import type { FireBlog } from "./Blog";

export default function BlogPost() {
  const [, params] = useRoute("/blog/:slug");
  const slug = params?.slug ?? "";

  const [post, setPost] = useState<FireBlog | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const snap = await getDocs(query(collection(db, "blogs"), where("slug", "==", slug), limit(1)));
        if (!snap.empty) {
          const d = snap.docs[0];
          setPost({ id: d.id, ...(d.data() as Omit<FireBlog, "id">) });
        }
      } catch {}
      setLoading(false);
    })();
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-4">
        <div className="h-8 w-2/3 bg-gray-100 rounded-xl animate-pulse" />
        <div className="h-64 bg-gray-100 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Article Not Found</h1>
        <p className="text-sm text-gray-500 mb-6">This blog post may have been moved or removed.</p>
        <Link href="/blog" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold">
          <ArrowLeft className="w-4 h-4" /> Back to Blog
        </Link>
      </div>
    );
  }

  const words = post.content.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  const readMins = Math.max(1, Math.ceil(words / 200));
  const canonical = `https://www.studenthubnp.com/blog/${post.slug}`;
  const isHtml = /<[a-z][\s\S]*>/i.test(post.content);

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt || post.title,
    url: canonical,
    datePublished: post.createdAt,
    author: { "@type": "Person", name: post.author || "Student Hub Team" },
    publisher: { "@type": "Organization", name: "Student Hub Nepal", url: "https://www.studenthubnp.com" },
    articleSection: post.category,
  };

  return (
    <>
      <Helmet>
        <title>{post.title} | Student Hub Blog</title>
        <meta name="description" content={post.excerpt || post.title} />
        <link rel="canonical" href={canonical} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={post.title} />
        <meta property="og:description" content={post.excerpt || post.title} />
        <meta property="og:url" content={canonical} />
        {post.coverImage && <meta property="og:image" content={post.coverImage} />}
        <script type="application/ld+json">{JSON.stringify(articleSchema)}</script>
      </Helmet>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-blue-600 mb-5">
          <ArrowLeft className="w-3.5 h-3.5" /> All Blog Articles
        </Link>

        <div className="mb-6">
          <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700 mb-3">
            <Tag className="w-3 h-3" /> {post.category}
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-gray-900 leading-tight mb-3">
            {post.title}
          </h1>
          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1"><User className="w-3.5 h-3.5" /> {post.author || "Student Hub Team"}</span>
            {post.createdAt && (
              <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {new Date(post.createdAt).toLocaleDateString()}</span>
            )}
            <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {readMins} min read</span>
          </div>
        </div>

        {post.coverImage && (
          <img
            src={post.coverImage}
            alt={post.title}
            className="w-full max-h-80 object-cover rounded-2xl mb-6 border border-gray-100"
          />
        )}

        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 prose prose-gray max-w-none text-sm sm:text-base leading-relaxed">
          {isHtml ? (
            <div dangerouslySetInnerHTML={{ __html: post.content }} />
          ) : (
            post.content.split(/\n\n+/).map((para, i) => (
              <p key={i} className="mb-4 text-gray-700 whitespace-pre-line">
                {para}
              </p>
            ))
          )}
        </div>
      </article>
    </>
  );
}
