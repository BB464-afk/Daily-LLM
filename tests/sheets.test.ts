import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_EDITION_ROWS, DEMO_NEWS_ROWS, DEMO_SOURCE_ROWS } from "@/lib/demo-data";

// Mock google-auth-library JWT so tests never call Google servers
vi.mock("google-auth-library", () => {
  return {
    JWT: class MockJWT {
      async getAccessToken() {
        return { token: "mock-readonly-token" };
      }
    },
  };
});

describe("getRepositorySnapshot (Google Sheets cache & fallback)", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    globalThis.__hbPulseSheetsCache = undefined;
    globalThis.__hbPulseSheetsInFlight = undefined;
    vi.restoreAllMocks();
  });

  it("uses batched values:batchGet, caches result, and serves stale data on API error", async () => {
    process.env.HB_PULSE_DEMO_MODE = "false";
    process.env.GOOGLE_SHEETS_SPREADSHEET_ID = "test-sheet-id";
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = "reader@test.iam.gserviceaccount.com";
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----";
    process.env.SHEETS_CACHE_TTL_SECONDS = "300";

    const mockFetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        valueRanges: [
          { values: DEMO_NEWS_ROWS },
          { values: DEMO_EDITION_ROWS },
          { values: DEMO_SOURCE_ROWS },
        ],
      }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const { getRepositorySnapshot } = await import("@/lib/sheets");

    // First call hits Sheets batchGet
    const snap1 = await getRepositorySnapshot();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(snap1.news).toHaveLength(5);
    expect(snap1.meta.isStale).toBe(false);

    // Second call uses server cache (0 extra Google Sheets API calls)
    const snap2 = await getRepositorySnapshot();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(snap2.news).toHaveLength(5);

    // Force refresh when Google returns HTTP 429 rate limit -> returns stale cache cleanly
    mockFetch.mockResolvedValueOnce({ ok: false, status: 429 });
    const snap3 = await getRepositorySnapshot({ forceRefresh: true });
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(snap3.meta.isStale).toBe(true);
    expect(snap3.news).toHaveLength(5);
    expect(snap3.meta.errorMessage).toContain("rate-limited");
  });
});
