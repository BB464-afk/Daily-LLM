import { describe, expect, it } from "vitest";
import { DEMO_EDITION_ROWS, DEMO_NEWS_ROWS, DEMO_SOURCE_ROWS } from "@/lib/demo-data";
import { formatIstDate, normalizeToIstDateKey } from "@/lib/dates";
import {
  classifyExampleKind,
  parseRepositorySheets,
  sanitizeExternalUrl,
} from "@/lib/validation";

describe("parseRepositorySheets", () => {
  it("handles an empty spreadsheet gracefully", () => {
    const result = parseRepositorySheets({
      newsRows: [],
      editionRows: [],
      sourceRows: [],
    });
    expect(result.editions).toEqual([]);
    expect(result.news).toEqual([]);
    expect(result.latestEdition).toBeNull();
  });

  it("filters out pending, retracted, draft, and draft-edition records", () => {
    const result = parseRepositorySheets({
      newsRows: DEMO_NEWS_ROWS,
      editionRows: DEMO_EDITION_ROWS,
      sourceRows: DEMO_SOURCE_ROWS,
    });

    // 2 published editions (draft excluded)
    expect(result.editions.map((e) => e.editionId)).toEqual([
      "ED-2026-12-20-DEMO",
      "ED-2026-12-13-DEMO",
    ]);

    // 5 valid Verified+Published news items (3 excluded)
    expect(result.news).toHaveLength(5);
    expect(result.news.some((n) => n.newsId === "HB-DEMO-UNVERIFIED")).toBe(false);
    expect(result.news.some((n) => n.newsId === "HB-DEMO-RETRACTED")).toBe(false);
    expect(result.news.some((n) => n.newsId === "HB-DEMO-DRAFT-ED")).toBe(false);

    // Sources joined cleanly onto HB-DEMO-001
    const first = result.news.find((n) => n.newsId === "HB-DEMO-001");
    expect(first?.sources).toHaveLength(2);
    expect(result.latestEdition?.editionId).toBe("ED-2026-12-20-DEMO");
  });

  it("maps columns by header name regardless of column order", () => {
    const result = parseRepositorySheets({
      editionRows: [
        ["Publication status", "Edition date (IST)", "Edition ID", "Edition title"],
        ["Published", "2026-12-21", "ED-REORDERED", "Reordered Brief"],
      ],
      newsRows: [
        [
          "Headline",
          "Publication status",
          "Verification status",
          "Edition ID",
          "News ID",
          "Primary source URL",
        ],
        [
          "Reordered headline",
          "Published",
          "Verified",
          "ED-REORDERED",
          "NEWS-REORDERED-1",
          "https://example.com/ok",
        ],
        // Unsafe javascript: URL should be stripped, not kept
        [
          "Unsafe URL test",
          "Published",
          "Verified",
          "ED-REORDERED",
          "NEWS-UNSAFE-URL",
          "javascript:alert(1)",
        ],
        // Duplicate News ID should be skipped
        [
          "Duplicate headline",
          "Published",
          "Verified",
          "ED-REORDERED",
          "NEWS-REORDERED-1",
          "https://example.com/dup",
        ],
      ],
      sourceRows: [],
    });

    expect(result.news).toHaveLength(2);
    expect(result.news[0]?.headline).toBe("Reordered headline");
    expect(result.news[1]?.primarySourceUrl).toBe("");
    expect(result.warnings.some((w) => w.includes("duplicate News ID"))).toBe(
      true,
    );
  });

  it("parses IST dates, DD/MM/YYYY, and Google Sheets serial numbers", () => {
    expect(normalizeToIstDateKey("2026-12-21")).toBe("2026-12-21");
    expect(normalizeToIstDateKey("21/12/2026")).toBe("2026-12-21");
    // UTC 2026-12-20T20:00:00Z is 2026-12-21 01:30 IST
    expect(normalizeToIstDateKey("2026-12-20T20:00:00Z")).toBe("2026-12-21");
    // Sheets serial 46377 corresponds to 2026-12-21
    const serialKey = normalizeToIstDateKey(46377);
    expect(serialKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(formatIstDate("2026-12-21", "short")).toContain("2026");
  });

  it("skips empty Published editions when selecting latestEdition", () => {
    const result = parseRepositorySheets({
      editionRows: [
        ["Edition ID", "Edition date (IST)", "Edition title", "Publication status"],
        ["ED-EMPTY", "2026-12-26", "Empty Edition", "Published"],
        ["ED-WITH-NEWS", "2026-12-25", "Active Edition", "Published"],
      ],
      newsRows: [
        ["News ID", "Edition ID", "Headline", "Verification status", "Publication status"],
        ["N-1", "ED-WITH-NEWS", "Real story", "Verified", "Published"],
      ],
      sourceRows: [],
    });

    expect(result.latestEdition?.editionId).toBe("ED-WITH-NEWS");
  });

  it("sanitizes unsafe URLs and classifies example types", () => {
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeExternalUrl("data:text/html,hi")).toBe("");
    expect(sanitizeExternalUrl("https://www.hiddenbrains.com/")).toBe(
      "https://www.hiddenbrains.com/",
    );
    expect(classifyExampleKind("Hypothetical example: A clinic...")).toBe(
      "hypothetical",
    );
    expect(
      classifyExampleKind("Documented case study: Acme Corp deployed..."),
    ).toBe("documented");
  });
});
