import type { Edition, NewsItem } from "./types";

export interface EditionWithCount {
  edition: Edition;
  count: number;
}

export type DailyBriefResolutionReason =
  | "today-with-news"
  | "today-empty"
  | "fallback-latest-with-news"
  | "no-editions";

export interface DailyBriefResolution {
  /** Initial edition shown on The Daily Brief */
  initialEdition: Edition | null;
  /** Most recent Published edition that contains >= 1 Verified+Published news item */
  mostRecentWithNews: EditionWithCount | null;
  /** All Published editions (including zero-news editions) with their news counts by Edition ID */
  allPublishedEditions: EditionWithCount[];
  /** Why initialEdition was selected */
  reason: DailyBriefResolutionReason;
}

/**
 * Counts qualifying news items strictly by `Edition ID` (never announcement date).
 */
export function countNewsByEditionId(news: NewsItem[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of news) {
    counts.set(item.editionId, (counts.get(item.editionId) ?? 0) + 1);
  }
  return counts;
}

/**
 * Resolves which edition The Daily Brief should display initially:
 * 1. If today's (IST) edition is Published and has qualifying news -> show it.
 * 2. If today's (IST) edition is Published with zero qualifying news -> show it (empty state).
 * 3. If today's edition does not exist or is still Draft -> show the most recent
 *    Published edition that contains qualifying news (with its actual date).
 */
export function resolveDailyBriefEdition(
  publishedEditions: Edition[],
  publishedNews: NewsItem[],
  todayIstKey: string,
): DailyBriefResolution {
  const counts = countNewsByEditionId(publishedNews);

  const allPublishedEditions: EditionWithCount[] = publishedEditions.map(
    (edition) => ({
      edition,
      count: counts.get(edition.editionId) ?? 0,
    }),
  );

  const mostRecentWithNews =
    allPublishedEditions.find((entry) => entry.count > 0) ?? null;

  const todayEntry =
    allPublishedEditions.find(
      (entry) => entry.edition.editionDateIst === todayIstKey,
    ) ?? null;

  if (todayEntry) {
    return {
      initialEdition: todayEntry.edition,
      mostRecentWithNews,
      allPublishedEditions,
      reason: todayEntry.count > 0 ? "today-with-news" : "today-empty",
    };
  }

  if (mostRecentWithNews) {
    return {
      initialEdition: mostRecentWithNews.edition,
      mostRecentWithNews,
      allPublishedEditions,
      reason: "fallback-latest-with-news",
    };
  }

  return {
    initialEdition: allPublishedEditions[0]?.edition ?? null,
    mostRecentWithNews: null,
    allPublishedEditions,
    reason: allPublishedEditions.length > 0 ? "today-empty" : "no-editions",
  };
}
