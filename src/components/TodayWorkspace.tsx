"use client";

import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatIstDate, formatIstWindow } from "@/lib/dates";
import { resolveDailyBriefEdition } from "@/lib/editions";
import type { Edition, NewsItem, RepositorySnapshot } from "@/lib/types";
import { ArticleView } from "./ArticleView";
import { EmptyOrErrorState } from "./EmptyOrErrorState";
import { usePreferences } from "./PreferencesProvider";
import { ReadingProgress } from "./ReadingProgress";

type RailFilter = "all" | "unread" | "key";

interface TodayWorkspaceProps {
  snapshot: RepositorySnapshot;
  todayIstKey: string;
}

export function TodayWorkspace({ snapshot, todayIstKey }: TodayWorkspaceProps) {
  const { isSaved, isRead, markRead, previousVisitIso, hydrated } =
    usePreferences();

  const resolution = useMemo(
    () =>
      resolveDailyBriefEdition(snapshot.editions, snapshot.news, todayIstKey),
    [snapshot.editions, snapshot.news, todayIstKey],
  );

  const [selectedEditionId, setSelectedEditionId] = useState<string | null>(
    resolution.initialEdition?.editionId ?? null,
  );

  const activeEdition: Edition | null = useMemo(() => {
    if (selectedEditionId) {
      const match = snapshot.editions.find(
        (e) => e.editionId === selectedEditionId,
      );
      if (match) return match;
    }
    return resolution.initialEdition;
  }, [selectedEditionId, snapshot.editions, resolution.initialEdition]);

  // Filter news strictly by Edition ID (never announcement date).
  const editionNews = useMemo(() => {
    if (!activeEdition) return [];
    return snapshot.news.filter(
      (item) => item.editionId === activeEdition.editionId,
    );
  }, [activeEdition, snapshot.news]);

  const [railFilter, setRailFilter] = useState<RailFilter>("all");
  const [editionDetailsOpen, setEditionDetailsOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(
    editionNews[0]?.newsId ?? null,
  );
  const [mobileArticleOpen, setMobileArticleOpen] = useState(false);
  const readingPaneRef = useRef<HTMLDivElement | null>(null);

  const visibleRail = useMemo(() => {
    if (railFilter === "unread" && hydrated) {
      return editionNews.filter((i) => !isRead(i.newsId));
    }
    if (railFilter === "key") {
      return editionNews.filter((i) => /high|critical|p1/i.test(i.priority));
    }
    return editionNews;
  }, [editionNews, railFilter, hydrated, isRead]);

  const selectedIndex = useMemo(() => {
    const idx = editionNews.findIndex((i) => i.newsId === selectedId);
    return idx >= 0 ? idx : 0;
  }, [editionNews, selectedId]);

  const selectedItem: NewsItem | null =
    editionNews[selectedIndex] ?? editionNews[0] ?? null;

  const prevItem = selectedIndex > 0 ? editionNews[selectedIndex - 1] : undefined;
  const nextItem =
    selectedIndex < editionNews.length - 1
      ? editionNews[selectedIndex + 1]
      : undefined;

  const totalMinutes = useMemo(
    () => editionNews.reduce((sum, item) => sum + item.estimatedMinutes, 0),
    [editionNews],
  );

  const isActiveFromToday =
    activeEdition !== null && activeEdition.editionDateIst === todayIstKey;

  const readCount = useMemo(
    () => (hydrated ? editionNews.filter((item) => isRead(item.newsId)).length : 0),
    [hydrated, editionNews, isRead],
  );

  const readPercent =
    editionNews.length > 0 ? Math.round((readCount / editionNews.length) * 100) : 0;

  const newSinceLastVisitCount = useMemo(() => {
    if (!hydrated || !previousVisitIso) return 0;
    const prevMs = Date.parse(previousVisitIso);
    if (Number.isNaN(prevMs)) return 0;
    return editionNews.filter((item) => {
      const updatedMs = Date.parse(item.updatedAtIso || item.sourcePublishedAtIso);
      return !Number.isNaN(updatedMs) && updatedMs > prevMs;
    }).length;
  }, [hydrated, previousVisitIso, editionNews]);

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

      if (event.key === "j" && nextItem) {
        event.preventDefault();
        setSelectedId(nextItem.newsId);
        markRead(nextItem.newsId);
      } else if (event.key === "k" && prevItem) {
        event.preventDefault();
        setSelectedId(prevItem.newsId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editionNews.length, nextItem, prevItem, markRead]);

  function handleSelectEdition(nextId: string) {
    setSelectedEditionId(nextId);
    const firstInEdition = snapshot.news.find((n) => n.editionId === nextId);
    setSelectedId(firstInEdition?.newsId ?? null);
    setRailFilter("all");
    setMobileArticleOpen(false);
  }

  function handleSelectStory(item: NewsItem) {
    setSelectedId(item.newsId);
    setMobileArticleOpen(true);
    markRead(item.newsId);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      readingPaneRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }

  // Case: no Published editions at all (or unconfigured / API error)
  if (!activeEdition) {
    return (
      <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="border-b border-hairline pb-4">
          <h1 className="font-editorial text-3xl font-bold tracking-tight text-ink">
            The Daily Brief
          </h1>
          <p className="mt-1 text-xs text-ink-muted">
            {formatIstDate(todayIstKey, "long")} · IST
          </p>
        </div>
        <EmptyOrErrorState meta={snapshot.meta} />
      </div>
    );
  }

  const windowLabel = formatIstWindow(
    activeEdition.windowStartIso,
    activeEdition.windowEndIso,
  );

  const fallbackTarget = resolution.mostRecentWithNews;
  const showFallbackLink =
    fallbackTarget !== null &&
    fallbackTarget.edition.editionId !== activeEdition.editionId;

  return (
    <>
      {editionNews.length > 0 && <ReadingProgress />}

      <div className="mx-auto max-w-[1360px] px-4 pt-3 sm:px-6 lg:px-8">
        {snapshot.meta.isStale && snapshot.meta.errorMessage && (
          <div
            role="status"
            className="mb-2.5 flex items-center gap-2 rounded-lg border border-[var(--demo-border)] bg-[var(--demo-bg)] px-3 py-1.5 text-xs text-[var(--demo-ink)]"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{snapshot.meta.errorMessage}</span>
          </div>
        )}

        {/* Ultra-compact single-row edition bar (always includes zero-news Published editions in switcher) */}
        <section
          className={`border-b border-hairline pb-2.5 ${
            mobileArticleOpen ? "hidden lg:block" : "block"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="font-editorial text-[1.35rem] font-bold leading-none tracking-[-0.015em] text-ink sm:text-[1.5rem]">
                The Daily Brief
              </h1>
              <span aria-hidden="true" className="text-ink-muted">
                ·
              </span>

              {resolution.allPublishedEditions.length > 1 ? (
                <select
                  aria-label="Select published edition"
                  value={activeEdition.editionId}
                  onChange={(e) => handleSelectEdition(e.target.value)}
                  className="h-7 rounded-md border border-hairline bg-surface px-2 text-xs font-medium text-ink-secondary hover:border-[var(--hb-blue)] focus:border-[var(--hb-blue)] focus:outline-none"
                >
                  {resolution.allPublishedEditions.map(({ edition, count }) => (
                    <option key={edition.editionId} value={edition.editionId}>
                      {formatIstDate(edition.editionDateIst, "short")} ({count})
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs font-medium text-ink-secondary">
                  {formatIstDate(activeEdition.editionDateIst, "short")}
                </span>
              )}

              {!isActiveFromToday && (
                <span
                  title={`No edition published today (${formatIstDate(todayIstKey, "short")} IST). Showing latest available edition.`}
                  className="rounded-full border border-hairline bg-subtle px-2 py-px text-[0.65rem] font-medium text-ink-muted"
                >
                  Latest edition
                </span>
              )}

              {newSinceLastVisitCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--example-bg)] px-2 py-px text-[0.65rem] font-medium text-accent-blue">
                  <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  {newSinceLastVisitCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 text-[0.72rem] text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <span>
                  {editionNews.length}{" "}
                  {editionNews.length === 1 ? "story" : "stories"}
                </span>
                {editionNews.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>{totalMinutes}m</span>
                  </>
                )}
              </span>

              {hydrated && editionNews.length > 0 && (
                <span className="hidden items-center gap-1.5 sm:inline-flex">
                  <span
                    className="h-1 w-12 overflow-hidden rounded-full bg-subtle"
                    aria-hidden="true"
                  >
                    <span
                      className="block h-full rounded-full bg-[var(--accent-green)] transition-all duration-300"
                      style={{ width: `${readPercent}%` }}
                    />
                  </span>
                  <span className="tabular-nums text-[0.68rem]">
                    {readCount}/{editionNews.length}
                  </span>
                </span>
              )}

              <button
                type="button"
                onClick={() => setEditionDetailsOpen((prev) => !prev)}
                aria-expanded={editionDetailsOpen}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[0.7rem] font-medium text-ink-secondary transition-colors hover-surface hover:text-ink"
              >
                <span>Edition info</span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${
                    editionDetailsOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {editionDetailsOpen && (
            <div className="mt-2.5 rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-xs">
              {activeEdition.executiveSummary && (
                <p className="max-w-[92ch] leading-relaxed text-ink-secondary">
                  {activeEdition.executiveSummary}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.7rem] text-ink-muted">
                <span>
                  Published:{" "}
                  <strong className="font-medium text-ink-secondary">
                    {formatIstDate(activeEdition.editionDateIst, "long")}
                  </strong>
                </span>
                {!isActiveFromToday && (
                  <span>Today IST: {formatIstDate(todayIstKey, "short")}</span>
                )}
                {windowLabel && <span>Window: {windowLabel}</span>}
                {activeEdition.fullReportUrl && (
                  <a
                    href={activeEdition.fullReportUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-accent-blue hover:underline"
                  >
                    <span>Full report</span>
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Zero-news Published edition empty state */}
        {editionNews.length === 0 ? (
          <section className="mx-auto my-10 max-w-lg rounded-xl border border-hairline bg-surface px-6 py-10 text-center shadow-[var(--shadow-subtle)]">
            <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--example-bg)] text-accent-blue">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>

            <h2 className="font-editorial mt-4 text-2xl font-bold leading-snug text-ink">
              You&apos;re all caught up!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              {isActiveFromToday
                ? "No significant verified AI announcements today."
                : `No significant verified AI announcements were published in the ${formatIstDate(activeEdition.editionDateIst, "short")} edition.`}
            </p>

            {showFallbackLink && fallbackTarget && (
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => handleSelectEdition(fallbackTarget.edition.editionId)}
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-[var(--hb-navy-deep)] px-4 text-xs font-medium text-white transition-opacity hover:opacity-90"
                >
                  <span>
                    Read {formatIstDate(fallbackTarget.edition.editionDateIst, "short")} edition (
                    {fallbackTarget.count}{" "}
                    {fallbackTarget.count === 1 ? "story" : "stories"})
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="mt-4">
              <Link
                href="/news"
                className="text-xs font-medium text-accent-blue hover:underline"
              >
                Browse all past announcements &rarr;
              </Link>
            </div>
          </section>
        ) : (
          /* Compact split-pane reading layout */
          <div className="pt-3 lg:grid lg:grid-cols-[minmax(280px,330px)_minmax(0,1fr)] lg:gap-7 xl:grid-cols-[minmax(300px,350px)_minmax(0,1fr)] xl:gap-9">
            {/* Left compact headline rail */}
            <aside
              aria-label="Edition headlines"
              className={`${mobileArticleOpen ? "hidden lg:block" : "block"}`}
            >
              <div className="lg:sticky lg:top-[4.75rem] lg:max-h-[calc(100svh-5.75rem)] lg:overflow-y-auto lg:pr-1 hb-scroller">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div
                    role="group"
                    aria-label="Filter edition stories"
                    className="inline-flex items-center gap-1"
                  >
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "unread", label: "Unread" },
                        { id: "key", label: "Key" },
                      ] as const
                    ).map(({ id, label }) => {
                      const active = railFilter === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setRailFilter(id)}
                          className={`rounded-full px-2.5 py-0.5 text-[0.7rem] font-medium transition-colors ${
                            active
                              ? "bg-[var(--hb-navy-deep)] text-white"
                              : "bg-subtle text-ink-muted hover:text-ink"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <span className="hidden text-[0.68rem] text-ink-muted lg:inline">
                    J / K
                  </span>
                </div>

                {visibleRail.length === 0 ? (
                  <div className="rounded-lg border border-hairline bg-surface px-4 py-6 text-center text-xs text-ink-muted">
                    No stories match this filter.
                  </div>
                ) : (
                  <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-lg border border-hairline bg-surface">
                    {visibleRail.map((item) => {
                      const origIdx = editionNews.findIndex(
                        (n) => n.newsId === item.newsId,
                      );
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
                            className={`group relative flex w-full flex-col gap-1 px-3.5 py-3 text-left transition-colors ${
                              active
                                ? "lg:bg-[var(--example-bg)]/55"
                                : "hover-surface"
                            }`}
                          >
                            {active && (
                              <span
                                aria-hidden="true"
                                className="hidden lg:block lg:absolute lg:inset-y-0 lg:left-0 lg:w-[3px] lg:bg-[var(--hb-crimson)]"
                              />
                            )}

                            <div className="flex items-center justify-between gap-2 text-[0.68rem] text-ink-muted">
                              <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                                <span className="tabular-nums">
                                  {String(origIdx + 1).padStart(2, "0")}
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

                              <span className="inline-flex shrink-0 items-center gap-1">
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
                              className={`font-editorial line-clamp-2 text-[0.98rem] font-bold leading-[1.28] transition-colors ${
                                active
                                  ? "text-ink"
                                  : read
                                    ? "text-ink-secondary group-hover:text-ink"
                                    : "text-ink group-hover:text-accent-blue"
                              }`}
                            >
                              {item.headline}
                            </span>

                            <span className="truncate text-[0.68rem] text-ink-muted">
                              {item.category}
                              {item.productOrModel ? ` · ${item.productOrModel}` : ""}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {snapshot.editions.length > 1 && (
                  <div className="mt-3 px-1 text-[0.72rem] text-ink-muted">
                    <Link
                      href="/news"
                      className="font-medium text-accent-blue hover:underline"
                    >
                      Browse all {snapshot.editions.length} editions &rarr;
                    </Link>
                  </div>
                )}
              </div>
            </aside>

            {/* Right compact interactive article card */}
            <div
              ref={readingPaneRef}
              className={`${mobileArticleOpen ? "block" : "hidden lg:block"} min-w-0`}
            >
              {selectedItem && (
                <div className="rounded-xl border border-hairline bg-surface p-5 shadow-[var(--shadow-subtle)] sm:p-7">
                  <ArticleView
                    key={selectedItem.newsId}
                    item={selectedItem}
                    allNews={snapshot.news}
                    onBack={
                      mobileArticleOpen
                        ? () => setMobileArticleOpen(false)
                        : undefined
                    }
                    backLabel="Back to brief"
                    onSelectRelated={(rel) => handleSelectStory(rel)}
                    onPrev={prevItem ? () => handleSelectStory(prevItem) : undefined}
                    onNext={nextItem ? () => handleSelectStory(nextItem) : undefined}
                    prevTitle={prevItem?.headline}
                    nextTitle={nextItem?.headline}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
