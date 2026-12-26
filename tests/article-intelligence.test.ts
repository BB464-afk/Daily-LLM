import { describe, expect, it } from "vitest";
import {
  extractCallPricingComparison,
  extractKeyHighlights,
  extractTokenPricingComparison,
  extractVendorBenchmarks,
  getWhatIsHeading,
  parseAvailabilityPricing,
} from "@/lib/article-intelligence";
import { formatTeamsBriefText, formatClientDiscussionText, searchNews } from "@/lib/search";
import { parseRepositorySheets } from "@/lib/validation";

describe("enriched A:Z sheet mapping & article intelligence", () => {
  it("parses columns X, Y, Z by header name and keeps legacy rows without X/Y/Z valid", () => {
    const parsed = parseRepositorySheets({
      editionRows: [
        ["Edition ID", "Edition date (IST)", "Edition title", "Publication status"],
        ["ED-TEST", "2026-12-26", "Test Brief", "Published"],
      ],
      newsRows: [
        [
          "News ID",
          "Edition ID",
          "Announcement date (IST)",
          "Provider",
          "Product / model",
          "Headline",
          "Quick summary",
          "Detailed analysis",
          "Business relevance",
          "Availability / release status",
          "Pricing / access",
          "Primary source URL",
          "Verification status",
          "Publication status",
          "Example",
          "Client application",
          "What is the tool / model?",
          "What's new?",
          "Competitive comparison",
        ],
        [
          "N-ENRICHED",
          "ED-TEST",
          "2026-12-26",
          "ExampleLab",
          "Alpha 2.0",
          "Alpha 2.0 open-weight release",
          "Short summary.",
          "Vendor reports BenchA 39 vs 19.1, BenchB 78.7 vs 64.4 vs Alpha 1.0.",
          "Reduces evaluation friction.",
          "Downloadable MIT weights; hosted API unconfirmed.",
          "$0.30 input, $0.90 output, $0.06 cached per million tokens.",
          "https://example.com/alpha-2",
          "Verified",
          "Published",
          "Hypothetical example: A QA team evaluates manuals safely.",
          "Explore POC with approved data.",
          "Alpha 2.0 is a multimodal reasoning model.",
          "Supports one million context tokens and has 560 billion total parameters, with 25 billion active per token under MIT.",
          "DeepInfra Alpha $0.30 input/$0.90 output/$0.06 cached; Beta $0.30/$1.20; Gamma $2/$10. Different capability tiers.",
        ],
        [
          "N-LEGACY",
          "ED-TEST",
          "2026-12-25",
          "LegacyCorp",
          "",
          "Legacy row without XYZ",
          "Only quick summary.",
          "",
          "Matters for ops.",
          "GA",
          "Not disclosed",
          "",
          "Verified",
          "Published",
          "",
          "",
          "",
          "",
          "",
        ],
      ],
      sourceRows: [],
    });

    expect(parsed.news).toHaveLength(2);
    const enriched = parsed.news.find((n) => n.newsId === "N-ENRICHED")!;
    const legacy = parsed.news.find((n) => n.newsId === "N-LEGACY")!;

    // Dynamic headings
    expect(getWhatIsHeading(enriched)).toBe("What is Alpha 2.0?");
    expect(getWhatIsHeading(legacy)).toBe("What is LegacyCorp's announcement?");

    // Key highlights extracted only from explicitly stated specs
    const highlights = extractKeyHighlights(enriched);
    expect(highlights.map((h) => h.value)).toEqual([
      "1M tokens",
      "560B (25B active)",
      "MIT licence",
      "$0.30 / $0.90",
    ]);
    // Legacy row yields no fabricated highlights
    expect(extractKeyHighlights(legacy)).toEqual([]);

    // Structured pricing comparison
    const pricing = extractTokenPricingComparison(enriched.competitiveComparison);
    expect(pricing?.rows).toHaveLength(3);
    expect(pricing?.rows[0]?.input).toBe(0.3);
    expect(pricing?.rows[0]?.output).toBe(0.9);
    expect(pricing?.rows[0]?.cached).toBe(0.06);

    // Vendor benchmark pairs
    const benches = extractVendorBenchmarks(enriched.detailedAnalysis);
    expect(benches?.baselineLabel).toBe("Alpha 1.0");
    expect(benches?.rows).toHaveLength(2);

    // Availability & pricing split separates caveats
    const avail = parseAvailabilityPricing(
      enriched.availabilityStatus,
      enriched.pricingAccess,
    );
    expect(avail.caveats.some((c) => c.toLowerCase().includes("unconfirmed"))).toBe(true);
    expect(avail.pricing.length).toBeGreaterThan(0);

    // Reading time uses full article text (not just quick summary)
    expect(enriched.estimatedMinutes).toBeGreaterThanOrEqual(legacy.estimatedMinutes);

    // Copy for Teams includes all required sections in exact order
    const teamsText = formatTeamsBriefText(enriched, "26 December 2026");
    const order = [
      "Alpha 2.0 open-weight release",
      "Announcement date: 26 December 2026",
      "What is Alpha 2.0?",
      "What's new?",
      "Example (hypothetical)",
      "Why it matters",
      "Availability",
      "Competitive comparison",
      "Source",
      "https://example.com/alpha-2",
    ];
    let lastPos = -1;
    for (const marker of order) {
      const idx = teamsText.indexOf(marker);
      expect(idx).toBeGreaterThan(lastPos);
      lastPos = idx;
    }

    // Missing source honesty in Copy for Teams
    const legacyTeams = formatTeamsBriefText(legacy, "25 December 2026");
    expect(legacyTeams).toContain("No verified primary source URL recorded");

    // Client note stays separate and includes validation disclaimer
    const clientNote = formatClientDiscussionText(enriched);
    expect(clientNote).toContain("Explore POC with approved data.");
    expect(clientNote).toContain("require technical, security and commercial validation");

    // Search indexes the new X, Y, Z columns
    const byComp = searchNews(parsed.news, { query: "Gamma" });
    expect(byComp.map((r) => r.item.newsId)).toEqual(["N-ENRICHED"]);
    expect(byComp[0]?.matchedFields).toContain("competitiveComparison");
  });

  it("extracts per-1,000-call comparisons and leaves narrative comparisons unforced", () => {
    const callText =
      "Recorded direct Search API cost is $0.75 per 1,000 successful non-empty calls; server-side model search incurs model token charges only. OpenAI Web Search and Claude Web Search are recorded at $10 per 1,000 calls plus applicable model tokens.";
    const callResult = extractCallPricingComparison(callText);
    expect(callResult?.rows.length).toBeGreaterThanOrEqual(2);

    const narrativeOnly =
      "Competing CLI tools offer similar approval workflows. No equivalent price or benchmark was established.";
    expect(extractTokenPricingComparison(narrativeOnly)).toBeNull();
    expect(extractCallPricingComparison(narrativeOnly)).toBeNull();
  });
});
