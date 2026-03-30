"use client";

import { useState } from "react";

interface JsonLdSectionProps {
  jsonLd: object;
}

export default function JsonLdSection({ jsonLd }: JsonLdSectionProps) {
  const [open, setOpen] = useState(false);

  return (
    <section className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full text-left"
      >
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          JSON-LD Schema
        </h2>
        <span className="text-gray-500 dark:text-gray-400">
          {open ? "▼" : "▶"}
        </span>
      </button>
      {open && (
        <pre className="mt-3 p-4 rounded-lg bg-gray-100 dark:bg-gray-800/50 text-sm overflow-x-auto max-h-96 overflow-y-auto border border-gray-200 dark:border-gray-700">
          <code className="text-gray-800 dark:text-gray-200">
            {JSON.stringify(jsonLd, null, 2)}
          </code>
        </pre>
      )}
    </section>
  );
}
