"use client";

import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Copy,
  ExternalLink,
  Lightbulb,
  Link2,
  MessageSquareText,
} from "lucide-react";
import Link from "next/link";
import { useId, useState, type KeyboardEvent } from "react";
import {
  extractCallPricingComparison,
  extractKeyHighlights,
  extractTokenPricingComparison,
  extractVendorBenchmarks,
  getWhatIsHeading,
  parseAvailabilityPricing,
  splitReadableParagraphs,
} from "@/lib/article-intelligence";
import { formatIstDate, formatIstDateTime } from "@/lib/dates";
import {
  formatClientDiscussionText,
  formatTeamsBriefText,
} from "@/lib/search";
import type { NewsItem } from "@/lib/types";
import { usePreferences } from "./PreferencesProvider";

type ResearchTab = "comparison" | "availability" | "technical";

const RESEARCH_TABS: Array<{ id: ResearchTab; label: string }> = [
  { id: "comparison", label: "Comparison" },
  { id: "availability", label: "Availability & pricing" },
  { id: "technical", label: "Technical details" },
];

interface ArticleViewProps {
  item: NewsItem;
  allNews?: NewsItem[];
  onBack?: () => void;
  backLabel?: string;
  onSelectRelated?: (item: NewsItem) => void;
  onPrev?: () => void;
  onNext?: () => void;
  prevTitle?: string;
  nextTitle?: string;
  showPermalink?: boolean;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function formatUsd(value: number): string {
  return value % 1 === 0 ? `$${value}` : `$${value.toFixed(2)}`;
}

export function ArticleView({
  item,
  allNews = [],
  onBack,
  backLabel = "Back to brief",
  onSelectRelated,
  onPrev,
  onNext,
  prevTitle,
  nextTitle,
  showPermalink = true,
}: ArticleViewProps) {
  const { isSaved, isRead, toggleSaved, toggleRead, hydrated } =
    usePreferences();
  const [activeTab, setActiveTab] = useState<ResearchTab>("comparison");
  const [copiedKey, setCopiedKey] = useState<"teams" | "client" | "link" | null>(
    null,
  );
  const tabBaseId = useId();

  const saved = hydrated && isSaved(item.newsId);
  const read = hydrated && isRead(item.newsId);

  const relatedItems = item.relatedNewsIds
    .map((id) => allNews.find((candidate) => candidate.newsId === id))
    .filter((candidate): candidate is NewsItem => Boolean(candidate));

  const whatIsHeading = getWhatIsHeading(item);
  const whatIsBody = item.whatIsIt.trim() || item.quickSummary.trim();
  const whatsNewBody = item.whatsNew.trim() || item.quickSummary.trim();
  const highlights = extractKeyHighlights(item);
  const showHighlights = highlights.length >= 2;

  const tokenComparison = extractTokenPricingComparison(
    item.competitiveComparison,
  );
  const callComparison = tokenComparison
    ? null
    : extractCallPricingComparison(item.competitiveComparison);
  const vendorBenchmarks = extractVendorBenchmarks(item.detailedAnalysis);
  const availPricing = parseAvailabilityPricing(
    item.availabilityStatus,
    item.pricingAccess,
  );

  const isHighPriority = /high|critical|p1/i.test(item.priority);
  const totalSources = Math.max(
    item.sources.length,
    item.primarySourceUrl ? 1 : 0,
  );

  function flashCopied(key: "teams" | "client" | "link") {
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }

  async function handleCopyTeams() {
    const text = formatTeamsBriefText(
      item,
      formatIstDate(item.announcementDateIst, "long"),
    );
    if (await copyToClipboard(text)) {
      flashCopied("teams");
    }
  }

  async function handleCopyClient() {
    if (await copyToClipboard(formatClientDiscussionText(item))) {
      flashCopied("client");
    }
  }

  async function handleShareLink() {
    const url = `${window.location.origin}/news/${encodeURIComponent(item.newsId)}`;
    if (await copyToClipboard(url)) {
      flashCopied("link");
    }
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      const next = RESEARCH_TABS[(idx + 1) % RESEARCH_TABS.length]!;
      setActiveTab(next.id);
      document.getElementById(`${tabBaseId}-tab-${next.id}`)?.focus();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      const prev =
        RESEARCH_TABS[(idx - 1 + RESEARCH_TABS.length) % RESEARCH_TABS.length]!;
      setActiveTab(prev.id);
      document.getElementById(`${tabBaseId}-tab-${prev.id}`)?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveTab("comparison");
      document.getElementById(`${tabBaseId}-tab-comparison`)?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveTab("technical");
      document.getElementById(`${tabBaseId}-tab-technical`)?.focus();
    }
  }

