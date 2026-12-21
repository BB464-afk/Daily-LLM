import { AlertTriangle, BookOpen, RefreshCw } from "lucide-react";
import Link from "next/link";
import type { RepositoryMeta } from "@/lib/types";

interface EmptyOrErrorStateProps {
  meta: RepositoryMeta;
  title?: string;
  description?: string;
}

export function EmptyOrErrorState({
  meta,
  title,
  description,
}: EmptyOrErrorStateProps) {
  const isError = Boolean(meta.errorMessage) && meta.mode !== "demo";
  const isUnconfigured = meta.mode === "unconfigured";

  const heading =
    title ??
    (isUnconfigured
      ? "Connect your news repository"
      : isError
        ? "Unable to load today's brief"
        : "No editions published yet");

  const body =
    description ??
    (isUnconfigured
      ? "HB Pulse is ready to read from AI Espresso — Master News Repository. Add your Google Sheets service account credentials in the environment configuration to display verified, published intelligence editions."
      : isError
        ? meta.errorMessage
        : "The repository is currently empty or contains no editions marked Published. Once today's verified AI announcements are published in Google Sheets, they will appear here automatically after the cache refreshes.");

  return (
    <section className="mx-auto my-12 max-w-xl rounded-xl border border-hairline bg-surface px-6 py-10 text-center sm:px-10">
      <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-accent-navy">
        {isError ? (
          <AlertTriangle className="h-5 w-5 text-accent-brand" aria-hidden="true" />
        ) : (
          <BookOpen className="h-5 w-5" aria-hidden="true" />
        )}
      </div>

      <h2 className="font-editorial mt-4 text-2xl font-bold text-ink">
        {heading}
      </h2>

      <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">{body}</p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/today"
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[var(--hb-navy-deep)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Check again</span>
        </Link>
        <Link
          href="/news"
          className="inline-flex h-9 items-center rounded-md border border-hairline bg-surface px-4 text-sm font-medium text-ink-secondary transition-colors hover-surface hover:text-ink"
        >
          Browse archive
        </Link>
      </div>

      {isUnconfigured && process.env.NODE_ENV !== "production" && (
        <p className="mt-6 border-t border-hairline pt-4 text-xs text-ink-muted">
          Local development tip: set{" "}
          <code className="rounded bg-subtle px-1.5 py-0.5 text-ink">
            HB_PULSE_DEMO_MODE=true
          </code>{" "}
          in <code>.env.local</code> to preview HB Pulse with clearly labelled
          fictional sample stories.
        </p>
      )}
    </section>
  );
}
