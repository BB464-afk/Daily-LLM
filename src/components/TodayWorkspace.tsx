"use client";

import {
  AlertCircle,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatIstDate, formatIstWindow } from "@/lib/dates";
import type { Edition, NewsItem, RepositorySnapshot } from "@/lib/types";
import { ArticleView } from "./ArticleView";
import { EmptyOrErrorState } from "./EmptyOrErrorState";
import { usePreferences } from "./PreferencesProvider";
import { ReadingProgress } from "./ReadingProgress";

interface TodayWorkspaceProps {
  snapshot: RepositorySnapshot;
  todayIstKey: string;
}

export function TodayWorkspace({ snapshot, todayIstKey }: TodayWorkspaceProps) {
  const { isSaved, isRead, markRead, previousVisitIso, hydrated } =
    usePreferences();

  const latestEdition: Edition | null = snapshot.latestEdition;
  const editionNews = useMemo(() => {
    if (!latestEdition) return [];
    return snapshot.news.filter(
      (item) => item.editionId === latestEdition.editionId,
    );
  }, [latestEdition, snapshot.news]);

  // Desktop split-pane keeps first story selected by default.
  // Mobile opens vertical feed first and shows focused article on tap.
  const [selectedId, setSelectedId] = useState<string | null>(
    editionNews[0]?.newsId ?? null,
  );
  const [mobileArticleOpen, setMobileArticleOpen] = useState(false);
  const readingPaneRef = useRef<HTMLDivElement | null>(null);

  const selectedItem: NewsItem | null = useMemo(() => {
    if (!selectedId) return editionNews[0] ?? null;
    return (
      editionNews.find((i) => i.newsId === selectedId) ??
      snapshot.news.find((i) => i.newsId === selectedId) ??
      editionNews[0] ??
      null
    );
  }, [selectedId, editionNews, snapshot.news]);

  const totalMinutes = useMemo(
    () => editionNews.reduce((sum, item) => sum + item.estimatedMinutes, 0),
    [editionNews],
  );

  const isLatestFromToday =
    latestEdition !== null && latestEdition.editionDateIst === todayIstKey;

  const newSinceLastVisitCount = useMemo(() => {
    if (!hydrated || !previousVisitIso) return 0;
    const prevMs = Date.parse(previousVisitIso);
    if (Number.isNaN(prevMs)) return 0;
    return editionNews.filter((item) => {
      const updatedMs = Date.parse(item.updatedAtIso || item.sourcePublishedAtIso);
      return !Number.isNaN(updatedMs) && updatedMs > prevMs;
    }).length;
  }, [hydrated, previousVisitIso, editionNews]);

  const readCount = useMemo(
    () => (hydrated ? editionNews.filter((item) => isRead(item.newsId)).length : 0),
    [hydrated, editionNews, isRead],
  );

  // Keyboard shortcuts: j / k to move between headlines in today's edition
  useEffect(() => {
    if (editionNews.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (event.key === "j" || event.key === "k") {
        const currentIdx = editionNews.findIndex(
          (i) => i.newsId === selectedItem?.newsId,
        );
        const nextIdx =
          event.key === "j"
            ? Math.min(editionNews.length - 1, currentIdx + 1)
            : Math.max(0, currentIdx - 1);
        const next = editionNews[nextIdx];
        if (next && next.newsId !== selectedItem?.newsId) {
          event.preventDefault();
          setSelectedId(next.newsId);
          readingPaneRef.current?.scrollTo({ top: 0, behavior: "smooth" });
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editionNews, selectedItem?.newsId]);

  function handleSelectStory(item: NewsItem) {
    setSelectedId(item.newsId);
    setMobileArticleOpen(true);
    markRead(item.newsId);
    if (typeof window !== "undefined") {
      if (window.innerWidth < 1024) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        readingPaneRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }
    }
  }

  if (!latestEdition || editionNews.length === 0) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="border-b border-hairline pb-6">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-muted">
            {formatIstDate(todayIstKey, "long")} · IST
          </p>
          <h1 className="font-editorial mt-1.5 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            The Daily Brief
          </h1>
        </div>
        <EmptyOrErrorState meta={snapshot.meta} />
      </div>
    );
  }

  const windowLabel = formatIstWindow(
    latestEdition.windowStartIso,
    latestEdition.windowEndIso,
  );

  return (
    <>
      <ReadingProgress />

      <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        {/* Stale-cache / API degradation notice */}
        {snapshot.meta.isStale && snapshot.meta.errorMessage && (
          <div
            role="status"
            className="mb-5 flex items-start gap-2 rounded-lg border border-[var(--demo-border)] bg-[var(--demo-bg)] px-4 py-2.5 text-xs text-[var(--demo-ink)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{snapshot.meta.errorMessage}</span>
          </div>
        )}

        {/* Editorial masthead header (hidden on mobile while reading a focused article) */}
        <section
          className={`border-b border-hairline pb-6 ${
            mobileArticleOpen ? "hidden lg:block" : "block"
          }`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-ink-muted">
                <span className="inline-flex items-center gap-1.5 uppercase tracking-[0.12em]">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Today in IST: {formatIstDate(todayIstKey, "long")}</span>
                </span>
                {newSinceLastVisitCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--example-bg)] px-2 py-0.5 text-[0.7rem] font-medium text-accent-blue">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    {newSinceLastVisitCount} new since last visit
                  </span>
                )}
              </div>

              <h1 className="font-editorial mt-2 text-[2.1rem] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[2.65rem]">
                The Daily Brief
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 font-medium text-ink-secondary">
                <span>
                  Edition: {formatIstDate(latestEdition.editionDateIst, "short")}
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span>
                  {editionNews.length}{" "}
                  {editionNews.length === 1 ? "announcement" : "announcements"}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{totalMinutes} min brief</span>
              </span>
              {hydrated && readCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-accent-green">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {readCount}/{editionNews.length} read
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Honest date transparency if latest edition isn't today */}
          {!isLatestFromToday && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-hairline bg-subtle px-3 py-1.5 text-xs text-ink-secondary">
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0 text-accent-blue"
                aria-hidden="true"
              />
              <span>
                No edition has been published today yet. Showing the latest
                available edition from{" "}
                <strong className="font-medium text-ink">
                  {formatIstDate(latestEdition.editionDateIst, "long")}
                </strong>
                .
              </span>
            </p>
          )}

          {latestEdition.executiveSummary && (
            <p className="mt-4 max-w-[74ch] text-[0.98rem] leading-relaxed text-ink-secondary">
              {latestEdition.executiveSummary}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {windowLabel && <span>Reporting window: {windowLabel}</span>}
              {latestEdition.fullReportUrl && (
                <a
                  href={latestEdition.fullReportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-accent-blue hover:underline"
                >
                  <span>Full report</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>

            <Link
              href="/news"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition-colors hover:text-accent-blue"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Search past editions</span>
            </Link>
          </div>
        </section>

        {/* Desktop split-pane layout / Mobile feed-to-article drilldown */}
        <div className="pt-6 lg:grid lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[minmax(320px,390px)_minmax(0,1fr)] xl:gap-14">
          {/* Left headline list (sticky on desktop, full feed on mobile) */}
          <aside
            aria-label="Edition announcements"
            className={`${mobileArticleOpen ? "hidden lg:block" : "block"}`}
          >
            <div className="lg:sticky lg:top-[5rem] lg:max-h-[calc(100svh-6.5rem)] lg:overflow-y-auto lg:pr-3 hb-scroller">
              <div className="mb-3 flex items-center justify-between text-[0.72rem] font-medium uppercase tracking-[0.1em] text-ink-muted">
                <span>In this edition</span>
                <span className="hidden lg:inline font-normal normal-case tracking-normal">
                  Use <kbd className="rounded border border-hairline px-1">J</kbd>{" "}
                  / <kbd className="rounded border border-hairline px-1">K</kbd>
                </span>
              </div>

              <ul className="divide-y divide-[var(--border)] border-t border-b border-hairline">
                {editionNews.map((item, idx) => {
                  const active = selectedItem?.newsId === item.newsId;
                  const read = hydrated && isRead(item.newsId);
                  const saved = hydrated && isSaved(item.newsId);
                  const highPriority = /high|critical|p1/i.test(item.priority);

                  return (
                    <li key={item.newsId}>
                      <button
                        type="button"
                        onClick={() => handleSelectStory(item)}
                        aria-current={active ? "true" : undefined}
                        className={`group relative flex w-full flex-col gap-1.5 px-3 py-4 text-left transition-colors ${
                          active
                            ? "lg:bg-surface lg:shadow-[var(--shadow-subtle)]"
                            : "hover-surface"
                        }`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="hidden lg:block lg:absolute lg:inset-y-0 lg:left-0 lg:w-[3px] lg:bg-[var(--hb-crimson)]"
                          />
                        )}

                        <div className="flex items-center justify-between gap-2 text-[0.72rem] text-ink-muted">
                          <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                            <span className="tabular-nums text-ink-muted">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            {highPriority && (
                              <span
                                aria-label="Key update"
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--hb-crimson)]"
                              />
                            )}
                            <span className="truncate font-medium text-ink-secondary">
                              {item.provider || item.category}
                            </span>
                          </span>

                          <span className="inline-flex shrink-0 items-center gap-1.5">
                            {saved && (
                              <Bookmark
                                className="h-3 w-3 fill-current text-accent-navy"
                                aria-label="Saved"
                              />
                            )}
                            {read && (
                              <CheckCircle2
                                className="h-3 w-3 text-accent-green"
                                aria-label="Read"
                              />
                            )}
                            <span>{item.estimatedMinutes}m</span>
                          </span>
                        </div>

                        <span
                          className={`font-editorial block text-[1.06rem] font-bold leading-[1.3] transition-colors ${
                            active
                              ? "text-ink"
                              : read
                                ? "text-ink-secondary group-hover:text-ink"
                                : "text-ink group-hover:text-accent-blue"
                          }`}
                        >
                          {item.headline}
                        </span>

                        {item.quickSummary && (
                          <span className="line-clamp-2 text-xs leading-relaxed text-ink-muted">
                            {item.quickSummary}
                          </span>
                        )}

                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.68rem] text-ink-muted">
                          <span>{item.category}</span>
                          {item.productOrModel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{item.productOrModel}</span>
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {snapshot.editions.length > 1 && (
                <div className="mt-5 text-xs text-ink-muted">
                  <Link
                    href="/news"
                    className="font-medium text-accent-blue hover:underline"
                  >
                    Explore all {snapshot.editions.length} published editions &rarr;
                  </Link>
                </div>
              )}
            </div>
          </aside>

          {/* Right reading pane (hidden on mobile unless a story is opened) */}
          <div
            ref={readingPaneRef}
            className={`${mobileArticleOpen ? "block" : "hidden lg:block"} min-w-0`}
          >
            {selectedItem && (
              <div className="rounded-xl border border-hairline bg-surface p-5 shadow-[var(--shadow-subtle)] sm:p-8 lg:p-10">
                <ArticleView
                  item={selectedItem}
                  allNews={snapshot.news}
                  onBack={
                    mobileArticleOpen
                      ? () => setMobileArticleOpen(false)
                      : undefined
                  }
                  backLabel="Back to The Daily Brief"
                  onSelectRelated={(rel) => handleSelectStory(rel)}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
