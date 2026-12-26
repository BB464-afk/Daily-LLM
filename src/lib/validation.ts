import { z } from "zod";
import {
  compareDateKeysDesc,
  estimateReadingMinutes,
  normalizeToIstDateKey,
  parseSheetDate,
} from "./dates";
import type { Edition, ExampleKind, NewsItem, SourceRef } from "./types";

/**
 * Normalizes spreadsheet column headers for resilient header-based lookup.
 * Handles case differences, punctuation, extra spaces, and parenthetical notes.
 */
export function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/[()[\]]/g, " ")
    .replace(/[/_-]+/g, " ")
    .replace(/[^a-z0-9\s]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildHeaderIndex(headerRow: unknown[]): Map<string, number> {
  const map = new Map<string, number>();
  headerRow.forEach((cell, idx) => {
    const raw = String(cell ?? "").trim();
    if (!raw) return;
    const norm = normalizeHeader(raw);
    if (norm && !map.has(norm)) {
      map.set(norm, idx);
    }
  });
  return map;
}

function getCell(
  row: unknown[],
  headerIndex: Map<string, number>,
  aliases: string[],
): string {
  for (const alias of aliases) {
    const idx = headerIndex.get(normalizeHeader(alias));
    if (idx !== undefined && idx < row.length) {
      const value = row[idx];
      if (value === null || value === undefined) return "";
      return String(value).trim();
    }
  }
  return "";
}

function getRawCell(
  row: unknown[],
  headerIndex: Map<string, number>,
  aliases: string[],
): unknown {
  for (const alias of aliases) {
    const idx = headerIndex.get(normalizeHeader(alias));
    if (idx !== undefined && idx < row.length) {
      return row[idx];
    }
  }
  return "";
}

/**
 * Accepts only safe http/https URLs so untrusted sheet cells can never inject
 * javascript:, data:, or vbscript: links into the rendered DOM.
 */
export function sanitizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function splitListField(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;|]+/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

/**
 * Determines whether an example explicitly describes a documented real-world
 * implementation or a hypothetical/illustrative scenario. Defaults safely to
 * "hypothetical" unless explicitly marked documented/case study/real-world.
 */
export function classifyExampleKind(text: string): ExampleKind {
  const lower = text.toLowerCase();
  if (!lower.trim()) return "general";
  if (
    /\b(documented|case study|real[- ]world deployment|in production at|reported by|published benchmark)\b/.test(
      lower,
    ) &&
    !/\b(hypothetical|illustrative|for example|imagine|could|might)\b/.test(
      lower.slice(0, 120),
    )
  ) {
    return "documented";
  }
  return "hypothetical";
}

function normalizeStatus(raw: string): string {
  return raw.trim().toLowerCase();
}

function isPublishedStatus(status: string): boolean {
  return normalizeStatus(status) === "published";
}

function isVerifiedStatus(status: string): boolean {
  return normalizeStatus(status) === "verified";
}

function toIsoIfValid(raw: unknown): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    const parsed = parseSheetDate(trimmed);
    if (!parsed) return "";
    // Preserve original ISO offset if present, otherwise emit ISO UTC.
    if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) return trimmed;
    return parsed.toISOString();
  }
  const parsed = parseSheetDate(raw);
  return parsed ? parsed.toISOString() : "";
}

const EditionSchema = z.object({
  editionId: z.string().min(1),
  editionDateIst: z.string().min(1),
  windowStartIso: z.string(),
  windowEndIso: z.string(),
  title: z.string(),
  executiveSummary: z.string(),
  fullReportUrl: z.string(),
  publicationStatus: z.string(),
  publishedAtIso: z.string(),
});

const NewsSchema = z.object({
  newsId: z.string().min(1),
  editionId: z.string().min(1),
  announcementDateIst: z.string().min(1),
  provider: z.string(),
  productOrModel: z.string(),
  category: z.string(),
  headline: z.string().min(1),
  quickSummary: z.string(),
  detailedAnalysis: z.string(),
  businessRelevance: z.string(),
  availabilityStatus: z.string(),
  pricingAccess: z.string(),
  primarySourceUrl: z.string(),
  sourcePublishedAtIso: z.string(),
  audienceTags: z.array(z.string()),
  topicTags: z.array(z.string()),
  priority: z.string(),
  verificationStatus: z.string(),
  publicationStatus: z.string(),
  updatedAtIso: z.string(),
  relatedNewsIds: z.array(z.string()),
  example: z.string(),
  clientApplication: z.string(),
  whatIsIt: z.string(),
  whatsNew: z.string(),
  competitiveComparison: z.string(),
});

