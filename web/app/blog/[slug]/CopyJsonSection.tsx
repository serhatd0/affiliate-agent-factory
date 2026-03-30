"use client";

import { useState } from "react";

interface CopyJsonSectionProps {
  data: object;
}

export default function CopyJsonSection({ data }: CopyJsonSectionProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between gap-4 mb-3">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          Bu bloğun JSON verisi
        </h2>
        <button
          type="button"
          onClick={handleCopy}
          className="shrink-0 px-4 py-2 text-sm font-medium rounded-lg bg-gray-900 text-white hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200 transition-colors"
        >
          {copied ? "Kopyalandı!" : "JSON\u2019u Kopyala"}
        </button>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
        Aşağıdaki JSON&apos;u kopyalayarak bu bloğun tüm verisini (içerik, schema, meta bilgiler) paylaşabilir veya yedekleyebilirsiniz.
      </p>
      <pre className="p-4 rounded-lg bg-gray-100 dark:bg-gray-800/50 text-sm overflow-x-auto max-h-96 overflow-y-auto border border-gray-200 dark:border-gray-700">
        <code className="text-gray-800 dark:text-gray-200">
          {JSON.stringify(data, null, 2)}
        </code>
      </pre>
    </section>
  );
}