  const maxOutputPrice = tokenComparison
    ? Math.max(...tokenComparison.rows.map((r) => r.output), 1)
    : 1;
  const maxCallPrice = callComparison
    ? Math.max(...callComparison.rows.map((r) => r.pricePer1k), 1)
    : 1;
  const maxBenchScore = vendorBenchmarks
    ? Math.max(
        ...vendorBenchmarks.rows.flatMap((r) => [r.currentScore, r.baselineScore]),
        1,
      )
    : 1;

  const isTargetModelRow = (label: string) => {
    const product = item.productOrModel.trim().toLowerCase();
    if (!product) return false;
    const firstWord = product.split(/\s+/)[0] ?? "";
    const l = label.toLowerCase();
    return (
      l.includes(product) ||
      (firstWord.length >= 3 && l.includes(firstWord))
    );
  };

  return (
    <article className="w-full" aria-labelledby={`headline-${item.newsId}`}>
      {onBack && (
        <div className="mb-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
        </div>
      )}

      {/* A. Article Header */}
      <header className="border-b border-hairline pb-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.72rem] text-ink-muted">
          {isHighPriority && (
            <span className="inline-flex items-center gap-1 font-medium text-accent-brand">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[var(--hb-crimson)]"
              />
              Key
            </span>
          )}
          {item.provider && (
            <span className="font-medium text-ink-secondary">{item.provider}</span>
          )}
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
          <span aria-hidden="true">·</span>
          <span>{item.estimatedMinutes} min read</span>
        </div>

        <h2
          id={`headline-${item.newsId}`}
          className="font-editorial mt-2 text-[1.55rem] font-bold leading-[1.2] tracking-[-0.015em] text-ink sm:text-[1.85rem]"
        >
          {item.headline}
        </h2>

        {/* Compact action bar: Save | Mark read | Copy for Teams | Client note | Source */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleSaved(item.newsId)}
            aria-pressed={saved}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
              saved
                ? "border-[var(--hb-navy-deep)] bg-[var(--hb-navy-deep)] text-white"
                : "border-hairline bg-canvas text-ink-secondary hover-surface hover:text-ink"
            }`}
          >
            {saved ? (
              <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{saved ? "Saved" : "Save"}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleRead(item.newsId)}
            aria-pressed={read}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
              read
                ? "border-[var(--accent-green)]/40 bg-subtle text-accent-green"
                : "border-hairline bg-canvas text-ink-secondary hover-surface hover:text-ink"
            }`}
          >
            {read ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Circle className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{read ? "Read" : "Mark read"}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyTeams}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover-surface hover:text-ink"
          >
            {copiedKey === "teams" ? (
              <Check className="h-3.5 w-3.5 text-accent-green" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copiedKey === "teams" ? "Copied!" : "Copy for Teams"}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyClient}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover-surface hover:text-ink"
          >
            {copiedKey === "client" ? (
              <Check className="h-3.5 w-3.5 text-accent-green" aria-hidden="true" />
            ) : (
              <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copiedKey === "client" ? "Copied!" : "Client note"}</span>
          </button>

          {showPermalink && (
            <button
              type="button"
              onClick={handleShareLink}
              aria-label="Copy shareable link to this announcement"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-canvas text-ink-secondary transition-colors hover-surface hover:text-ink"
            >
              {copiedKey === "link" ? (
                <Check className="h-3.5 w-3.5 text-accent-green" aria-hidden="true" />
              ) : (
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          {item.primarySourceUrl ? (
            <a
              href={item.primarySourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-accent-blue transition-colors hover-surface"
            >
              <span>Source</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : (
            <span className="ml-auto inline-flex h-8 items-center gap-1 px-2 text-[0.7rem] text-ink-muted">
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
              <span>Primary source unverified</span>
            </span>
          )}
        </div>
      </header>

      <div className="space-y-5 pt-5">
        {/* B. What is [actual product or model name]? — clean typography, visible by default */}
        {whatIsBody && (
          <section>
            <h3 className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-muted">
              {item.whatIsIt.trim() ? whatIsHeading : "Overview"}
            </h3>
            <p className="mt-1.5 max-w-[76ch] text-[0.96rem] leading-relaxed text-ink">
              {whatIsBody}
            </p>
          </section>
        )}

        {/* C. Optional Key Highlights (only when >= 2 verified metrics exist) */}
        {showHighlights && (
          <section
            aria-label="Key highlights"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {highlights.map((metric) => (
              <div
                key={metric.label}
                className="rounded-md border border-hairline bg-canvas px-3 py-2"
              >
                <p className="text-[0.9rem] font-semibold leading-tight text-ink">
                  {metric.value}
                </p>
                <p className="mt-0.5 text-[0.68rem] text-ink-muted">
                  {metric.label}
                </p>
              </div>
            ))}
          </section>
        )}

        {/* D. What's new? & Why it matters — side-by-side on desktop, stacked on mobile */}
        <section className="grid gap-5 border-t border-hairline pt-4 md:grid-cols-2 md:gap-6">
          <div>
            <h3 className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-muted">
              What&apos;s new?
            </h3>
            <div className="mt-1.5 space-y-2 text-[0.92rem] leading-relaxed text-ink">
              {whatsNewBody ? (
                splitReadableParagraphs(whatsNewBody).map((p, i) => (
                  <p key={i}>{p}</p>
                ))
              ) : (
                <p className="text-ink-muted">Not recorded.</p>
              )}
            </div>
          </div>

          <div className="border-t border-hairline pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <h3 className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-muted">
              Why it matters
            </h3>
            <div className="mt-1.5 space-y-2 text-[0.92rem] leading-relaxed text-ink-secondary">
              {item.businessRelevance ? (
                splitReadableParagraphs(item.businessRelevance).map((p, i) => (
                  <p key={i}>{p}</p>
                ))
              ) : (
                <p className="text-ink-muted">Not recorded.</p>
              )}
            </div>
          </div>
        </section>

        {/* E. Example & How can we use it? — one cohesive lightly bordered section */}
        {(item.example || item.clientApplication) && (
          <section className="rounded-lg border border-[var(--example-border)] bg-[var(--example-bg)]/45">
            <div className="grid divide-y divide-[var(--example-border)] md:grid-cols-2 md:divide-x md:divide-y-0">
              {item.example && (
                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-accent-blue">
                      <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Example</span>
                    </h3>
                    <span className="text-[0.66rem] font-medium text-ink-muted">
                      {item.exampleKind === "documented"
                        ? "Documented"
                        : "Hypothetical"}
                    </span>
                  </div>
                  <div className="mt-2 space-y-2 text-[0.9rem] leading-relaxed text-ink-secondary">
                    {splitReadableParagraphs(item.example).map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                </div>
              )}

              {item.clientApplication && (
                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-accent-navy">
                      <BriefcaseBusiness
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>How can we use it?</span>
                    </h3>
                    <button
                      type="button"
                      onClick={handleCopyClient}
                      className="inline-flex items-center gap-1 text-[0.68rem] font-medium text-accent-blue hover:underline"
                    >
                      {copiedKey === "client" ? (
                        <Check className="h-3 w-3 text-accent-green" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>
                        {copiedKey === "client" ? "Copied" : "Copy discussion note"}
                      </span>
                    </button>
                  </div>
                  <div className="mt-2 space-y-2 text-[0.9rem] leading-relaxed text-ink-secondary">
                    {splitReadableParagraphs(item.clientApplication).map(
                      (p, i) => (
                        <p key={i}>{p}</p>
                      ),
                    )}
                  </div>
                  <p className="mt-3 text-[0.68rem] leading-relaxed text-ink-muted">
                    Potential applications require technical, security and
                    commercial validation before client commitments.
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* F. Compact Research Intelligence Tabs (default: Comparison) */}
        <section className="pt-1">
          <div
            role="tablist"
            aria-label="Research intelligence"
            className="flex items-center gap-1 overflow-x-auto border-b border-hairline no-scrollbar"
          >
            {RESEARCH_TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`${tabBaseId}-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`${tabBaseId}-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative whitespace-nowrap px-3 py-2 text-xs font-medium transition-colors ${
                    selected ? "text-ink" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                  {selected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 bottom-0 h-[2px] rounded-t bg-[var(--hb-blue)]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab Panel 1: Comparison (Column Z) */}
          <div
            id={`${tabBaseId}-panel-comparison`}
            role="tabpanel"
            aria-labelledby={`${tabBaseId}-tab-comparison`}
            hidden={activeTab !== "comparison"}
            className="pt-4"
          >
            {!item.competitiveComparison.trim() ? (
              <p className="text-sm text-ink-muted">
                No competitive comparison recorded for this item.
              </p>
            ) : tokenComparison ? (
              <div className="space-y-4">
                <div className="overflow-x-auto rounded-lg border border-hairline">
                  <table className="w-full min-w-[440px] text-left text-xs">
                    <thead className="border-b border-hairline bg-canvas text-[0.68rem] uppercase tracking-wider text-ink-muted">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Model
                        </th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">
                          Input / 1M
                        </th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">
                          Output / 1M
                        </th>
                        {tokenComparison.rows.some((r) => r.cached !== undefined) && (
                          <th scope="col" className="px-3 py-2 text-right font-medium">
                            Cached / 1M
                          </th>
                        )}
                        <th scope="col" className="px-3 py-2 font-medium">
                          Relative output cost
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {tokenComparison.rows.map((row) => {
                        const highlighted = isTargetModelRow(row.model);
                        const pct = Math.max(
                          4,
                          Math.round((row.output / maxOutputPrice) * 100),
                        );
                        return (
                          <tr
                            key={row.model}
                            className={highlighted ? "bg-[var(--example-bg)]/50" : ""}
                          >
                            <td className="px-3 py-2 font-medium text-ink">
                              {row.model}
                              {row.rawNote && (
                                <span className="block text-[0.66rem] font-normal text-ink-muted">
                                  {row.rawNote}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums text-ink-secondary">
                              {formatUsd(row.input)}
                            </td>
                            <td className="px-3 py-2 text-right font-medium tabular-nums text-ink">
                              {formatUsd(row.output)}
                            </td>
                            {tokenComparison.rows.some(
                              (r) => r.cached !== undefined,
                            ) && (
                              <td className="px-3 py-2 text-right tabular-nums text-ink-muted">
                                {row.cached !== undefined ? formatUsd(row.cached) : "—"}
                              </td>
                            )}
                            <td className="w-36 px-3 py-2">
                              <div
                                className="h-2 w-full overflow-hidden rounded-full bg-subtle"
                                aria-hidden="true"
                              >
                                <div
                                  className={`h-full rounded-full ${
                                    highlighted
                                      ? "bg-[var(--hb-blue)]"
                                      : "bg-[var(--border-strong)]"
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {tokenComparison.caveat && (
                  <div className="space-y-1.5 text-[0.86rem] leading-relaxed text-ink-secondary">
                    {splitReadableParagraphs(tokenComparison.caveat).map(
                      (p, i) => (
                        <p key={i}>{p}</p>
                      ),
                    )}
                  </div>
                )}
              </div>
            ) : callComparison ? (
              <div className="space-y-4">
                <div className="overflow-x-auto rounded-lg border border-hairline">
                  <table className="w-full min-w-[360px] text-left text-xs">
                    <thead className="border-b border-hairline bg-canvas text-[0.68rem] uppercase tracking-wider text-ink-muted">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Service
                        </th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">
                          USD / 1,000 calls
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Relative cost
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {callComparison.rows.map((row) => {
                        const pct = Math.max(
                          5,
                          Math.round((row.pricePer1k / maxCallPrice) * 100),
                        );
                        const highlighted =
                          row.service.toLowerCase().includes("direct") ||
                          isTargetModelRow(row.service);
                        return (
                          <tr
                            key={row.service}
                            className={highlighted ? "bg-[var(--example-bg)]/50" : ""}
                          >
                            <td className="px-3 py-2 font-medium text-ink">
                              {row.service}
                            </td>
                            <td className="px-3 py-2 text-right font-medium tabular-nums text-ink">
                              {formatUsd(row.pricePer1k)}
                            </td>
                            <td className="w-40 px-3 py-2">
                              <div
                                className="h-2 w-full overflow-hidden rounded-full bg-subtle"
                                aria-hidden="true"
                              >
                                <div
                                  className={`h-full rounded-full ${
                                    highlighted
                                      ? "bg-[var(--hb-blue)]"
                                      : "bg-[var(--border-strong)]"
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-1.5 text-[0.86rem] leading-relaxed text-ink-secondary">
                  {splitReadableParagraphs(item.competitiveComparison).map(
                    (p, i) => (
                      <p key={i}>{p}</p>
                    ),
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-[0.9rem] leading-relaxed text-ink-secondary">
                {splitReadableParagraphs(item.competitiveComparison).map(
                  (p, i) => (
                    <p key={i}>{p}</p>
                  ),
                )}
              </div>
            )}
          </div>

          {/* Tab Panel 2: Availability & pricing (Columns K & L) */}
          <div
            id={`${tabBaseId}-panel-availability`}
            role="tabpanel"
            aria-labelledby={`${tabBaseId}-tab-availability`}
            hidden={activeTab !== "availability"}
            className="pt-4"
          >
            {availPricing.access.length === 0 &&
            availPricing.pricing.length === 0 &&
            availPricing.caveats.length === 0 ? (
              <p className="text-sm text-ink-muted">
                Availability and pricing details are not recorded for this item.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-hairline bg-canvas p-3.5">
                  <h4 className="text-[0.68rem] font-semibold uppercase tracking-wider text-ink-muted">
                    Access &amp; availability
                  </h4>
                  {availPricing.access.length > 0 ? (
                    <ul className="mt-2 space-y-1.5 text-[0.86rem] leading-relaxed text-ink-secondary">
                      {availPricing.access.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-ink-muted">
                      See caveats below — confirmed access not established.
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-hairline bg-canvas p-3.5">
                  <h4 className="text-[0.68rem] font-semibold uppercase tracking-wider text-ink-muted">
                    Pricing &amp; billing
                  </h4>
                  {availPricing.pricing.length > 0 ? (
                    <ul className="mt-2 space-y-1.5 text-[0.86rem] leading-relaxed text-ink-secondary">
                      {availPricing.pricing.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-ink-muted">
                      Confirmed pricing not disclosed in the stored record.
                    </p>
                  )}
                </div>

                {availPricing.caveats.length > 0 && (
                  <div className="rounded-lg border border-[var(--demo-border)] bg-[var(--demo-bg)]/50 p-3.5 md:col-span-2">
                    <h4 className="text-[0.68rem] font-semibold uppercase tracking-wider text-[var(--demo-ink)]">
                      Unconfirmed / caveats
                    </h4>
                    <ul className="mt-1.5 space-y-1 text-[0.84rem] leading-relaxed text-ink-secondary">
                      {availPricing.caveats.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Tab Panel 3: Technical details (Column I) */}
          <div
            id={`${tabBaseId}-panel-technical`}
            role="tabpanel"
            aria-labelledby={`${tabBaseId}-tab-technical`}
            hidden={activeTab !== "technical"}
            className="space-y-4 pt-4"
          >
            {vendorBenchmarks && (
              <div className="rounded-lg border border-hairline bg-canvas p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-[0.7rem] font-semibold uppercase tracking-wider text-ink">
                    Reported benchmarks vs {vendorBenchmarks.baselineLabel}
                  </h4>
                  <span className="rounded-full border border-hairline bg-surface px-2 py-0.5 text-[0.65rem] font-medium text-ink-muted">
                    Vendor-reported · Not independently verified
                  </span>
                </div>
                <div className="mt-3 space-y-3">
                  {vendorBenchmarks.rows.map((row) => {
                    const currPct = Math.round(
                      (row.currentScore / maxBenchScore) * 100,
                    );
                    const basePct = Math.round(
                      (row.baselineScore / maxBenchScore) * 100,
                    );
                    return (
                      <div key={row.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-ink">{row.name}</span>
                          <span className="tabular-nums text-ink-secondary">
                            <strong className="text-accent-blue">
                              {row.currentScore}
                            </strong>{" "}
                            <span className="text-ink-muted">
                              vs {row.baselineScore}
                            </span>
                          </span>
                        </div>
                        <div
                          className="space-y-1"
                          aria-hidden="true"
                        >
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                            <div
                              className="h-full rounded-full bg-[var(--hb-blue)]"
                              style={{ width: `${currPct}%` }}
                            />
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                            <div
                              className="h-full rounded-full bg-[var(--border-strong)]"
                              style={{ width: `${basePct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {item.detailedAnalysis.trim() ? (
              <div className="space-y-2 text-[0.9rem] leading-relaxed text-ink-secondary">
                {splitReadableParagraphs(item.detailedAnalysis).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                No additional technical analysis recorded for this item.
              </p>
            )}
          </div>
        </section>

        {/* G. Expandable Sources & references */}
        <section className="pt-1">
          <details className="hb-details">
            <summary>
              <ChevronDown className="hb-chevron" aria-hidden="true" />
              <span>Sources &amp; references ({totalSources})</span>
            </summary>
            <div className="space-y-2.5 pb-4 pl-6 text-xs">
              {!item.primarySourceUrl && (
                <p className="flex items-start gap-1.5 rounded-md border border-[var(--demo-border)] bg-[var(--demo-bg)]/50 px-3 py-2 text-[var(--demo-ink)]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    No verified primary source URL is recorded for this historical
                    entry. Confirm against official vendor documentation before
                    citing externally.
                  </span>
                </p>
              )}

              {item.sources.length > 0 ? (
                <ul className="divide-y divide-[var(--border)] rounded-lg border border-hairline bg-canvas">
                  {item.sources.map((source) => (
                    <li
                      key={source.url}
                      className="flex flex-wrap items-start justify-between gap-2 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-accent-blue hover:underline"
                        >
                          <span>{source.title}</span>
                          <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                        {(source.publishedAt || source.notes) && (
                          <p className="mt-0.5 text-[0.7rem] text-ink-muted">
                            {source.publishedAt &&
                              `Published ${formatIstDate(source.publishedAt)}`}
                            {source.publishedAt && source.notes && " · "}
                            {source.notes}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded bg-subtle px-2 py-0.5 text-[0.65rem] font-medium text-ink-secondary">
                        {source.sourceType}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : item.primarySourceUrl ? (
                <a
                  href={item.primarySourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-accent-blue hover:underline"
                >
                  <span>{item.primarySourceUrl}</span>
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </details>
        </section>

        {/* Tags, related & reviewed metadata */}
        {(item.topicTags.length > 0 ||
          relatedItems.length > 0 ||
          item.updatedAtIso ||
          item.sourcePublishedAtIso) && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {item.topicTags.map((tag) => (
                <Link
                  key={tag}
                  href={`/news?topic=${encodeURIComponent(tag)}`}
                  className="rounded-full bg-subtle px-2.5 py-0.5 text-[0.7rem] font-medium text-ink-secondary transition-colors hover:text-accent-blue"
                >
                  #{tag}
                </Link>
              ))}
            </div>

            {relatedItems.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-[0.72rem] text-ink-muted">
                <span>Related:</span>
                {relatedItems.slice(0, 2).map((rel) =>
                  onSelectRelated ? (
                    <button
                      key={rel.newsId}
                      type="button"
                      onClick={() => {
                        setActiveTab("comparison");
                        onSelectRelated(rel);
                      }}
                      className="max-w-[200px] truncate font-medium text-accent-blue hover:underline"
                      title={rel.headline}
                    >
                      {rel.productOrModel || rel.headline}
                    </button>
                  ) : (
                    <Link
                      key={rel.newsId}
                      href={`/news/${encodeURIComponent(rel.newsId)}`}
                      className="max-w-[200px] truncate font-medium text-accent-blue hover:underline"
                      title={rel.headline}
                    >
                      {rel.productOrModel || rel.headline}
                    </Link>
                  ),
                )}
              </div>
            )}
          </div>
        )}

        {/* Prev / Next + metadata footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-3 text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            {onPrev && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("comparison");
                  onPrev();
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline bg-canvas px-2.5 font-medium text-ink-secondary transition-colors hover-surface hover:text-ink"
                title={prevTitle}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Previous</span>
              </button>
            )}
            {onNext && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("comparison");
                  onNext();
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline bg-canvas px-2.5 font-medium text-ink-secondary transition-colors hover-surface hover:text-ink"
                title={nextTitle}
              >
                <span>Next</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[0.68rem]">
            {item.updatedAtIso && (
              <span>Reviewed {formatIstDateTime(item.updatedAtIso)}</span>
            )}
            <span>{item.newsId}</span>
            {showPermalink && (
              <Link
                href={`/news/${encodeURIComponent(item.newsId)}`}
                className="text-accent-blue hover:underline"
              >
                Permalink
              </Link>
            )}
          </div>
        </footer>
      </div>
    </article>
  );
}
