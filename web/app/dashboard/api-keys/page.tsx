"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const EXPIRY_OPTIONS = [
  { value: 0, label: "Süresiz" },
  { value: 30, label: "30 gün" },
  { value: 90, label: "90 gün" },
  { value: 365, label: "1 yıl" },
];

function formatExpiry(expiresAt: number | undefined): string {
  if (expiresAt == null) return "Süresiz";
  const d = new Date(expiresAt);
  const now = Date.now();
  if (d.getTime() < now) return "Süresi doldu";
  return d.toLocaleDateString("tr-TR");
}

export default function ApiKeysPage() {
  const tenant = useQuery(api.tenants.getBySlug, { slug: "default" });
  const keysData = useQuery(
    api.apiKeys.listByTenant,
    tenant ? { tenantId: tenant._id } : "skip"
  );
  const keys = keysData ?? [];
  const loading = tenant === undefined || (tenant !== null && keysData === undefined);
  const deleteKey = useMutation(api.apiKeys.deleteKey);

  const [name, setName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ id: Id<"api_keys">; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setCreating(true);
    try {
      const res = await fetch("/api/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          expiresInDays: expiresInDays > 0 ? expiresInDays : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.key) {
        setCreatedKey(data.key);
        setName("");
      } else {
        setToast({ message: data.error || "Anahtar oluşturulamadı", type: "error" });
        setTimeout(() => setToast(null), 4000);
      }
    } catch {
      setToast({ message: "İstek başarısız", type: "error" });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setCreating(false);
    }
  }

  function copyKey() {
    if (!createdKey) return;
    navigator.clipboard.writeText(createdKey);
    setToast({ message: "Anahtar kopyalandı", type: "success" });
    setTimeout(() => setToast(null), 3000);
  }

  function closeKeyModal() {
    setCreatedKey(null);
  }

  async function handleDelete() {
    if (!deleteModal) return;
    setDeleting(true);
    try {
      await deleteKey({ id: deleteModal.id });
      setToast({ message: "Anahtar silindi", type: "success" });
      setTimeout(() => setToast(null), 3000);
      setDeleteModal(null);
    } catch {
      setToast({ message: "Anahtar silinemedi", type: "error" });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-4">API Anahtarları</h1>
        <p>Yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">API Anahtarları</h1>
      <p className="text-gray-600 dark:text-gray-400 mb-4">
        API anahtarlarınızı buradan yönetebilirsiniz. Anahtarlar süresiz veya belirli süreli
        olabilir; süresi dolan anahtarlar geçersiz olur. İstediğiniz anahtarı silebilirsiniz.
      </p>

      {/* Create form */}
      <form onSubmit={handleCreate} className="mb-6 flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-sm font-medium mb-1">Anahtar adı</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Örn. Production"
            className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 min-w-[200px] bg-white dark:bg-slate-800"
            disabled={creating}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Süre</label>
          <select
            value={expiresInDays}
            onChange={(e) => setExpiresInDays(Number(e.target.value))}
            className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800"
          >
            {EXPIRY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={creating || !name.trim()}
          className="px-4 py-2 bg-accent-500 text-white rounded-lg font-medium hover:bg-accent-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {creating ? "Oluşturuluyor..." : "Yeni Anahtar Oluştur"}
        </button>
      </form>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl text-sm font-medium ${
            toast.type === "success"
              ? "bg-emerald-500/90 text-white"
              : "bg-red-500/90 text-white"
          }`}
        >
          {toast.type === "success" ? "✅" : "❌"} {toast.message}
        </div>
      )}

      {/* Key created modal */}
      {createdKey && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <h2 className="text-lg font-bold mb-2">API Anahtarı Oluşturuldu</h2>
            <p className="text-sm text-amber-600 dark:text-amber-400 mb-8">
              Bu anahtar sadece bir kez gösterilir. Lütfen güvenli bir yere kaydedin.
            </p>
            <div className="flex gap-2 mb-6">
              <code className="flex-1 px-3 py-2 bg-gray-100 dark:bg-slate-700 rounded text-sm break-all">
                {createdKey}
              </code>
              <button
                onClick={copyKey}
                className="px-4 py-2 bg-accent-500 text-white rounded-lg font-medium hover:bg-accent-600 shrink-0"
              >
                Kopyala
              </button>
            </div>
            <button
              onClick={closeKeyModal}
              className="w-full py-2 border border-gray-300 dark:border-slate-600 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-slate-700"
            >
              Kapat
            </button>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <h2 className="text-lg font-bold mb-2">Anahtarı Sil</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              &quot;{deleteModal.name}&quot; anahtarını silmek istediğinize emin misiniz? Bu işlem
              geri alınamaz.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteModal(null)}
                disabled={deleting}
                className="flex-1 py-2 border border-gray-300 dark:border-slate-600 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-slate-700"
              >
                İptal
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 disabled:opacity-50"
              >
                {deleting ? "Siliniyor..." : "Sil"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Key list */}
      {keys.length === 0 ? (
        <p className="text-gray-500">Henüz API anahtarı yok.</p>
      ) : (
        <ul className="space-y-2">
          {keys.map((k) => (
            <li
              key={k._id}
              className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800 rounded gap-2"
            >
              <div className="flex-1 min-w-0">
                <span className="font-medium">{k.name}</span>
                <span className="text-sm text-gray-500 dark:text-gray-400 ml-2">
                  Oluşturulma: {new Date(k.createdAt).toLocaleDateString("tr-TR")}
                </span>
                <span className="text-sm text-gray-500 dark:text-gray-400 ml-2">
                  • {formatExpiry(k.expiresAt)}
                </span>
              </div>
              <button
                onClick={() => setDeleteModal({ id: k._id, name: k.name })}
                className="px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg font-medium shrink-0"
              >
                Sil
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
