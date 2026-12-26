"use client";

import {
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatIstDate } from "@/lib/dates";
import { extractFacets, searchNews } from "@/lib/search";
import type { RepositorySnapshot } from "@/lib/types";
import { EmptyOrErrorState } from "./EmptyOrErrorState";
import { usePreferences } from "./PreferencesProvider";

const PAGE_SIZE = 12;

interface NewsRepositoryProps {
  snapshot: RepositorySnapshot;
}

export function NewsRepository({ snapshot }: NewsRepositoryProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { isSaved, isRead, hydrated } = usePreferences();

  const query = searchParams.get("q") ?? "";
  const provider = searchParams.get("provider") ?? "";
  const category = searchParams.get("category") ?? "";
  const topic = searchParams.get("topic") ?? "";
  const dateFrom = searchParams.get("from") ?? "";
  const dateTo = searchParams.get("to") ?? "";

  const [filtersOpen, setFiltersOpen] = useState(
    Boolean(provider || category || dateFrom || dateTo),
  );
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    if (searchParams.get("focus") === "1") {
      searchInputRef.current?.focus();
    }
  }, [searchParams]);

  function updateParams(patch: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("focus");
    for (const [key, value] of Object.entries(patch)) {
      if (value.trim()) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    }
    const qs = params.toString();
    setVisibleCount(PAGE_SIZE);
    router.replace(qs ? `/news?${qs}` : "/news", { scroll: false });
  }

  const setQuery = (v: string) => updateParams({ q: v });
  const setProvider = (v: string) => updateParams({ provider: v });
  const setCategory = (v: string) => updateParams({ category: v });
  const setTopic = (v: string) => updateParams({ topic: v });
  const setDateFrom = (v: string) => updateParams({ from: v });
  const setDateTo = (v: string) => updateParams({ to: v });

  const facets = useMemo(() => extractFacets(snapshot.news), [snapshot.news]);

  const results = useMemo(
    () =>
      searchNews(snapshot.news, {
        query,
        provider,
        category,
        topic,
        dateFrom,
        dateTo,
      }),
    [snapshot.news, query, provider, category, topic, dateFrom, dateTo],
  );

  const activeFilterCount = [provider, category, topic, dateFrom, dateTo].filter(
    Boolean,
  ).length;
  const hasAnyFilter = Boolean(query.trim()) || activeFilterCount > 0;

  function resetAll() {
    setVisibleCount(PAGE_SIZE);
    router.replace("/news", { scroll: false });
    searchInputRef.current?.focus();
  }

  const visibleResults = results.slice(0, visibleCount);
  const hasMore = visibleCount < results.length;

  if (snapshot.news.length === 0) {
    return (
      <div className="mx-auto max-w-[980px] px-4 py-6 sm:px-6 lg:px-8">
        <h1 className="font-editorial text-3xl font-bold tracking-tight text-ink">
          All news
        </h1>
        <EmptyOrErrorState meta={snapshot.meta} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 pt-5 sm:px-6 lg:px-8">
      <header className="border-b border-hairline pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-editorial text-[1.75rem] font-bold leading-none tracking-[-0.015em] text-ink sm:text-[2rem]">
            All news
          </h1>
          <span className="text-xs text-ink-muted">
            <strong className="font-medium text-ink">{results.length}</strong>{" "}
            {results.length === 1 ? "result" : "results"} ·{" "}
            {query.trim() ? "By relevance" : "Newest first"}
          </span>
        </div>

        {/* Compact search row */}
        <div className="mt-3.5 flex items-center gap-2">
          <div className="relative flex-1">
            <label htmlFor="hb-news-search" className="sr-only">
              Search all AI announcements
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              id="hb-news-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search headlines, examples, industries, models…"
              className="h-10 w-full rounded-lg border border-hairline bg-surface pl-9 pr-8 text-sm text-ink placeholder:text-ink-muted focus:border-[var(--hb-blue)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search query"
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
              filtersOpen || activeFilterCount > 0
                ? "border-[var(--hb-blue)] bg-[var(--example-bg)] text-accent-blue"
                : "border-hairline bg-surface text-ink-secondary hover-surface hover:text-ink"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Filters</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-[var(--hb-blue)] px-1.5 py-px text-[0.65rem] leading-none text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetAll}
              aria-label="Reset all filters"
              className="inline-flex h-10 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-ink-muted hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>

        {/* One-click topic chip rail */}
        {facets.topics.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {facets.topics.slice(0, 10).map((t) => {
              const active = topic.toLowerCase() === t.toLowerCase();
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(active ? "" : t)}
                  aria-pressed={active}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[0.7rem] font-medium transition-colors ${
                    active
                      ? "bg-[var(--hb-navy-deep)] text-white"
                      : "bg-subtle text-ink-secondary hover:text-ink"
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        )}

        {/* Collapsible secondary filters */}
        {filtersOpen && (
          <div className="mt-3 grid gap-2.5 rounded-lg border border-hairline bg-surface p-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              aria-label="Filter by provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="h-8.5 w-full rounded-md border border-hairline bg-canvas px-2 text-xs text-ink"
            >
              <option value="">All providers</option>
              {facets.providers.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-8.5 w-full rounded-md border border-hairline bg-canvas px-2 text-xs text-ink"
            >
              <option value="">All categories</option>
              {facets.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <input
              aria-label="From date"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-8.5 w-full rounded-md border border-hairline bg-canvas px-2 text-xs text-ink"
            />

            <input
              aria-label="To date"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-8.5 w-full rounded-md border border-hairline bg-canvas px-2 text-xs text-ink"
            />
          </div>
        )}
      </header>

      {/* Compact editorial results list */}
      {results.length === 0 ? (
        <div className="my-10 rounded-xl border border-hairline bg-surface px-6 py-10 text-center">
          <p className="font-editorial text-lg font-bold text-ink">
            No matching announcements
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Try a different keyword or clear your filters.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="mt-4 inline-flex h-8.5 items-center gap-1.5 rounded-md border border-hairline bg-canvas px-3.5 text-xs font-medium text-ink hover-surface"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      ) : (
        <section aria-label="Search results" className="mt-1">
          <ul className="divide-y divide-[var(--border)]">
            {visibleResults.map(({ item, snippet }) => {
              const saved = hydrated && isSaved(item.newsId);
              const read = hydrated && isRead(item.newsId);

              return (
                <li key={item.newsId}>
                  <Link
                    href={`/news/${encodeURIComponent(item.newsId)}`}
                    className="group block rounded-lg px-2 py-3.5 -mx-2 transition-colors hover-surface"
                  >
                    <div className="flex items-center justify-between gap-2 text-[0.7rem] text-ink-muted">
                      <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                        <span className="font-medium text-ink-secondary">
                          {item.provider || item.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <time dateTime={item.announcementDateIst}>
                          {formatIstDate(item.announcementDateIst, "short")}
                        </time>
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

                    <div className="mt-1 flex items-start justify-between gap-3">
                      <h2 className="font-editorial text-[1.12rem] font-bold leading-snug text-ink transition-colors group-hover:text-accent-blue">
                        {item.headline}
                      </h2>
                      <ArrowUpRight
                        className="mt-1 h-4 w-4 shrink-0 text-ink-muted transition-colors group-hover:text-accent-blue"
                        aria-hidden="true"
                      />
                    </div>

                    {snippet ? (
                      <p className="mt-1.5 rounded bg-[var(--example-bg)]/60 px-2.5 py-1 text-xs leading-relaxed text-ink-secondary">
                        <span className="font-medium text-accent-blue">
                          {snippet.label}:
                        </span>{" "}
                        {snippet.text}
                      </p>
                    ) : (
                      item.quickSummary && (
                        <p className="mt-1 line-clamp-1 max-w-[82ch] text-xs leading-relaxed text-ink-muted">
                          {item.quickSummary}
                        </p>
                      )
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {hasMore && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="inline-flex h-9 items-center rounded-full border border-hairline bg-surface px-5 text-xs font-medium text-ink transition-colors hover-surface"
              >
                Load more ({results.length - visibleCount} left)
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
