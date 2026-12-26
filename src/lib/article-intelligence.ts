import type { NewsItem } from "./types";

export interface HighlightMetric {
  value: string;
  label: string;
}

export interface TokenPriceRow {
  model: string;
  input: number;
  output: number;
  cached?: number;
  unitLabel: string;
  rawNote?: string;
}

export interface CallPriceRow {
  service: string;
  pricePer1k: number;
  unitLabel: string;
}

export interface VendorBenchmarkRow {
  name: string;
  currentScore: number;
  baselineScore: number;
  baselineLabel: string;
}

export interface AvailabilityPricingBreakdown {
  access: string[];
  pricing: string[];
  caveats: string[];
}

/**
 * Dynamic heading for Column X using the actual product/model name.
 */
export function getWhatIsHeading(item: NewsItem): string {
  const name = item.productOrModel.trim();
  if (name) {
    return `What is ${name}?`;
  }
  if (item.provider.trim()) {
    return `What is ${item.provider.trim()}'s announcement?`;
  }
  return "Overview";
}

/**
 * Extracts 0–4 explicitly stated, meaningful specification tiles purely from
 * the stored research text. Never invents, guesses, or forces metrics onto rows.
 */
export function extractKeyHighlights(item: NewsItem): HighlightMetric[] {
  const combined = [
    item.whatsNew,
    item.availabilityStatus,
    item.pricingAccess,
    item.detailedAnalysis,
  ]
    .filter(Boolean)
    .join(" ");

  if (!combined.trim()) return [];

  const metrics: HighlightMetric[] = [];
  const seenLabels = new Set<string>();

  const push = (value: string, label: string) => {
    if (metrics.length >= 4 || seenLabels.has(label)) return;
    seenLabels.add(label);
    metrics.push({ value, label });
  };

  // 1. Context window (explicit token counts)
  if (/\bone million context tokens\b|\b1M[- ]token context\b|\b1M context\b/i.test(combined)) {
    push("1M tokens", "Context window");
  } else {
    const ctxMatch =
      /\b(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?[KM])\s*(?:[- ]token)?\s*context\b/i.exec(
        combined,
      );
    if (ctxMatch && ctxMatch[1]) {
      push(`${ctxMatch[1]} tokens`, "Context window");
    }
  }

  // 2. Model parameters (explicitly stated)
  const paramTotalActive =
    /\b(\d+(?:\.\d+)?)\s*(?:billion|B)\s*total(?:\s*parameters)?[,/\s]+(?:with\s+)?(\d+(?:\.\d+)?)\s*(?:billion|B)\s*active\b/i.exec(
      combined,
    );
  if (paramTotalActive && paramTotalActive[1] && paramTotalActive[2]) {
    push(
      `${paramTotalActive[1]}B (${paramTotalActive[2]}B active)`,
      "Parameters",
    );
  } else {
    const singleParam =
      /\b(\d+(?:\.\d+)?)\s*(?:billion|B)\s*(?:total\s*)?parameters\b/i.exec(
        combined,
      );
    if (singleParam && singleParam[1]) {
      push(`${singleParam[1]}B`, "Parameters");
    }
  }

  // 3. Explicit open-weight license
  const licenseMatch = /\b(MIT|Apache[- ]2\.0|BSD[- ]3)\b(?:\s+licen[cs]e|\s+weights|\s*,|\s*\.|$)/i.exec(
    combined,
  );
  if (licenseMatch && licenseMatch[1]) {
    push(`${licenseMatch[1].replace(/\s+/, " ")} licence`, "Open weights");
  }

  // 4. Explicit pricing headline (per 1M tokens OR per 1,000 calls)
  const tokenPrice =
    /\$(\d+(?:\.\d+)?)\s*input\s*[,/]\s*\$(\d+(?:\.\d+)?)\s*output/i.exec(
      item.pricingAccess || combined,
    );
  if (tokenPrice && tokenPrice[1] && tokenPrice[2]) {
    push(`$${tokenPrice[1]} / $${tokenPrice[2]}`, "USD per 1M in/out");
  } else {
    const perThousand =
      /\$(\d+(?:\.\d+)?)\s*(?:per|\/)\s*1,?000\b/i.exec(
        item.pricingAccess || "",
      );
    if (perThousand && perThousand[1]) {
      push(`$${perThousand[1]} / 1K`, "Direct API calls");
    }
  }

  return metrics;
}

