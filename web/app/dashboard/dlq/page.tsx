"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

const LOAD_TIMEOUT_MS = 10000;

export default function DLQPage() {
  const jobsData = useQuery(api.jobs.list, { status: "dead", limit: 100 });
  const jobs = jobsData ?? [];
  const retryMutation = useMutation(api.jobs.retryFromDlq);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [loadTimeout, setLoadTimeout] = useState(false);

  useEffect(() => {
    if (jobsData !== undefined) return;
    const t = setTimeout(() => setLoadTimeout(true), LOAD_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [jobsData]);

  async function handleRetry(id: string) {
    setRetrying(id);
    try {
      await retryMutation({ id });
    } catch (err) {
      console.error("Retry failed:", err);
    } finally {
      setRetrying(null);
    }
  }

  const loading = jobsData === undefined;
  if (loading) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-4">Dead Letter Queue</h1>
        <p>Yükleniyor...</p>
        {loadTimeout && (
          <p className="mt-4 text-amber-600 dark:text-amber-400 text-sm">
            Bağlantı gecikiyor. <code className="bg-slate-100 dark:bg-slate-800 px-1 rounded">NEXT_PUBLIC_CONVEX_URL</code> doğru mu? Convex çalışıyor mu?
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Dead Letter Queue</h1>
      <p className="text-gray-600 mb-4">
        Maksimum deneme sayısına ulaşıp başarısız olan işler burada listelenir.
        Manuel olarak tekrar deneyebilirsiniz.
      </p>
      {jobs.length === 0 ? (
        <p className="text-gray-500">DLQ boş.</p>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <div
              key={job._id}
              className="p-4 bg-red-50 border border-red-200 rounded flex justify-between items-start"
            >
              <div>
                <p className="font-mono text-sm truncate max-w-md">{job.sourceUrl}</p>
                <p className="text-sm text-red-600 mt-1">{job.errorMessage}</p>
                <p className="text-xs text-gray-500 mt-1">
                  Deneme: {job.retryCount ?? 0} •{" "}
                  {new Date(job.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => handleRetry(job._id)}
                disabled={retrying === job._id}
                className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {retrying === job._id ? "..." : "Tekrar Dene"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
