"use client";

import React from "react";
import { useRouter } from "next/navigation";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  return (
    <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-3xl bg-surface border border-line card-shadow p-6 text-center space-y-4">
        <h2 className="text-lg font-bold text-ink">Something went wrong</h2>
        <p className="text-xs text-ink-2 leading-relaxed">
          The view hit an unexpected error. Your saved data is safe.
        </p>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 rounded-2xl bg-surface-2 hover:opacity-90 border border-line py-2.5 text-sm font-semibold text-ink transition cursor-pointer"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={() => {
              router.push("/");
              reset();
            }}
            className="flex-1 rounded-2xl bg-accent hover:bg-accent-hover py-2.5 text-sm font-bold text-accent-fg transition cursor-pointer"
          >
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}
