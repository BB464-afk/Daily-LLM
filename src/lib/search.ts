import { compareDateKeysDesc } from "./dates";
import type {
  AvailableFacets,
  NewsFilters,
  NewsItem,
  SearchMatchField,
  SearchMatchSnippet,
  SearchResult,
} from "./types";

interface FieldSpec {
  field: SearchMatchField;
  label: string;
  weight: number;
  getText: (item: NewsItem) => string;
}

const SEARCH_FIELDS: FieldSpec[] = [
  { field: "headline", label: "Headline", weight: 10, getText: (i) => i.headline },
  {
    field: "productOrModel",
    label: "Product / model",
    weight: 8,
    getText: (i) => i.productOrModel,
  },
  { field: "provider", label: "Provider", weight: 7, getText: (i) => i.provider },
  {
    field: "topicTags",
    label: "Topic",
    weight: 6,
    getText: (i) => i.topicTags.join(", "),
  },
  { field: "category", label: "Category", weight: 5, getText: (i) => i.category },
  {
    field: "audienceTags",
    label: "Audience",
    weight: 4,
    getText: (i) => i.audienceTags.join(", "),
  },
  {
    field: "quickSummary",
    label: "Quick summary",
    weight: 4,
    getText: (i) => i.quickSummary,
  },
  {
    field: "whatIsIt",
    label: "What is it",
    weight: 4,
    getText: (i) => i.whatIsIt,
  },
  {
    field: "whatsNew",
    label: "What's new",
    weight: 5,
    getText: (i) => i.whatsNew,
  },
  {
    field: "competitiveComparison",
    label: "Competitive comparison",
    weight: 4,
    getText: (i) => i.competitiveComparison,
  },
  {
    field: "example",
    label: "Example",
    weight: 5,
    getText: (i) => i.example,
  },
  {
    field: "clientApplication",
    label: "Client application",
    weight: 5,
    getText: (i) => i.clientApplication,
  },
  {
    field: "businessRelevance",
    label: "Why it matters",
    weight: 3,
    getText: (i) => i.businessRelevance,
  },
  {
    field: "detailedAnalysis",
    label: "Technical details",
    weight: 2,
    getText: (i) => i.detailedAnalysis,
  },
];

export function extractFacets(items: NewsItem[]): AvailableFacets {
  const providers = new Set<string>();
  const categories = new Set<string>();
  const topics = new Set<string>();

  for (const item of items) {
    if (item.provider) providers.add(item.provider);
    if (item.category) categories.add(item.category);
    for (const tag of item.topicTags) {
      if (tag) topics.add(tag);
    }
  }

  return {
    providers: Array.from(providers).sort((a, b) => a.localeCompare(b)),
    categories: Array.from(categories).sort((a, b) => a.localeCompare(b)),
    topics: Array.from(topics).sort((a, b) => a.localeCompare(b)),
  };
}

function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

function buildSnippet(text: string, term: string, maxLen = 150): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const lower = clean.toLowerCase();
  const idx = lower.indexOf(term.toLowerCase());
  if (idx === -1) {
    return clean.length > maxLen ? `${clean.slice(0, maxLen).trim()}…` : clean;
  }

  const start = Math.max(0, idx - 48);
  const end = Math.min(clean.length, idx + term.length + 96);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

/**
 * Searches and filters published announcements purely in-memory with zero
 * external AI or vector search services.
 *
 * - Default (empty query): sorted newest first.
 * - Active query: sorted by relevance score, tie-broken by newest first.
 * - Returns match snippets explaining *why* a result matched (e.g., inside Example).
 */
