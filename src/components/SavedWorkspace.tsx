"use client";

import { ArrowUpRight, Bookmark, CheckCircle2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatIstDate } from "@/lib/dates";
import type { RepositorySnapshot } from "@/lib/types";
import { usePreferences } from "./PreferencesProvider";

interface SavedWorkspaceProps {
  snapshot: RepositorySnapshot;
}

export function SavedWorkspace({ snapshot }: SavedWorkspaceProps) {
  const { savedIds, isRead, toggleSaved, hydrated } = usePreferences();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const savedItems = useMemo(() => {
    if (!hydrated) return [];
    const map = new Map(snapshot.news.map((item) => [item.newsId, item]));
    return savedIds
      .map((id) => map.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [hydrated, savedIds, snapshot.news]);

  const filteredItems = useMemo(() => {
    if (filter === "unread") {
      return savedItems.filter((item) => !isRead(item.newsId));
    }
    return savedItems;
  }, [filter, savedItems, isRead]);

  return (
    <div className="mx-auto max-w-[920px] px-4 pt-5 sm:px-6 lg:px-8">
      <header className="border-b border-hairline pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial text-[1.75rem] font-bold leading-none tracking-[-0.015em] text-ink sm:text-[2rem]">
              Saved
            </h1>
            <p className="mt-1.5 text-xs text-ink-muted">
              Device-specific bookmarks for your account.
            </p>
          </div>

          {hydrated && savedItems.length > 0 && (
            <div
              role="group"
              aria-label="Filter saved announcements"
              className="inline-flex rounded-full border border-hairline bg-subtle p-0.5 text-xs font-medium"
            >
              <button
                type="button"
                aria-pressed={filter === "all"}
                onClick={() => setFilter("all")}
                className={`rounded-full px-3 py-1 transition-colors ${
                  filter === "all"
                    ? "bg-surface text-ink shadow-[var(--shadow-subtle)]"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                All ({savedItems.length})
              </button>
              <button
                type="button"
                aria-pressed={filter === "unread"}
                onClick={() => setFilter("unread")}
                className={`rounded-full px-3 py-1 transition-colors ${
                  filter === "unread"
                    ? "bg-surface text-ink shadow-[var(--shadow-subtle)]"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Unread ({savedItems.filter((i) => !isRead(i.newsId)).length})
              </button>
            </div>
          )}
        </div>
      </header>

      {!hydrated ? (
        <div className="my-6 space-y-3">
          <div className="h-16 rounded-lg bg-subtle animate-pulse" />
          <div className="h-16 rounded-lg bg-subtle animate-pulse" />
        </div>
      ) : savedItems.length === 0 ? (
        <div className="my-10 rounded-xl border border-hairline bg-surface px-6 py-10 text-center">
          <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-ink-muted">
            <Bookmark className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <h2 className="font-editorial mt-3 text-lg font-bold text-ink">
            No saved stories yet
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs text-ink-secondary">
            Tap Save on any announcement to keep it handy for client meetings or
            discovery calls.
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            <Link
              href="/today"
              className="inline-flex h-8.5 items-center rounded-full bg-[var(--hb-navy-deep)] px-4 text-xs font-medium text-white hover:opacity-90"
            >
              Open Today
            </Link>
            <Link
              href="/news"
              className="inline-flex h-8.5 items-center rounded-full border border-hairline bg-canvas px-4 text-xs font-medium text-ink-secondary hover-surface hover:text-ink"
            >
              All news
            </Link>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="my-10 rounded-xl border border-hairline bg-surface px-6 py-8 text-center">
          <p className="text-xs text-ink-secondary">
            You&apos;ve read every saved story.
          </p>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="mt-3 inline-flex h-8 items-center rounded-full border border-hairline bg-canvas px-3.5 text-xs font-medium text-ink hover-surface"
          >
            Show all
          </button>
        </div>
      ) : (
        <ul className="mt-1 divide-y divide-[var(--border)]">
          {filteredItems.map((item) => {
            const read = isRead(item.newsId);
            return (
              <li
                key={item.newsId}
                className="flex items-start justify-between gap-3 py-3.5"
              >
                <Link
                  href={`/news/${encodeURIComponent(item.newsId)}`}
                  className="group min-w-0 flex-1"
                >
                  <div className="flex flex-wrap items-center gap-x-2 text-[0.7rem] text-ink-muted">
                    <span className="font-medium text-ink-secondary">
                      {item.provider || item.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={item.announcementDateIst}>
                      {formatIstDate(item.announcementDateIst, "short")}
                    </time>
                    {read && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-accent-green">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Read
                        </span>
                      </>
                    )}
                  </div>

                  <h2 className="font-editorial mt-1 inline-flex items-start gap-1 text-[1.08rem] font-bold leading-snug text-ink group-hover:text-accent-blue">
                    <span>{item.headline}</span>
                    <ArrowUpRight
                      className="mt-1 h-3.5 w-3.5 shrink-0 text-ink-muted group-hover:text-accent-blue"
                      aria-hidden="true"
                    />
                  </h2>
                </Link>

                <button
                  type="button"
                  onClick={() => toggleSaved(item.newsId)}
                  aria-label={`Remove "${item.headline}" from Saved`}
                  className="mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover-surface hover:text-accent-brand"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
