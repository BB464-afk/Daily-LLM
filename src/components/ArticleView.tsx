"use client";

import {
  ArrowLeft,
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
import { useState } from "react";
import { formatIstDate, formatIstDateTime } from "@/lib/dates";
import {
  formatArticleSummaryText,
  formatClientDiscussionText,
} from "@/lib/search";
import type { NewsItem } from "@/lib/types";
import { usePreferences } from "./PreferencesProvider";

interface ArticleViewProps {
  item: NewsItem;
  allNews?: NewsItem[];
  onBack?: () => void;
  backLabel?: string;
  onSelectRelated?: (item: NewsItem) => void;
  showPermalink?: boolean;
}

function renderParagraphs(text: string) {
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    const labeled = /^([A-Za-z][A-Za-z\s-]{1,28}):\s+([\s\S]+)$/.exec(block);
    if (labeled && labeled[1] && labeled[2]) {
      return (
        <p key={index}>
          <strong className="font-medium text-ink">{labeled[1]}:</strong>{" "}
          {labeled[2]}
        </p>
      );
    }
    return <p key={index}>{block}</p>;
  });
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

export function ArticleView({
  item,
  allNews = [],
  onBack,
  backLabel = "Back to brief",
  onSelectRelated,
  showPermalink = true,
}: ArticleViewProps) {
  const { isSaved, isRead, toggleSaved, toggleRead, hydrated } =
    usePreferences();
  const [feedback, setFeedback] = useState<string | null>(null);

  const saved = hydrated && isSaved(item.newsId);
  const read = hydrated && isRead(item.newsId);

  const relatedItems = item.relatedNewsIds
    .map((id) => allNews.find((candidate) => candidate.newsId === id))
    .filter((candidate): candidate is NewsItem => Boolean(candidate));

  function showToast(label: string) {
    setFeedback(label);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === label ? null : prev));
    }, 2400);
  }

  async function handleCopySummary() {
    const ok = await copyToClipboard(formatArticleSummaryText(item));
    showToast(ok ? "Summary copied" : "Copy failed");
  }

  async function handleCopyClient() {
    const ok = await copyToClipboard(formatClientDiscussionText(item));
    showToast(
      ok ? "Client discussion note copied" : "Copy failed",
    );
  }

  async function handleShareLink() {
    const url = `${window.location.origin}/news/${encodeURIComponent(item.newsId)}`;
    const ok = await copyToClipboard(url);
    showToast(ok ? "Article link copied" : "Copy failed");
  }

  const isHighPriority = /high|critical|p1/i.test(item.priority);

  return (
    <article className="mx-auto w-full max-w-[760px]" aria-labelledby={`headline-${item.newsId}`}>
      {/* Mobile / detail back control */}
      {onBack && (
        <div className="mb-5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-sm font-medium text-ink-secondary transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
        </div>
      )}

      {/* Meta kicker row */}
      <header className="border-b border-hairline pb-5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs font-medium text-ink-muted">
          {isHighPriority && (
            <span className="inline-flex items-center gap-1 text-accent-brand">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[var(--hb-crimson)]"
              />
              Key update
            </span>
          )}
          {item.provider && (
            <span className="text-ink-secondary">{item.provider}</span>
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

        {/* 1. Headline */}
        <h2
          id={`headline-${item.newsId}`}
          className="font-editorial mt-3 text-[1.85rem] font-bold leading-[1.2] tracking-[-0.015em] text-ink sm:text-[2.15rem]"
        >
          {item.headline}
        </h2>

        {/* Compact editorial action bar */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const nowSaved = toggleSaved(item.newsId);
              showToast(nowSaved ? "Saved" : "Removed from Saved");
            }}
            aria-pressed={saved}
            className={`inline-flex h-8.5 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ${
              saved
                ? "border-[var(--hb-navy-deep)] bg-[var(--hb-navy-deep)] text-white"
                : "border-hairline bg-surface text-ink-secondary hover-surface hover:text-ink"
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
            onClick={() => {
              const nowRead = toggleRead(item.newsId);
              showToast(nowRead ? "Marked as read" : "Marked as unread");
            }}
            aria-pressed={read}
            className={`inline-flex h-8.5 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ${
              read
                ? "border-[var(--accent-green)]/40 bg-subtle text-accent-green"
                : "border-hairline bg-surface text-ink-secondary hover-surface hover:text-ink"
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
            onClick={handleCopySummary}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-md border border-hairline bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover-surface hover:text-ink"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy summary</span>
          </button>

          <button
            type="button"
            onClick={handleCopyClient}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-md border border-hairline bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover-surface hover:text-ink"
          >
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy for client</span>
          </button>

          {showPermalink && (
            <button
              type="button"
              onClick={handleShareLink}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-md border border-hairline bg-surface px-2.5 text-xs font-medium text-ink-secondary transition-colors hover-surface hover:text-ink"
              aria-label="Copy shareable link to this announcement"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Share link</span>
            </button>
          )}

          {item.primarySourceUrl && (
            <a
              href={item.primarySourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8.5 items-center gap-1.5 rounded-md border border-hairline bg-surface px-2.5 text-xs font-medium text-accent-blue transition-colors hover-surface"
            >
              <span>Original source</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        {/* Polite live region for copy/save feedback */}
        <div
          role="status"
          aria-live="polite"
          className="min-h-[1.25rem] pt-2 text-xs font-medium text-accent-blue"
        >
          {feedback && (
            <span className="inline-flex items-center gap-1">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {feedback}
            </span>
          )}
        </div>
      </header>

      {/* Main editorial sections in required reading order */}
      <div className="space-y-8 pt-6">
        {/* 2. What happened? */}
        <section>
          <h3 className="font-editorial text-xl font-bold text-ink">
            What happened?
          </h3>
          <div className="article-prose mt-2.5">
            {item.quickSummary ? (
              renderParagraphs(item.quickSummary)
            ) : (
              <p className="text-ink-muted italic">
                No summary has been recorded for this announcement yet.
              </p>
            )}
          </div>
        </section>

        {/* 3. Why does it matter? */}
        {item.businessRelevance && (
          <section>
            <h3 className="font-editorial text-xl font-bold text-ink">
              Why does it matter?
            </h3>
            <div className="article-prose mt-2.5">
              {renderParagraphs(item.businessRelevance)}
            </div>
          </section>
        )}

        {/* 4. Example — HB Pulse Signature Callout */}
        {item.example && (
          <section className="hb-example-callout rounded-lg p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-editorial inline-flex items-center gap-2 text-xl font-bold text-ink">
                <Lightbulb
                  className="h-5 w-5 shrink-0 text-accent-blue"
                  aria-hidden="true"
                />
                <span>Example</span>
              </h3>
              <span className="rounded-full border border-[var(--example-border)] bg-surface px-2.5 py-0.5 text-[0.7rem] font-medium text-ink-secondary">
                {item.exampleKind === "documented"
                  ? "Documented implementation"
                  : "Hypothetical example"}
              </span>
            </div>
            <div className="article-prose mt-3">
              {renderParagraphs(item.example)}
            </div>
          </section>
        )}

        {/* 5. How can we use it? */}
        {item.clientApplication && (
          <section className="hb-client-callout rounded-lg p-5 sm:p-6">
            <h3 className="font-editorial inline-flex items-center gap-2 text-xl font-bold text-ink">
              <BriefcaseBusiness
                className="h-5 w-5 shrink-0 text-accent-navy"
                aria-hidden="true"
              />
              <span>How can we use it?</span>
            </h3>
            <div className="article-prose mt-3">
              {renderParagraphs(item.clientApplication)}
            </div>
            <p className="mt-4 border-t border-[var(--client-border)] pt-3 text-xs text-ink-muted">
              Discussion guide based on internal research notes. Validate scope,
              security, and expected outcomes during discovery before making
              client commitments.
            </p>
          </section>
        )}

        {/* 6. Technical details and sources (progressive disclosure) */}
        <section>
          <h3 className="font-editorial mb-3 text-xl font-bold text-ink">
            Technical details and sources
          </h3>

          <div>
            {item.detailedAnalysis && (
              <details className="hb-details">
                <summary>
                  <ChevronDown className="hb-chevron" aria-hidden="true" />
                  <span>Detailed technical analysis &amp; limitations</span>
                </summary>
                <div className="article-prose pb-5 pl-6">
                  {renderParagraphs(item.detailedAnalysis)}
                </div>
              </details>
            )}

            {(item.availabilityStatus ||
              item.pricingAccess ||
              item.sourcePublishedAtIso ||
              item.updatedAtIso) && (
              <details className="hb-details">
                <summary>
                  <ChevronDown className="hb-chevron" aria-hidden="true" />
                  <span>Availability, pricing &amp; release details</span>
                </summary>
                <dl className="grid gap-4 pb-5 pl-6 text-sm sm:grid-cols-2">
                  {item.availabilityStatus && (
                    <div>
                      <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                        Release status
                      </dt>
                      <dd className="mt-1 text-ink-secondary">
                        {item.availabilityStatus}
                      </dd>
                    </div>
                  )}
                  {item.pricingAccess && (
                    <div>
                      <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                        Pricing &amp; access
                      </dt>
                      <dd className="mt-1 text-ink-secondary">
                        {item.pricingAccess}
                      </dd>
                    </div>
                  )}
                  {item.sourcePublishedAtIso && (
                    <div>
                      <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                        Source published
                      </dt>
                      <dd className="mt-1 text-ink-secondary">
                        {formatIstDateTime(item.sourcePublishedAtIso)}
                      </dd>
                    </div>
                  )}
                  {item.updatedAtIso && (
                    <div>
                      <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                        Last reviewed
                      </dt>
                      <dd className="mt-1 text-ink-secondary">
                        {formatIstDateTime(item.updatedAtIso)}
                      </dd>
                    </div>
                  )}
                </dl>
              </details>
            )}

            <details className="hb-details" open={!item.detailedAnalysis}>
              <summary>
                <ChevronDown className="hb-chevron" aria-hidden="true" />
                <span>
                  Sources &amp; references (
                  {Math.max(
                    item.sources.length,
                    item.primarySourceUrl ? 1 : 0,
                  )}
                  )
                </span>
              </summary>
              <div className="space-y-3 pb-5 pl-6 text-sm">
                {item.sources.length > 0 ? (
                  <ul className="space-y-2.5">
                    {item.sources.map((source) => (
                      <li
                        key={source.url}
                        className="rounded-md border border-hairline bg-surface p-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-accent-blue hover:underline"
                          >
                            <span>{source.title}</span>
                            <ArrowUpRight
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                          <span className="rounded bg-subtle px-2 py-0.5 text-[0.68rem] font-medium text-ink-muted">
                            {source.sourceType}
                          </span>
                        </div>
                        {(source.notes || source.publishedAt) && (
                          <p className="mt-1 text-xs text-ink-muted">
                            {source.publishedAt && (
                              <span>
                                Published {formatIstDate(source.publishedAt)}
                              </span>
                            )}
                            {source.publishedAt && source.notes && " · "}
                            {source.notes}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : item.primarySourceUrl ? (
                  <a
                    href={item.primarySourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-accent-blue hover:underline"
                  >
                    <span>{item.primarySourceUrl}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  <p className="text-ink-muted">
                    No external source link was attached to this entry.
                  </p>
                )}
              </div>
            </details>
          </div>
        </section>

        {/* Topics & Audience tags */}
        {(item.topicTags.length > 0 || item.audienceTags.length > 0) && (
          <section className="border-t border-hairline pt-6">
            <div className="flex flex-wrap items-center gap-2">
              {item.topicTags.map((tag) => (
                <Link
                  key={tag}
                  href={`/news?topic=${encodeURIComponent(tag)}`}
                  className="rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-ink-secondary transition-colors hover:border-[var(--hb-blue)] hover:text-accent-blue"
                >
                  {tag}
                </Link>
              ))}
            </div>
            {item.audienceTags.length > 0 && (
              <p className="mt-3 text-xs text-ink-muted">
                Useful for:{" "}
                <span className="text-ink-secondary">
                  {item.audienceTags.join(" · ")}
                </span>
              </p>
            )}
          </section>
        )}

        {/* Related announcements */}
        {relatedItems.length > 0 && (
          <section className="border-t border-hairline pt-6">
            <h3 className="font-editorial text-lg font-bold text-ink">
              Related announcements
            </h3>
            <ul className="mt-3 divide-y divide-[var(--border)]">
              {relatedItems.map((rel) => (
                <li key={rel.newsId}>
                  {onSelectRelated ? (
                    <button
                      type="button"
                      onClick={() => onSelectRelated(rel)}
                      className="group flex w-full items-start justify-between gap-3 py-3 text-left transition-colors"
                    >
                      <span>
                        <span className="block text-xs text-ink-muted">
                          {rel.provider} · {formatIstDate(rel.announcementDateIst)}
                        </span>
                        <span className="font-editorial mt-0.5 block text-base font-bold text-ink group-hover:text-accent-blue">
                          {rel.headline}
                        </span>
                      </span>
                      <ArrowUpRight
                        className="mt-2 h-4 w-4 shrink-0 text-ink-muted group-hover:text-accent-blue"
                        aria-hidden="true"
                      />
                    </button>
                  ) : (
                    <Link
                      href={`/news/${encodeURIComponent(rel.newsId)}`}
                      className="group flex items-start justify-between gap-3 py-3 transition-colors"
                    >
                      <span>
                        <span className="block text-xs text-ink-muted">
                          {rel.provider} · {formatIstDate(rel.announcementDateIst)}
                        </span>
                        <span className="font-editorial mt-0.5 block text-base font-bold text-ink group-hover:text-accent-blue">
                          {rel.headline}
                        </span>
                      </span>
                      <ArrowUpRight
                        className="mt-2 h-4 w-4 shrink-0 text-ink-muted group-hover:text-accent-blue"
                        aria-hidden="true"
                      />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Stable reference footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4 text-xs text-ink-muted">
          <span>
            News ID: <code className="text-ink-secondary">{item.newsId}</code>
          </span>
          {showPermalink && (
            <Link
              href={`/news/${encodeURIComponent(item.newsId)}`}
              className="text-accent-blue hover:underline"
            >
              Open permalink
            </Link>
          )}
        </footer>
      </div>
    </article>
  );
}