export function searchNews(
  items: NewsItem[],
  filters: NewsFilters,
): SearchResult[] {
  const query = (filters.query ?? "").trim();
  const queryLower = query.toLowerCase();
  const tokens = tokenize(query);

  const providerFilter = (filters.provider ?? "").trim().toLowerCase();
  const categoryFilter = (filters.category ?? "").trim().toLowerCase();
  const topicFilter = (filters.topic ?? "").trim().toLowerCase();
  const dateFrom = (filters.dateFrom ?? "").trim();
  const dateTo = (filters.dateTo ?? "").trim();

  const results: SearchResult[] = [];

  for (const item of items) {
    if (providerFilter && item.provider.toLowerCase() !== providerFilter) {
      continue;
    }
    if (categoryFilter && item.category.toLowerCase() !== categoryFilter) {
      continue;
    }
    if (
      topicFilter &&
      !item.topicTags.some((t) => t.toLowerCase() === topicFilter)
    ) {
      continue;
    }
    if (dateFrom && item.announcementDateIst < dateFrom) {
      continue;
    }
    if (dateTo && item.announcementDateIst > dateTo) {
      continue;
    }

    if (tokens.length === 0) {
      results.push({ item, score: 0, snippet: null, matchedFields: [] });
      continue;
    }

    let score = 0;
    const matchedFields: SearchMatchField[] = [];
    const matchedTokens = new Set<string>();
    let bestSnippet: { priority: number; snippet: SearchMatchSnippet } | null =
      null;

    // Prioritize showing a snippet explaining non-headline matches (Example, Client app, etc.)
    // when the headline itself doesn't contain the query.
    const headlineLower = item.headline.toLowerCase();
    const headlineMatchesAll = tokens.every((t) => headlineLower.includes(t));

    for (const spec of SEARCH_FIELDS) {
      const value = spec.getText(item);
      if (!value) continue;
      const lower = value.toLowerCase();

      let fieldHits = 0;
      let firstHitTerm = "";

      for (const token of tokens) {
        if (lower.includes(token)) {
          fieldHits += 1;
          matchedTokens.add(token);
          if (!firstHitTerm) firstHitTerm = token;
        }
      }

      if (fieldHits > 0) {
        matchedFields.push(spec.field);
        score += spec.weight * fieldHits;

        // Bonus for exact multi-word phrase match
        if (tokens.length > 1 && lower.includes(queryLower)) {
          score += spec.weight * 2;
        }

        // Choose the most informative snippet explaining why it matched
        const snippetPriority =
          spec.field === "headline" && headlineMatchesAll
            ? 1
            : spec.field === "example" || spec.field === "clientApplication"
              ? 6
              : spec.field === "whatsNew" || spec.field === "competitiveComparison"
                ? 5
                : spec.field === "quickSummary" ||
                    spec.field === "businessRelevance" ||
                    spec.field === "whatIsIt"
                  ? 4
                  : spec.field === "detailedAnalysis"
                    ? 3
                    : 2;

        if (!bestSnippet || snippetPriority > bestSnippet.priority) {
          bestSnippet = {
            priority: snippetPriority,
            snippet: {
              field: spec.field,
              label: spec.label,
              text: buildSnippet(value, firstHitTerm),
            },
          };
        }
      }
    }

    // Require every query token to appear somewhere in the article record
    if (matchedTokens.size === tokens.length && score > 0) {
      results.push({
        item,
        score,
        snippet: bestSnippet?.snippet ?? null,
        matchedFields,
      });
    }
  }

  if (tokens.length > 0) {
    results.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return compareDateKeysDesc(
        a.item.announcementDateIst,
        b.item.announcementDateIst,
      );
    });
  } else {
    results.sort((a, b) =>
      compareDateKeysDesc(
        a.item.announcementDateIst,
        b.item.announcementDateIst,
      ),
    );
  }

  return results;
}

/**
 * Formats the complete daily intelligence brief for pasting into Microsoft Teams.
 * Always includes every required section regardless of which research tab is selected.
 * Never exposes internal HTML or component markup.
 */
