"use client";

import { useState } from "react";

interface WordpressBulkPushButtonProps {
  slugs: string[];
  className?: string;
}

type ModalState = "closed" | "confirm" | "loading" | "success" | "error";

interface PushResult {
  slug: string;
  success: boolean;
  error?: string;
  postUrl?: string;
}

export default function WordpressBulkPushButton({
  slugs,
  className = "",
}: WordpressBulkPushButtonProps) {
  const [modalState, setModalState] = useState<ModalState>("closed");
  const [message, setMessage] = useState("");
  const [results, setResults] = useState<PushResult[]>([]);

  const handleClick = () => {
    setModalState("confirm");
    setMessage("");
    setResults([]);
  };

  const handleConfirm = async () => {
    setModalState("loading");
    setMessage("");
    setResults([]);

    try {
      const res = await fetch("/api/wordpress/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slugs, status: "publish" }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setMessage(data.error ?? "İşlem başarısız");
        setModalState("error");
        return;
      }

      setResults(data.results ?? []);
      const succeeded = data.succeeded ?? 0;
      const failed = data.failed ?? 0;
      setMessage(
        `${succeeded} makale yayında olarak aktarıldı.${failed > 0 ? ` ${failed} makale başarısız.` : ""}`
      );
      setModalState("success");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Bağlantı hatası");
      setModalState("error");
    }
  };

  const handleClose = () => {
    setModalState("closed");
    setMessage("");
    setResults([]);
  };

  const failedResults = results.filter((r) => !r.success);

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={slugs.length === 0}
        className={`px-4 py-2 text-sm rounded-lg inline-flex items-center gap-2 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        title="Tüm makaleleri WordPress'e yayında gönder"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        Tümünü WordPress&apos;e aktar ({slugs.length})
      </button>

      {modalState !== "closed" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={modalState === "loading" ? undefined : handleClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="wp-bulk-modal-title"
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 flex-shrink-0">
              <h2 id="wp-bulk-modal-title" className="text-lg font-semibold mb-4">
                {modalState === "confirm" && "Toplu WordPress Aktarımı"}
                {modalState === "loading" && "Aktarılıyor..."}
                {modalState === "success" && "Tamamlandı"}
                {modalState === "error" && "Hata"}
              </h2>

              {modalState === "confirm" && (
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  {slugs.length} makaleyi WordPress sitenize <strong>yayında</strong> olarak
                  aktarmak istiyor musunuz?
                </p>
              )}

              {modalState === "loading" && (
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  Makaleler WordPress&apos;e gönderiliyor...
                </p>
              )}

              {(modalState === "success" || modalState === "error") && (
                <div className="mb-4">
                  <p
                    className={
                      modalState === "success"
                        ? "text-green-600 dark:text-green-400"
                        : "text-red-600 dark:text-red-400"
                    }
                  >
                    {message}
                  </p>
                  {failedResults.length > 0 && (
                    <div className="mt-3 text-sm text-amber-600 dark:text-amber-400">
                      <p className="font-medium mb-1">Başarısız makaleler:</p>
                      <ul className="list-disc list-inside space-y-0.5">
                        {failedResults.map((r) => (
                          <li key={r.slug}>
                            {r.slug}: {r.error}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2">
                {modalState === "confirm" && (
                  <>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                    >
                      İptal
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirm}
                      className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200"
                    >
                      Tümünü aktar
                    </button>
                  </>
                )}

                {(modalState === "success" || modalState === "error") && (
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200"
                  >
                    Kapat
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