/**
 * Extracts explicit USD per-1M-token pricing comparison rows ONLY when at least
 * two distinct models with explicit `$input / $output` figures appear in text.
 * Returns null for narrative-only comparisons so the UI never invents tables.
 */
export function extractTokenPricingComparison(
  text: string,
): { rows: TokenPriceRow[]; caveat: string | null } | null {
  if (!text || !/per\s+million|\/1M|input\/output|\$[\d.]+\s*\/\s*\$[\d.]+/i.test(text)) {
    return null;
  }

  // Isolate the pricing-list sentence containing semicolon-separated model rates
  const sentences = text.split(/(?<=\.)\s+/);
  const pricingSentence = sentences.find(
    (s) => s.includes(";") && /\$\d/.test(s),
  );
  if (!pricingSentence) return null;

  // Strip optional leading prefix before the first colon (e.g. "Recorded USD rates per million input/output:")
  const colonIdx = pricingSentence.indexOf(":");
  const listPart =
    colonIdx !== -1 && colonIdx < 80
      ? pricingSentence.slice(colonIdx + 1)
      : pricingSentence;

  const segments = listPart
    .split(";")
    .map((seg) => seg.trim().replace(/\.$/, ""))
    .filter(Boolean);

  const rows: TokenPriceRow[] = [];

  for (const seg of segments) {
    // Pattern A: "Model $0.30 input/$0.90 output/$0.06 cached"
    const labeledMatch =
      /^(.+?)\s+\$(\d+(?:\.\d+)?)\s*input\s*\/\s*\$(\d+(?:\.\d+)?)\s*output(?:\s*\/\s*\$(\d+(?:\.\d+)?)\s*cached)?/i.exec(
        seg,
      );
    if (labeledMatch && labeledMatch[1] && labeledMatch[2] && labeledMatch[3]) {
      rows.push({
        model: labeledMatch[1].trim(),
        input: Number(labeledMatch[2]),
        output: Number(labeledMatch[3]),
        cached: labeledMatch[4] ? Number(labeledMatch[4]) : undefined,
        unitLabel: "USD / 1M tokens",
      });
      continue;
    }

    // Pattern B: "Model $0.30/$1.20 (optional note)"
    const shortMatch =
      /^(.+?)\s+\$(\d+(?:\.\d+)?)\s*\/\s*\$(\d+(?:\.\d+)?)(?:\s*\(([^)]+)\))?/.exec(
        seg,
      );
    if (shortMatch && shortMatch[1] && shortMatch[2] && shortMatch[3]) {
      rows.push({
        model: shortMatch[1].trim(),
        input: Number(shortMatch[2]),
        output: Number(shortMatch[3]),
        unitLabel: "USD / 1M tokens",
        rawNote: shortMatch[4]?.trim(),
      });
    }
  }

  if (rows.length < 2) return null;

  const rest = sentences.filter((s) => s !== pricingSentence).join(" ").trim();
  return {
    rows,
    caveat: rest || null,
  };
}

/**
 * Extracts explicit per-1,000-call API cost comparisons (e.g., Search API costs)
 * when >= 2 explicit service figures exist in the stored comparison text.
 */
