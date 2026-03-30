"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import WordpressPushButton from "@/app/components/WordpressPushButton";

const RichTextEditor = dynamic(() => import("@/app/components/RichTextEditor"), {
  ssr: false,
});

export default function EditArticlePage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [title, setTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editorMode, setEditorMode] = useState<"visual" | "html">("visual");

  useEffect(() => {
    if (!slug) return;
    fetch(`/api/articles/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Makale bulunamadı");
        return res.json();
      })
      .then((data) => {
        const pub = data.publisher_output as Record<string, unknown> | undefined;
        const seo = data.seo_output as Record<string, unknown> | undefined;
        const writer = data.writer_output as Record<string, unknown> | undefined;

        setTitle(
          (pub?.title as string) ??
            (seo?.title as string) ??
            (writer?.slug as string) ??
            data.slug ??
            ""
        );
        setMetaDescription(
          (pub?.metaDescription as string) ?? (seo?.metaDescription as string) ?? ""
        );
        setExcerpt((pub?.excerpt as string) ?? "");
        setContent(
          (pub?.html as string) ??
            (pub?.finalContent as string) ??
            (writer?.content as string) ??
            ""
        );
        setEditSlug(data.slug ?? slug);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          metaDescription,
          excerpt: excerpt || undefined,
          content,
          slug: editSlug !== slug ? editSlug : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Kaydetme başarısız");

      setSuccess(true);
      if (data.slug && data.slug !== slug) {
        router.replace(`/dashboard/outputs/${data.slug}/edit`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydetme başarısız");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-gray-500">Yükleniyor...</div>
    );
  }

  if (error && !title && !content) {
    return (
      <div className="space-y-4">
        <p className="text-red-600 dark:text-red-400">{error}</p>
        <Link
          href="/dashboard/outputs"
          className="text-blue-600 dark:text-blue-400 hover:underline"
        >
          ← Outputs listesine dön
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Makale Düzenle</h1>
        <div className="flex gap-2 flex-wrap">
          <Link
            href={`/blog/${editSlug}`}
            className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            Önizleme
          </Link>
          <WordpressPushButton slug={editSlug} />
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200"
          >
            {saving ? "Kaydediliyor..." : "Kaydet"}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {success && (
        <div className="p-4 rounded-lg bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300">
          Kaydedildi.
        </div>
      )}

      <div className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Başlık
          </span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 focus:ring-2 focus:ring-gray-500"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Meta Açıklama (SEO)
          </span>
          <textarea
            value={metaDescription}
            onChange={(e) => setMetaDescription(e.target.value)}
            rows={2}
            className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 focus:ring-2 focus:ring-gray-500"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Özet (Excerpt)
          </span>
          <textarea
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            rows={2}
            className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 focus:ring-2 focus:ring-gray-500"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Slug (URL)
          </span>
          <input
            type="text"
            value={editSlug}
            onChange={(e) => setEditSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
            className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 focus:ring-2 focus:ring-gray-500 font-mono text-sm"
          />
          <p className="mt-1 text-xs text-gray-500">
            Değiştirirseniz dosya yeniden adlandırılır. Sadece küçük harf, rakam ve tire.
          </p>
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            İçerik
          </span>
          <div className="mt-2 space-y-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditorMode("visual")}
                className={`px-3 py-1 text-sm rounded ${
                  editorMode === "visual"
                    ? "bg-gray-200 dark:bg-gray-700"
                    : "hover:bg-gray-100 dark:hover:bg-gray-800"
                }`}
              >
                Editör
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("html")}
                className={`px-3 py-1 text-sm rounded ${
                  editorMode === "html"
                    ? "bg-gray-200 dark:bg-gray-700"
                    : "hover:bg-gray-100 dark:hover:bg-gray-800"
                }`}
              >
                HTML
              </button>
            </div>
            {editorMode === "visual" ? (
              <RichTextEditor
                content={content}
                onChange={setContent}
                className="mt-2"
              />
            ) : (
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={20}
                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 font-mono text-sm"
              />
            )}
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Tablolar ve karmaşık HTML için HTML modunu kullanın.
          </p>
        </label>
      </div>
    </div>
  );
}
