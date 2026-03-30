"use client";

import Link from "next/link";
import WordpressPushButton from "@/app/components/WordpressPushButton";

interface BlogArticleActionsProps {
  slug: string;
}

export default function BlogArticleActions({ slug }: BlogArticleActionsProps) {
  return (
    <div className="flex gap-2 shrink-0">
      <WordpressPushButton slug={slug} />
      <Link
        href={`/dashboard/outputs/${slug}/edit`}
        className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
      >
        Düzenle
      </Link>
    </div>
  );
}
