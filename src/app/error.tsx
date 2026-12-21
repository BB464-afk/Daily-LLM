"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main
      id="main-content"
      className="flex min-h-svh flex-col items-center justify-center bg-canvas px-4 text-center"
    >
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-accent-brand">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="font-editorial mt-4 text-2xl font-bold text-ink">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">
        HB Pulse could not render this page. Please try again.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="mt-6 inline-flex h-9 items-center gap-1.5 rounded-md bg-[var(--hb-navy-deep)] px-4 text-sm font-medium text-white hover:opacity-90"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span>Try again</span>
      </button>
    </main>
  );
}
