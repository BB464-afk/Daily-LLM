import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="flex min-h-svh flex-col items-center justify-center bg-canvas px-4 text-center"
    >
      <BrandMark href="/today" size="compact" />
      <h1 className="font-editorial mt-8 text-3xl font-bold text-ink">
        Announcement not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">
        This link may be outdated, or the announcement has not been published
        yet.
      </p>
      <div className="mt-6 flex gap-3">
        <Link
          href="/today"
          className="inline-flex h-9 items-center rounded-md bg-[var(--hb-navy-deep)] px-4 text-sm font-medium text-white hover:opacity-90"
        >
          Go to Today
        </Link>
        <Link
          href="/news"
          className="inline-flex h-9 items-center rounded-md border border-hairline bg-surface px-4 text-sm font-medium text-ink-secondary hover-surface hover:text-ink"
        >
          Browse All news
        </Link>
      </div>
    </main>
  );
}