export function extractCallPricingComparison(
  text: string,
): { rows: CallPriceRow[]; caveat: string | null } | null {
  if (!text || !/per\s+1,000|\/1000|\/1,000/i.test(text)) {
    return null;
  }

  const rows: CallPriceRow[] = [];
  const sentences = text
    .split(/(?<=[.;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const s of sentences) {
    // Pattern A: "OpenAI Web Search and Claude Web Search are recorded at $10 per 1,000 calls"
    const pairedMatch =
      /^([A-Za-z0-9\s]+?)\s+and\s+([A-Za-z0-9\s]+?)\s+(?:are recorded at|each(?:\s+cost)?)\s+\$(\d+(?:\.\d+)?)\s*(?:per|\/)\s*1,?000\b/i.exec(
        s,
      );
    if (pairedMatch && pairedMatch[1] && pairedMatch[2] && pairedMatch[3]) {
      const val = Number(pairedMatch[3]);
      rows.push(
        { service: pairedMatch[1].trim(), pricePer1k: val, unitLabel: "USD / 1K calls" },
        { service: pairedMatch[2].trim(), pricePer1k: val, unitLabel: "USD / 1K calls" },
      );
      continue;
    }

    // Pattern B: "Recorded direct Search API cost is $0.75 per 1,000 successful..."
    const directMatch =
      /^(?:Recorded\s+)?([A-Za-z][A-Za-z0-9\s-]{2,40}?)\s+(?:cost\s+is\s+|is\s+)?\$(\d+(?:\.\d+)?)\s*(?:per|\/)\s*1,?000\b/i.exec(
        s,
      );
    if (directMatch && directMatch[1] && directMatch[2]) {
      rows.push({
        service: directMatch[1].trim(),
        pricePer1k: Number(directMatch[2]),
        unitLabel: "USD / 1K calls",
      });
    }
  }

  if (rows.length < 2) return null;

  // Deduplicate by lowercase service name
  const unique: CallPriceRow[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const key = r.service.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(r);
    }
  }

  return unique.length >= 2 ? { rows: unique, caveat: text } : null;
}

/**
 * Extracts explicit vendor-reported benchmark pairs (`Benchmark 39 vs 19.1`)
 * from Detailed analysis ONLY when clearly labeled as vendor-reported.
 */
export function extractVendorBenchmarks(
  detailedAnalysis: string,
): { rows: VendorBenchmarkRow[]; baselineLabel: string } | null {
  if (!detailedAnalysis || !/vendor reports/i.test(detailedAnalysis)) {
    return null;
  }

  const sentence = /vendor reports\s+([\s\S]+?)(?:\.\s+[A-Z]|$)/i.exec(
    detailedAnalysis,
  );
  if (!sentence || !sentence[1]) return null;

  const clause = sentence[1].trim().replace(/\.$/, "");
  // Optional trailing "vs <Baseline Model>"
  const baselineMatch = /\bvs\s+([A-Za-z][A-Za-z0-9.\s-]+)$/.exec(clause);
  const baselineLabel = baselineMatch?.[1]?.trim() || "Prior version";
  const pairsText = baselineMatch
    ? clause.slice(0, baselineMatch.index).trim()
    : clause;

  const rows: VendorBenchmarkRow[] = [];
  const pairRegex = /([A-Za-z][A-Za-z0-9._-]+)\s+(\d+(?:\.\d+)?)\s+vs\s+(\d+(?:\.\d+)?)/g;
  let match: RegExpExecArray | null;
  while ((match = pairRegex.exec(pairsText)) !== null) {
    if (match[1] && match[2] && match[3]) {
      rows.push({
        name: match[1].trim(),
        currentScore: Number(match[2]),
        baselineScore: Number(match[3]),
        baselineLabel,
      });
    }
  }

  if (rows.length < 2) return null;
  return { rows, baselineLabel };
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const CAVEAT_PATTERN =
  /\b(unconfirmed|unverified|unknown|not verified|not tested|not disclosed|not established|not reverified|remains?\s+unconfirmed|remains?\s+unknown|cannot be reopened|could not be reopened|hardware and maintenance costs?)\b/i;

/**
 * Separates Columns K (Availability) and L (Pricing) into crisp, readable
 * groups without losing a single word or treating unknown prices as zero.
 */
export function parseAvailabilityPricing(
  availability: string,
  pricing: string,
): AvailabilityPricingBreakdown {
  const access: string[] = [];
  const pricingLines: string[] = [];
  const caveats: string[] = [];

  for (const s of splitSentences(availability)) {
    if (CAVEAT_PATTERN.test(s)) {
      caveats.push(s);
    } else {
      access.push(s);
    }
  }

  for (const s of splitSentences(pricing)) {
    if (CAVEAT_PATTERN.test(s)) {
      caveats.push(s);
    } else {
      pricingLines.push(s);
    }
  }

  return { access, pricing: pricingLines, caveats };
}

/**
 * Splits dense paragraphs into clean, readable sentences/bullets without truncation.
 */
export function splitReadableParagraphs(text: string): string[] {
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (blocks.length > 1) return blocks;
  const single = blocks[0] ?? "";
  if (single.length <= 260) return single ? [single] : [];
  return single
    .split(/(?<=\.)\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}
