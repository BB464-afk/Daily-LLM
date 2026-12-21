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
    <div className="mx-auto max-w-[960px] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
      <header className="border-b border-hairline pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-editorial text-[2rem] font-bold leading-tight tracking-[-0.015em] text-ink sm:text-[2.4rem]">
              Saved
            </h1>
            <p className="mt-2 text-sm text-ink-secondary">
              Announcements you bookmarked for later reading, meetings, or
              solution design.
            </p>
          </div>

          {hydrated && savedItems.length > 0 && (
            <div
              role="group"
              aria-label="Filter saved announcements"
              className="inline-flex rounded-md border border-hairline bg-subtle p-0.5 text-xs font-medium"
            >
              <button
                type="button"
                aria-pressed={filter === "all"}
                onClick={() => setFilter("all")}
                className={`rounded px-3 py-1.5 transition-colors ${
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
                className={`rounded px-3 py-1.5 transition-colors ${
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

        <p className="mt-3 text-xs text-ink-muted">
          Saved items are stored locally in this browser for your account and do
          not sync across devices.
        </p>
      </header>

      {!hydrated ? (
        <div className="my-10 space-y-4">
          <div className="h-20 rounded-lg bg-subtle animate-pulse" />
          <div className="h-20 rounded-lg bg-subtle animate-pulse" />
        </div>
      ) : savedItems.length === 0 ? (
        <div className="my-12 rounded-xl border border-hairline bg-surface px-6 py-12 text-center">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-ink-muted">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="font-editorial mt-4 text-xl font-bold text-ink">
            Your reading list is empty
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
            Tap Save on any announcement you want to revisit before a client
            discussion, discovery session, or solution review.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/today"
              className="inline-flex h-9 items-center rounded-md bg-[var(--hb-navy-deep)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              Read Today&apos;s brief
            </Link>
            <Link
              href="/news"
              className="inline-flex h-9 items-center rounded-md border border-hairline bg-surface px-4 text-sm font-medium text-ink-secondary hover-surface hover:text-ink"
            >
              Browse All news
            </Link>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="my-12 rounded-xl border border-hairline bg-surface px-6 py-10 text-center">
          <p className="text-sm text-ink-secondary">
            You&apos;ve read every saved announcement.
          </p>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="mt-4 inline-flex h-9 items-center rounded-md border border-hairline bg-surface px-4 text-sm font-medium text-ink hover-surface"
          >
            Show all saved
          </button>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-[var(--border)]">
          {filteredItems.map((item) => {
            const read = isRead(item.newsId);
            return (
              <li
                key={item.newsId}
                className="flex items-start justify-between gap-4 py-5"
              >
                <Link
                  href={`/news/${encodeURIComponent(item.newsId)}`}
                  className="group min-w-0 flex-1"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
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

                  <h2 className="font-editorial mt-1.5 inline-flex items-start gap-1.5 text-xl font-bold leading-snug text-ink group-hover:text-accent-blue">
                    <span>{item.headline}</span>
                    <ArrowUpRight
                      className="mt-1.5 h-4 w-4 shrink-0 text-ink-muted group-hover:text-accent-blue"
                      aria-hidden="true"
                    />
                  </h2>

                  {item.quickSummary && (
                    <p className="mt-1.5 line-clamp-2 max-w-[70ch] text-sm leading-relaxed text-ink-secondary">
                      {item.quickSummary}
                    </p>
                  )}
                </Link>

                <button
                  type="button"
                  onClick={() => toggleSaved(item.newsId)}
                  aria-label={`Remove "${item.headline}" from Saved`}
                  className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover-surface hover:text-accent-brand"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
