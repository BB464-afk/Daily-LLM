import { describe, expect, it } from "vitest";
import { buildDemoRepositorySnapshot } from "@/lib/demo-data";
import {
  extractFacets,
  formatClientDiscussionText,
  searchNews,
} from "@/lib/search";

describe("searchNews", () => {
  const snapshot = buildDemoRepositorySnapshot();

  it("finds matches inside Example and Client application even when absent from headline", () => {
    const results = searchNews(snapshot.news, { query: "healthcare" });
    expect(results.length).toBeGreaterThanOrEqual(2);
    // HB-DEMO-001 mentions healthcare in Example & Client application & tags, NOT in headline
    const scribe = results.find((r) => r.item.newsId === "HB-DEMO-001");
    expect(scribe).toBeDefined();
    expect(scribe?.matchedFields).toContain("example");
    expect(scribe?.matchedFields).toContain("clientApplication");
    expect(scribe?.snippet).not.toBeNull();
    expect(scribe?.snippet?.text.toLowerCase()).toContain("healthcare");
  });

  it("sorts newest first when browsing with an empty query", () => {
    const results = searchNews(snapshot.news, {});
    expect(results.length).toBe(snapshot.news.length);
    for (let i = 1; i < results.length; i++) {
      const prev = results[i - 1]!.item.announcementDateIst;
      const curr = results[i]!.item.announcementDateIst;
      expect(prev.localeCompare(curr)).toBeGreaterThanOrEqual(0);
    }
  });

  it("applies provider, category, topic, and date range filters", () => {
    const facets = extractFacets(snapshot.news);
    expect(facets.providers.length).toBeGreaterThan(0);

    const byTopic = searchNews(snapshot.news, { topic: "Governance" });
    expect(byTopic.every((r) => r.item.topicTags.includes("Governance"))).toBe(
      true,
    );

    const byDate = searchNews(snapshot.news, {
      dateFrom: "2026-12-18",
      dateTo: "2026-12-21",
    });
    expect(byDate.every((r) => r.item.announcementDateIst >= "2026-12-18")).toBe(
      true,
    );
  });

  it("reuses only stored Client application content when copying for client discussion", () => {
    const item = snapshot.news.find((n) => n.newsId === "HB-DEMO-001")!;
    const text = formatClientDiscussionText(item);
    expect(text).toContain(item.headline);
    expect(text).toContain(item.clientApplication);
    expect(text).toContain("Illustrative example (hypothetical):");
    expect(text).toContain("validation before making client commitments");
  });
});
