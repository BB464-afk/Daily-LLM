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
    label: "What happened",
    weight: 4,
    getText: (i) => i.quickSummary,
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
              : spec.field === "quickSummary" || spec.field === "businessRelevance"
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
 * Formats plain-text article summary for copying to clipboard (no AI required).
 */
export function formatArticleSummaryText(item: NewsItem): string {
  const parts = [
    item.headline,
    [item.provider, item.productOrModel].filter(Boolean).join(" · "),
    "",
    "What happened?",
    item.quickSummary || "—",
  ];
  if (item.businessRelevance) {
    parts.push("", "Why does it matter?", item.businessRelevance);
  }
  if (item.primarySourceUrl) {
    parts.push("", `Source: ${item.primarySourceUrl}`);
  }
  return parts.join("\n").trim();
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

  if (item.quickSummary) {
    sections.push("Context:", item.quickSummary, "");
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

  if (item.primarySourceUrl) {
    sections.push(`Reference: ${item.primarySourceUrl}`);
  }

  return sections.join("\n").trim();
}
