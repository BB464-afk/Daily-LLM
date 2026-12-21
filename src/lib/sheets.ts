import { JWT } from "google-auth-library";
import { buildDemoRepositorySnapshot } from "./demo-data";
import {
  getCacheTtlSeconds,
  getServiceAccountCredentials,
  getSpreadsheetId,
  isDemoModeEnabled,
  isSheetsConfigured,
} from "./env";
import type { RepositorySnapshot } from "./types";
import { parseRepositorySheets } from "./validation";

const SHEETS_READONLY_SCOPE =
  "https://www.googleapis.com/auth/spreadsheets.readonly";

interface CacheEntry {
  snapshot: RepositorySnapshot;
  expiresAtMs: number;
}

declare global {
  var __hbPulseSheetsCache: CacheEntry | undefined;
  var __hbPulseSheetsInFlight: Promise<RepositorySnapshot> | undefined;
}

function emptySnapshot(
  mode: RepositorySnapshot["meta"]["mode"],
  errorMessage?: string,
  warnings: string[] = [],
): RepositorySnapshot {
  return {
    editions: [],
    news: [],
    latestEdition: null,
    meta: {
      mode,
      fetchedAtIso: new Date().toISOString(),
      cacheTtlSeconds: getCacheTtlSeconds(),
      isStale: false,
      warnings,
      errorMessage,
    },
  };
}

interface BatchGetResponse {
  valueRanges?: Array<{
    range?: string;
    values?: unknown[][];
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

async function fetchFromGoogleSheets(): Promise<RepositorySnapshot> {
  const creds = getServiceAccountCredentials();
  const spreadsheetId = getSpreadsheetId();
  const cacheTtlSeconds = getCacheTtlSeconds();

  if (!creds || !spreadsheetId) {
    return emptySnapshot(
      "unconfigured",
      "Google Sheets credentials are not configured on the server yet.",
    );
  }

  const client = new JWT({
    email: creds.clientEmail,
    key: creds.privateKey,
    scopes: [SHEETS_READONLY_SCOPE],
  });

  const tokenResult = await client.getAccessToken();
  const accessToken = tokenResult?.token;
  if (!accessToken) {
    throw new Error("Could not acquire Google Sheets access token.");
  }

  // Batched read: fetches News, Editions, and Sources in a single API request.
  const ranges = ["News!A:Z", "Editions!A:Z", "Sources!A:Z"];
  const params = new URLSearchParams({
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "FORMATTED_STRING",
  });
  for (const range of ranges) {
    params.append("ranges", range);
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values:batchGet?${params.toString()}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 429) {
    throw new Error("RATE_LIMITED");
  }
  if (response.status === 403 || response.status === 401) {
    throw new Error("ACCESS_DENIED");
  }
  if (!response.ok) {
    throw new Error(`SHEETS_HTTP_${response.status}`);
  }

  const payload = (await response.json()) as BatchGetResponse;
  const valueRanges = payload.valueRanges ?? [];

  const newsRows = valueRanges[0]?.values ?? [];
  const editionRows = valueRanges[1]?.values ?? [];
  const sourceRows = valueRanges[2]?.values ?? [];

  const parsed = parseRepositorySheets({
    newsRows,
    editionRows,
    sourceRows,
  });

  return {
    editions: parsed.editions,
    news: parsed.news,
    latestEdition: parsed.latestEdition,
    meta: {
      mode: "sheets",
      fetchedAtIso: new Date().toISOString(),
      cacheTtlSeconds,
      isStale: false,
      warnings: parsed.warnings,
    },
  };
}

function humanizeFetchError(err: unknown): string {
  const msg = err instanceof Error ? err.message : "";
  if (msg === "RATE_LIMITED") {
    return "Google Sheets temporarily rate-limited requests. Showing the latest cached snapshot if available.";
  }
  if (msg === "ACCESS_DENIED") {
    return "The service account cannot read the spreadsheet yet. Confirm Viewer access is granted on the workbook.";
  }
  if (msg.includes("abort")) {
    return "Timed out while reaching Google Sheets. Please try again shortly.";
  }
  return "Unable to refresh intelligence editions from Google Sheets right now.";
}

/**
 * Fetches the validated, published HB Pulse repository snapshot with:
 * - Read-only Google Sheets service account access
 * - Batched range reads
 * - Configurable server-side TTL cache (default 5 minutes)
 * - Request coalescing so concurrent readers trigger only one Sheets API call
 * - Graceful stale fallback on transient errors / rate limits
 * - Strictly local-dev-only demo mode when explicitly enabled
 */
export async function getRepositorySnapshot(options?: {
  forceRefresh?: boolean;
}): Promise<RepositorySnapshot> {
  if (isDemoModeEnabled() && !isSheetsConfigured()) {
    return buildDemoRepositorySnapshot();
  }

  // Allow explicit demo mode override in local development even if Sheets env vars exist
  if (isDemoModeEnabled() && process.env.HB_PULSE_DEMO_MODE === "true") {
    return buildDemoRepositorySnapshot();
  }

  if (!isSheetsConfigured()) {
    return emptySnapshot(
      "unconfigured",
      "Google Sheets is not connected yet. Configure the service account environment variables to load live editions.",
    );
  }

  const now = Date.now();
  const cached = globalThis.__hbPulseSheetsCache;

  if (!options?.forceRefresh && cached && now < cached.expiresAtMs) {
    return cached.snapshot;
  }

  if (globalThis.__hbPulseSheetsInFlight) {
    return globalThis.__hbPulseSheetsInFlight;
  }

  const fetchPromise = (async () => {
    try {
      const snapshot = await fetchFromGoogleSheets();
      globalThis.__hbPulseSheetsCache = {
        snapshot,
        expiresAtMs: Date.now() + snapshot.meta.cacheTtlSeconds * 1000,
      };
      return snapshot;
    } catch (error) {
      const message = humanizeFetchError(error);
      console.error("[HB Pulse Sheets]", error instanceof Error ? error.message : error);

      if (cached) {
        return {
          ...cached.snapshot,
          meta: {
            ...cached.snapshot.meta,
            isStale: true,
            errorMessage: message,
          },
        };
      }

      return emptySnapshot("sheets", message);
    } finally {
      globalThis.__hbPulseSheetsInFlight = undefined;
    }
  })();

  globalThis.__hbPulseSheetsInFlight = fetchPromise;
  return fetchPromise;
}

/**
 * Finds a single published article by its stable News ID.
 */
export async function getPublishedNewsById(newsId: string) {
  const snapshot = await getRepositorySnapshot();
  const item = snapshot.news.find((n) => n.newsId === newsId) ?? null;
  const edition = item
    ? snapshot.editions.find((e) => e.editionId === item.editionId) ?? null
    : null;
  return { snapshot, item, edition };
}
