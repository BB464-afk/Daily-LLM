import { describe, expect, it } from "vitest";
import { resolveDailyBriefEdition } from "@/lib/editions";
import type { Edition, NewsItem } from "@/lib/types";

function makeEdition(editionId: string, editionDateIst: string): Edition {
  return {
    editionId,
    editionDateIst,
    windowStartIso: "",
    windowEndIso: "",
    title: `Brief ${editionDateIst}`,
    executiveSummary: "",
    fullReportUrl: "",
    publicationStatus: "Published",
    publishedAtIso: "",
  };
}

function makeNews(
  newsId: string,
  editionId: string,
  announcementDateIst: string,
): NewsItem {
  return {
    newsId,
    editionId,
    announcementDateIst,
    provider: "TestProvider",
    productOrModel: "Model X",
    category: "LLMs",
    headline: `Headline ${newsId}`,
    quickSummary: "Summary",
    detailedAnalysis: "",
    businessRelevance: "",
    availabilityStatus: "",
    pricingAccess: "",
    primarySourceUrl: "",
    sourcePublishedAtIso: "",
    audienceTags: [],
    topicTags: [],
    priority: "Standard",
    verificationStatus: "Verified",
    publicationStatus: "Published",
    updatedAtIso: "",
    relatedNewsIds: [],
    example: "",
    exampleKind: "general",
    clientApplication: "",
    whatIsIt: "",
    whatsNew: "",
    competitiveComparison: "",
    sources: [],
    estimatedMinutes: 1,
  };
}

describe("resolveDailyBriefEdition", () => {
  it("displays today's Published edition when it contains qualifying news", () => {
    const editions = [
      makeEdition("ED-20261226", "2026-12-26"),
      makeEdition("ED-20261225", "2026-12-25"),
    ];
    const news = [
      makeNews("N-1", "ED-20261226", "2026-12-25"),
      makeNews("N-2", "ED-20261225", "2026-12-24"),
    ];

    const result = resolveDailyBriefEdition(editions, news, "2026-12-26");
    expect(result.reason).toBe("today-with-news");
    expect(result.initialEdition?.editionId).toBe("ED-20261226");
    expect(result.mostRecentWithNews?.edition.editionId).toBe("ED-20261226");
  });

  it("displays today's zero-news Published edition with fallback link to most recent edition containing news", () => {
    const editions = [
      makeEdition("ED-20261226", "2026-12-26"),
      makeEdition("ED-20261225", "2026-12-25"),
      makeEdition("ED-20261222", "2026-12-22"),
    ];
    const news = [
      makeNews("N-1", "ED-20261225", "2026-12-26"), // Notice announcementDateIst is today, but Edition ID is yesterday
      makeNews("N-2", "ED-20261222", "2026-12-21"),
    ];

    const result = resolveDailyBriefEdition(editions, news, "2026-12-26");
    expect(result.reason).toBe("today-empty");
    expect(result.initialEdition?.editionId).toBe("ED-20261226");
    // Must link to ED-20261225 (Edition ID filtering, NOT announcementDateIst)
    expect(result.mostRecentWithNews?.edition.editionId).toBe("ED-20261225");
    expect(result.mostRecentWithNews?.count).toBe(1);
    // Zero-news edition must still be included in switcher list
    expect(result.allPublishedEditions.map((e) => [e.edition.editionId, e.count])).toEqual([
      ["ED-20261226", 0],
      ["ED-20261225", 1],
      ["ED-20261222", 1],
    ]);
  });

  it("falls back to the latest published edition with news when today's edition does not exist or is Draft", () => {
    // Only past Published editions (today's ED-20261226 absent or Draft-excluded)
    const editions = [
      makeEdition("ED-20261225", "2026-12-25"),
      makeEdition("ED-20261224", "2026-12-24"),
    ];
    const news = [makeNews("N-1", "ED-20261224", "2026-12-24")];

    const result = resolveDailyBriefEdition(editions, news, "2026-12-26");
    expect(result.reason).toBe("fallback-latest-with-news");
    expect(result.initialEdition?.editionId).toBe("ED-20261224");
    expect(result.mostRecentWithNews?.edition.editionId).toBe("ED-20261224");
    // Empty Published past edition ED-20261225 still appears in switcher
    expect(result.allPublishedEditions.map((e) => [e.edition.editionId, e.count])).toEqual([
      ["ED-20261225", 0],
      ["ED-20261224", 1],
    ]);
  });

  it("handles zero Published editions cleanly", () => {
    const result = resolveDailyBriefEdition([], [], "2026-12-26");
    expect(result.reason).toBe("no-editions");
    expect(result.initialEdition).toBeNull();
    expect(result.mostRecentWithNews).toBeNull();
    expect(result.allPublishedEditions).toEqual([]);
  });
});