export function formatTeamsBriefText(
  item: NewsItem,
  displayDate?: string,
): string {
  const productLabel = item.productOrModel?.trim() || item.provider?.trim();
  const whatIsHeading = productLabel
    ? `What is ${productLabel}?`
    : "What is this tool / model?";

  const lines: string[] = [
    item.headline,
    `Announcement date: ${displayDate || item.announcementDateIst}`,
    "",
  ];

  // What is [product/model]? (Column X)
  if (item.whatIsIt.trim()) {
    lines.push(whatIsHeading, item.whatIsIt.trim(), "");
  } else if (item.quickSummary.trim()) {
    lines.push(whatIsHeading, item.quickSummary.trim(), "");
  }

  // What's new? (Column Y)
  if (item.whatsNew.trim()) {
    lines.push("What's new?", item.whatsNew.trim(), "");
  } else if (item.quickSummary.trim()) {
    lines.push("What's new?", item.quickSummary.trim(), "");
  }

  // Example (Column V)
  if (item.example.trim()) {
    const label =
      item.exampleKind === "documented"
        ? "Example (documented implementation)"
        : "Example (hypothetical)";
    lines.push(label, item.example.trim(), "");
  }

  // Why it matters (Column J)
  if (item.businessRelevance.trim()) {
    lines.push("Why it matters", item.businessRelevance.trim(), "");
  }

  // Availability (Column K)
  if (item.availabilityStatus.trim()) {
    lines.push("Availability", item.availabilityStatus.trim(), "");
  }

  // Competitive comparison (Column Z, plus pricing from Column L when not already included)
  const compParts: string[] = [];
  if (item.competitiveComparison.trim()) {
    compParts.push(item.competitiveComparison.trim());
  }
  const pricing = item.pricingAccess.trim();
  if (pricing) {
    const compLower = item.competitiveComparison.toLowerCase();
    const pricingLower = pricing.toLowerCase();
    const alreadyIncluded =
      compLower.length > 0 &&
      (compLower.includes(pricingLower) ||
        pricingLower
          .split(/[^a-z0-9$.]+/)
          .filter((t) => /\$\d/.test(t))
          .every((priceToken) => compLower.includes(priceToken)) &&
          /\$\d/.test(pricingLower));
    if (!alreadyIncluded) {
      compParts.push(`Pricing & access: ${pricing}`);
    }
  }
  if (compParts.length > 0) {
    lines.push("Competitive comparison", compParts.join("\n"), "");
  }

  // Source (Column M and relevant supporting links)
  const sourceUrls: string[] = [];
  if (item.primarySourceUrl.trim()) {
    sourceUrls.push(item.primarySourceUrl.trim());
  }
  for (const s of item.sources) {
    if (s.url && !sourceUrls.includes(s.url)) {
      sourceUrls.push(s.title && s.title !== s.url ? `${s.title}: ${s.url}` : s.url);
    }
  }
  if (sourceUrls.length > 0) {
    lines.push("Source", ...sourceUrls);
  } else {
    lines.push("Source", "No verified primary source URL recorded in the repository.");
  }

  return lines.join("\n").trim();
}

/**
 * Legacy alias retained for existing callers.
 */
export function formatArticleSummaryText(item: NewsItem): string {
  return formatTeamsBriefText(item);
}

/**
 * Formats stored Client application content for client/pre-sales discussions.
 * Reuses ONLY the stored spreadsheet content—never calls an AI API or invents claims.
 */
export function formatClientDiscussionText(item: NewsItem): string {
  const header = [
    `Topic: ${item.headline}`,
    [item.provider, item.productOrModel].filter(Boolean).join(" · "),
  ]
    .filter(Boolean)
    .join("\n");

  const sections = [header, ""];

  if (item.whatIsIt || item.quickSummary) {
    sections.push("Context:", item.whatIsIt || item.quickSummary, "");
  }

  if (item.example) {
    const label =
      item.exampleKind === "documented"
        ? "Example (documented implementation):"
        : "Illustrative example (hypothetical):";
    sections.push(label, item.example, "");
  }

  if (item.clientApplication) {
    sections.push("How it may apply:", item.clientApplication, "");
  } else {
    sections.push(
      "How it may apply:",
      "No client application notes have been recorded for this item yet.",
      "",
    );
  }

  sections.push(
    "Note: Potential applications require technical, security and commercial validation before making client commitments.",
  );

  if (item.primarySourceUrl) {
    sections.push("", `Reference: ${item.primarySourceUrl}`);
  }

  return sections.join("\n").trim();
}
