"use client";

import { useState } from "react";

interface WordpressPushButtonProps {
  slug: string;
  title?: string;
  className?: string;
  variant?: "default" | "outline";
}

type ModalState = "closed" | "confirm" | "loading" | "success" | "error";

export default function WordpressPushButton({
  slug,
  title = "WordPress'e aktar",
  className = "",
  variant = "outline",
}: WordpressPushButtonProps) {
  const [modalState, setModalState] = useState<ModalState>("closed");
  const [message, setMessage] = useState("");
  const [postUrl, setPostUrl] = useState("");

  const handleClick = () => {
    setModalState("confirm");
    setMessage("");
  };

  const handleConfirm = async () => {
    setModalState("loading");
    setMessage("");

    try {
      const res = await fetch("/api/wordpress/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, status: "publish" }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setMessage(data.error ?? "İşlem başarısız");
        setModalState("error");
        return;
      }

      setPostUrl(data.postUrl ?? "");
      setMessage("Makale WordPress'e yayında olarak eklendi.");
      setModalState("success");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Bağlantı hatası");
      setModalState("error");
    }
  };

  const handleClose = () => {
    setModalState("closed");
    setMessage("");
    setPostUrl("");
  };

  const baseStyles =
    "px-4 py-2 text-sm rounded-lg inline-flex items-center gap-2";
  const variantStyles =
    variant === "outline"
      ? "border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800"
      : "bg-gray-900 text-white hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200";

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`${baseStyles} ${variantStyles} ${className}`}
        title="Makaleyi WordPress'e yayında gönder"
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
        {title}
      </button>

      {modalState !== "closed" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={modalState === "loading" ? undefined : handleClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="wp-modal-title"
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="wp-modal-title" className="text-lg font-semibold mb-4">
              {modalState === "confirm" && "WordPress'e Aktar"}
              {modalState === "loading" && "Aktarılıyor..."}
              {modalState === "success" && "Başarılı"}
              {modalState === "error" && "Hata"}
            </h2>

            {modalState === "confirm" && (
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                Bu makaleyi WordPress sitenize yayında olarak aktarmak istiyor
                musunuz?
              </p>
            )}

            {modalState === "loading" && (
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                WordPress&apos;e gönderiliyor...
              </p>
            )}

            {(modalState === "success" || modalState === "error") && (
              <div className="mb-6">
                <p
                  className={
                    modalState === "success"
                      ? "text-green-600 dark:text-green-400"
                      : "text-red-600 dark:text-red-400"
                  }
                >
                  {message}
                </p>
                {modalState === "success" && postUrl && (
                  <a
                    href={postUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-sm text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    WordPress&apos;te aç →
                  </a>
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
                    Aktar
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
      )}
    </>
  );
}