const SourceSchema = z.object({
  newsId: z.string().min(1),
  url: z.string().min(1),
  title: z.string(),
  sourceType: z.string(),
  publishedAt: z.string(),
  verifiedAt: z.string(),
  notes: z.string(),
});

export interface ParsedRepositoryData {
  editions: Edition[];
  news: NewsItem[];
  latestEdition: Edition | null;
  warnings: string[];
}

/**
 * Parses, validates, deduplicates, joins, and filters rows from the
 * AI Espresso — Master News Repository spreadsheet tabs.
 */
export function parseRepositorySheets(input: {
  newsRows: unknown[][];
  editionRows: unknown[][];
  sourceRows: unknown[][];
}): ParsedRepositoryData {
  const warnings: string[] = [];

  // 1. Parse Editions tab
  const publishedEditionMap = new Map<string, Edition>();
  const seenEditionIds = new Set<string>();

  if (input.editionRows.length > 1) {
    const headers = buildHeaderIndex(input.editionRows[0] ?? []);
    for (let i = 1; i < input.editionRows.length; i++) {
      const row = input.editionRows[i];
      if (!row || row.every((c) => String(c ?? "").trim() === "")) continue;

      const editionId = getCell(row, headers, ["Edition ID", "edition_id"]);
      if (!editionId) {
        warnings.push(`Editions row ${i + 1}: missing Edition ID; skipped.`);
        continue;
      }

      if (seenEditionIds.has(editionId)) {
        warnings.push(
          `Editions row ${i + 1}: duplicate Edition ID "${editionId}"; keeping first valid record.`,
        );
        continue;
      }

      const rawDate = getRawCell(row, headers, [
        "Edition date (IST)",
        "Edition date",
        "edition_date_ist",
      ]);
      const editionDateIst = normalizeToIstDateKey(rawDate);
      if (!editionDateIst) {
        warnings.push(
          `Editions row ${i + 1} (${editionId}): invalid or missing edition date; skipped.`,
        );
        continue;
      }

      const publicationStatus = getCell(row, headers, [
        "Publication status",
        "Status",
      ]);

      const candidate = {
        editionId,
        editionDateIst,
        windowStartIso: toIsoIfValid(
          getRawCell(row, headers, ["Window start (ISO 8601)", "Window start"]),
        ),
        windowEndIso: toIsoIfValid(
          getRawCell(row, headers, ["Window end (ISO 8601)", "Window end"]),
        ),
        title:
          getCell(row, headers, ["Edition title", "Title"]) || "The Daily Brief",
        executiveSummary: getCell(row, headers, [
          "Executive summary",
          "Summary",
        ]),
        fullReportUrl: sanitizeExternalUrl(
          getCell(row, headers, ["Full report URL", "Report URL"]),
        ),
        publicationStatus,
        publishedAtIso: toIsoIfValid(
          getRawCell(row, headers, ["Published at (ISO 8601)", "Published at"]),
        ),
      };

      const parsed = EditionSchema.safeParse(candidate);
      if (!parsed.success) {
        warnings.push(
          `Editions row ${i + 1} (${editionId}): validation failed; skipped.`,
        );
        continue;
      }

      seenEditionIds.add(editionId);

      // Strictly expose only Published editions
      if (isPublishedStatus(parsed.data.publicationStatus)) {
        publishedEditionMap.set(editionId, parsed.data);
      }
    }
  }

  // 2. Parse Sources tab and group by News ID
  const sourcesByNewsId = new Map<string, SourceRef[]>();
  if (input.sourceRows.length > 1) {
    const headers = buildHeaderIndex(input.sourceRows[0] ?? []);
    for (let i = 1; i < input.sourceRows.length; i++) {
      const row = input.sourceRows[i];
      if (!row || row.every((c) => String(c ?? "").trim() === "")) continue;

      const newsId = getCell(row, headers, ["News ID", "news_id"]);
      const url = sanitizeExternalUrl(
        getCell(row, headers, ["Source URL", "URL"]),
      );
      if (!newsId || !url) {
        warnings.push(
          `Sources row ${i + 1}: missing News ID or valid http(s) URL; skipped.`,
        );
        continue;
      }

      const candidate = {
        newsId,
        url,
        title: getCell(row, headers, ["Source title", "Title"]) || url,
        sourceType: getCell(row, headers, ["Source type", "Type"]) || "Reference",
        publishedAt: toIsoIfValid(
          getRawCell(row, headers, ["Published at (ISO 8601)", "Published at"]),
        ),
        verifiedAt: toIsoIfValid(
          getRawCell(row, headers, ["Verified at (ISO 8601)", "Verified at"]),
        ),
        notes: getCell(row, headers, ["Notes", "Note"]),
      };

      const parsed = SourceSchema.safeParse(candidate);
      if (!parsed.success) continue;

      const list = sourcesByNewsId.get(newsId) ?? [];
      // Avoid exact duplicate URLs for the same News ID
      if (!list.some((s) => s.url === parsed.data.url)) {
        list.push(parsed.data);
        sourcesByNewsId.set(newsId, list);
      }
    }
  }

  // 3. Parse News tab and enforce strict Verified + Published + Published Edition rules
  const publishedNews: NewsItem[] = [];
  const seenNewsIds = new Set<string>();

  if (input.newsRows.length > 1) {
    const headers = buildHeaderIndex(input.newsRows[0] ?? []);
    for (let i = 1; i < input.newsRows.length; i++) {
      const row = input.newsRows[i];
      if (!row || row.every((c) => String(c ?? "").trim() === "")) continue;

      const newsId = getCell(row, headers, ["News ID", "news_id"]);
      if (!newsId) {
        warnings.push(`News row ${i + 1}: missing News ID; skipped.`);
        continue;
      }

      if (seenNewsIds.has(newsId)) {
        warnings.push(
          `News row ${i + 1}: duplicate News ID "${newsId}"; keeping first valid record.`,
        );
        continue;
      }

      const editionId = getCell(row, headers, ["Edition ID", "edition_id"]);
      const headline = getCell(row, headers, ["Headline", "Title"]);
      if (!editionId || !headline) {
        warnings.push(
          `News row ${i + 1} (${newsId}): missing Edition ID or Headline; skipped.`,
        );
        continue;
      }

      const verificationStatus = getCell(row, headers, [
        "Verification status",
        "Verification",
      ]);
      const publicationStatus = getCell(row, headers, [
        "Publication status",
        "Status",
      ]);

      // Strictly filter out unverified, disputed, pending, draft, archived, retracted rows
      if (
        !isVerifiedStatus(verificationStatus) ||
        !isPublishedStatus(publicationStatus)
      ) {
        continue;
      }

      // Associated edition must also be Published
      const associatedEdition = publishedEditionMap.get(editionId);
      if (!associatedEdition) {
        warnings.push(
          `News row ${i + 1} (${newsId}): associated edition "${editionId}" is missing or not Published; excluded.`,
        );
        continue;
      }

      const rawAnnouncementDate = getRawCell(row, headers, [
        "Announcement date (IST)",
        "Announcement date",
        "announcement_date_ist",
      ]);
      const announcementDateIst =
        normalizeToIstDateKey(rawAnnouncementDate) ||
        associatedEdition.editionDateIst;

      const candidate = {
        newsId,
        editionId,
        announcementDateIst,
        provider: getCell(row, headers, ["Provider", "Organization"]),
        productOrModel: getCell(row, headers, [
          "Product / model",
          "Product model",
          "Product",
          "Model",
        ]),
        category: getCell(row, headers, ["Category"]) || "General AI",
        headline,
        quickSummary: getCell(row, headers, ["Quick summary", "Summary"]),
        detailedAnalysis: getCell(row, headers, [
          "Detailed analysis",
          "Technical analysis",
        ]),
        businessRelevance: getCell(row, headers, [
          "Business relevance",
          "Why it matters",
        ]),
        availabilityStatus: getCell(row, headers, [
          "Availability / release status",
          "Availability release status",
          "Availability",
          "Release status",
        ]),
        pricingAccess: getCell(row, headers, [
          "Pricing / access",
          "Pricing access",
          "Pricing",
        ]),
        primarySourceUrl: sanitizeExternalUrl(
          getCell(row, headers, ["Primary source URL", "Primary source"]),
        ),
        sourcePublishedAtIso: toIsoIfValid(
          getRawCell(row, headers, [
            "Source published at (ISO 8601)",
            "Source published at",
          ]),
        ),
        audienceTags: splitListField(
          getCell(row, headers, ["Audience tags", "Audience"]),
        ),
        topicTags: splitListField(
          getCell(row, headers, ["Topic tags", "Topics", "Tags"]),
        ),
        priority: getCell(row, headers, ["Priority"]) || "Standard",
        verificationStatus,
        publicationStatus,
        updatedAtIso: toIsoIfValid(
          getRawCell(row, headers, ["Updated at (ISO 8601)", "Updated at"]),
        ),
        relatedNewsIds: splitListField(
          getCell(row, headers, ["Related news ID", "Related news IDs"]),
        ).filter((id) => id !== newsId),
        example: getCell(row, headers, ["Example", "Practical example"]),
        clientApplication: getCell(row, headers, [
          "Client application",
          "Client applications",
        ]),
        // Enriched columns X, Y, Z (optional for backward compatibility with legacy rows)
        whatIsIt: getCell(row, headers, [
          "What is the tool / model?",
          "What is the tool / model",
          "What is the tool model",
          "What is it?",
          "What is it",
        ]),
        whatsNew: getCell(row, headers, [
          "What's new?",
          "What's new",
          "Whats new?",
          "Whats new",
        ]),
        competitiveComparison: getCell(row, headers, [
          "Competitive comparison",
          "Competitive Comparison",
          "Comparison",
        ]),
      };

      const parsed = NewsSchema.safeParse(candidate);
      if (!parsed.success) {
        warnings.push(
          `News row ${i + 1} (${newsId}): validation failed; skipped.`,
        );
        continue;
      }

      seenNewsIds.add(newsId);

      const sources = sourcesByNewsId.get(newsId) ?? [];
      const exampleKind = classifyExampleKind(parsed.data.example);
      const estimatedMinutes = estimateReadingMinutes([
        parsed.data.headline,
        parsed.data.whatIsIt,
        parsed.data.whatsNew,
        parsed.data.quickSummary,
        parsed.data.businessRelevance,
        parsed.data.example,
        parsed.data.clientApplication,
        parsed.data.availabilityStatus,
        parsed.data.pricingAccess,
        parsed.data.competitiveComparison,
        parsed.data.detailedAnalysis,
      ]);

      publishedNews.push({
        ...parsed.data,
        sources,
        exampleKind,
        estimatedMinutes,
      });
    }
  }

  // Sort editions newest first (by date key, then publishedAtIso, then editionId)
  const editions = Array.from(publishedEditionMap.values()).sort((a, b) => {
    const dateDiff = compareDateKeysDesc(a.editionDateIst, b.editionDateIst);
    if (dateDiff !== 0) return dateDiff;
    const pubDiff = (b.publishedAtIso || "").localeCompare(
      a.publishedAtIso || "",
    );
    if (pubDiff !== 0) return pubDiff;
    return b.editionId.localeCompare(a.editionId);
  });

  // Sort news newest first, then higher priority within the same day
  const priorityWeight = (p: string): number => {
    const lower = p.toLowerCase();
    if (lower.includes("critical") || lower.includes("high") || lower === "p1")
      return 3;
    if (lower.includes("medium") || lower === "p2") return 2;
    return 1;
  };

  publishedNews.sort((a, b) => {
    const dateDiff = compareDateKeysDesc(
      a.announcementDateIst,
      b.announcementDateIst,
    );
    if (dateDiff !== 0) return dateDiff;
    const prioDiff = priorityWeight(b.priority) - priorityWeight(a.priority);
    if (prioDiff !== 0) return prioDiff;
    return a.newsId.localeCompare(b.newsId);
  });

  // Prefer the newest Published edition that actually contains published news,
  // so an empty Published placeholder row never blanks out The Daily Brief.
  const editionIdsWithNews = new Set(publishedNews.map((n) => n.editionId));
  const latestEdition =
    editions.find((e) => editionIdsWithNews.has(e.editionId)) ??
    editions[0] ??
    null;

  return {
    editions,
    news: publishedNews,
    latestEdition,
    warnings,
  };
}
