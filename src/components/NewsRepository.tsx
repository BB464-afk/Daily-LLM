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
    Boolean(provider || category || topic || dateFrom || dateTo),
  );
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Focus search input when arriving via header search button or "/" shortcut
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
      <div className="mx-auto max-w-[1040px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="border-b border-hairline pb-6">
          <h1 className="font-editorial text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            All news
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Searchable archive of verified AI announcements, practical examples,
            and client applications.
          </p>
        </div>
        <EmptyOrErrorState meta={snapshot.meta} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1040px] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
      <header className="border-b border-hairline pb-6">
        <h1 className="font-editorial text-[2rem] font-bold leading-tight tracking-[-0.015em] text-ink sm:text-[2.4rem]">
          All news
        </h1>
        <p className="mt-2 max-w-[65ch] text-sm text-ink-secondary">
          Search across headlines, summaries, practical examples, client
          applications, providers, and topics. Try searching{" "}
          <button
            type="button"
            onClick={() => setQuery("Healthcare")}
            className="font-medium text-accent-blue hover:underline"
          >
            Healthcare
          </button>{" "}
          or{" "}
          <button
            type="button"
            onClick={() => setQuery("Finance")}
            className="font-medium text-accent-blue hover:underline"
          >
            Finance
          </button>
          .
        </p>

        {/* Search input & compact filter toggle */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <label htmlFor="hb-news-search" className="sr-only">
              Search all AI announcements
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              id="hb-news-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search announcements, examples, industries, models…"
              className="h-11 w-full rounded-lg border border-hairline bg-surface pl-10 pr-9 text-sm text-ink placeholder:text-ink-muted focus:border-[var(--hb-blue)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className={`inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors ${
              filtersOpen || activeFilterCount > 0
                ? "border-[var(--hb-blue)] bg-[var(--example-bg)] text-accent-blue"
                : "border-hairline bg-surface text-ink-secondary hover-surface hover:text-ink"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-[var(--hb-blue)] px-1.5 py-0.5 text-[0.7rem] leading-none text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Unobtrusive optional filters panel */}
        {filtersOpen && (
          <div className="mt-4 grid gap-3 rounded-lg border border-hairline bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="filter-provider"
                className="mb-1 block text-[0.72rem] font-medium text-ink-muted"
              >
                Provider
              </label>
              <select
                id="filter-provider"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="h-9 w-full rounded-md border border-hairline bg-canvas px-2.5 text-sm text-ink"
              >
                <option value="">All providers</option>
                {facets.providers.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="mb-1 block text-[0.72rem] font-medium text-ink-muted"
              >
                Category
              </label>
              <select
                id="filter-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 w-full rounded-md border border-hairline bg-canvas px-2.5 text-sm text-ink"
              >
                <option value="">All categories</option>
                {facets.categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-topic"
                className="mb-1 block text-[0.72rem] font-medium text-ink-muted"
              >
                Topic
              </label>
              <select
                id="filter-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="h-9 w-full rounded-md border border-hairline bg-canvas px-2.5 text-sm text-ink"
              >
                <option value="">All topics</option>
                {facets.topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-from"
                className="mb-1 block text-[0.72rem] font-medium text-ink-muted"
              >
                From date
              </label>
              <input
                id="filter-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9 w-full rounded-md border border-hairline bg-canvas px-2.5 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="filter-to"
                className="mb-1 block text-[0.72rem] font-medium text-ink-muted"
              >
                To date
              </label>
              <input
                id="filter-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9 w-full rounded-md border border-hairline bg-canvas px-2.5 text-sm text-ink"
              />
            </div>
          </div>
        )}

        {/* Active summary & reset bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            Showing{" "}
            <strong className="font-medium text-ink">{results.length}</strong>{" "}
            {results.length === 1 ? "announcement" : "announcements"} · Sorted
            by{" "}
            <strong className="font-medium text-ink">
              {query.trim() ? "relevance" : "newest first"}
            </strong>
          </span>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 font-medium text-accent-blue hover:underline"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          )}
        </div>
      </header>

      {/* Results list */}
      {results.length === 0 ? (
        <div className="my-12 rounded-xl border border-hairline bg-surface px-6 py-12 text-center">
          <h2 className="font-editorial text-xl font-bold text-ink">
            No matching announcements
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            Try a broader keyword or clear your active filters.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-md border border-hairline bg-surface px-4 text-sm font-medium text-ink hover-surface"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear search &amp; filters</span>
          </button>
        </div>
      ) : (
        <section aria-label="Search results" className="mt-2">
          <ul className="divide-y divide-[var(--border)]">
            {visibleResults.map(({ item, snippet }) => {
              const saved = hydrated && isSaved(item.newsId);
              const read = hydrated && isRead(item.newsId);

              return (
                <li key={item.newsId} className="py-5">
                  <Link
                    href={`/news/${encodeURIComponent(item.newsId)}`}
                    className="group block rounded-lg p-2 -mx-2 transition-colors hover-surface"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium text-ink-secondary">
                          {item.provider || item.category}
                        </span>
                        {item.productOrModel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.productOrModel}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <time dateTime={item.announcementDateIst}>
                          {formatIstDate(item.announcementDateIst, "short")}
                        </time>
                      </span>

                      <span className="inline-flex items-center gap-2">
                        {saved && (
                          <Bookmark
                            className="h-3.5 w-3.5 fill-current text-accent-navy"
                            aria-label="Saved"
                          />
                        )}
                        {read && (
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-accent-green"
                            aria-label="Read"
                          />
                        )}
                        <span>{item.estimatedMinutes} min</span>
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-start justify-between gap-4">
                      <h2 className="font-editorial text-xl font-bold leading-snug text-ink transition-colors group-hover:text-accent-blue">
                        {item.headline}
                      </h2>
                      <ArrowUpRight
                        className="mt-1.5 h-4 w-4 shrink-0 text-ink-muted transition-colors group-hover:text-accent-blue"
                        aria-hidden="true"
                      />
                    </div>

                    {snippet ? (
                      <p className="mt-2 rounded-md border border-hairline bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-secondary">
                        <span className="font-medium text-accent-blue">
                          Matched in {snippet.label}:
                        </span>{" "}
                        {snippet.text}
                      </p>
                    ) : (
                      item.quickSummary && (
                        <p className="mt-1.5 line-clamp-2 max-w-[76ch] text-sm leading-relaxed text-ink-secondary">
                          {item.quickSummary}
                        </p>
                      )
                    )}

                    {item.topicTags.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {item.topicTags.slice(0, 5).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-subtle px-2.5 py-0.5 text-[0.7rem] font-medium text-ink-secondary"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {hasMore && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="inline-flex h-10 items-center rounded-md border border-hairline bg-surface px-5 text-sm font-medium text-ink transition-colors hover-surface"
              >
                Load more ({results.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
