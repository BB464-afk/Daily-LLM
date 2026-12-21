/**
 * Date and time utilities pinned to Asia/Kolkata (IST, UTC+05:30).
 * Safely handles ISO 8601 strings, DD/MM/YYYY, YYYY-MM-DD, and Google Sheets serial numbers.
 */

export const IST_TIME_ZONE = "Asia/Kolkata";
const SHEETS_EPOCH_UTC_MS = Date.UTC(1899, 11, 30);
const MS_PER_DAY = 86_400_000;

/**
 * Returns today's date key (YYYY-MM-DD) in IST.
 */
export function getTodayIstDateKey(now: Date = new Date()): string {
  return formatDateKeyInIst(now);
}

export function formatDateKeyInIst(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Parses a date value coming from Google Sheets (string or serial number) into a Date.
 * Returns null for empty or unparseable values.
 */
export function parseSheetDate(raw: unknown): Date | null {
  if (raw === null || raw === undefined) return null;

  if (typeof raw === "number" && Number.isFinite(raw)) {
    // Google Sheets serial dates: days since 1899-12-30 (typical modern range 20000..80000).
    if (raw > 20_000 && raw < 100_000) {
      return new Date(SHEETS_EPOCH_UTC_MS + Math.round(raw * MS_PER_DAY));
    }
    return null;
  }

  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;

  // Numeric string representing a Sheets serial date
  if (/^\d{5}(?:\.\d+)?$/.test(value)) {
    const serial = Number(value);
    if (serial > 20_000 && serial < 100_000) {
      return new Date(SHEETS_EPOCH_UTC_MS + Math.round(serial * MS_PER_DAY));
    }
  }

  // Exact YYYY-MM-DD (treat as IST midnight so it never shifts to previous day)
  const isoDateOnly = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (isoDateOnly) {
    const [, y, m, d] = isoDateOnly;
    const yyyy = y!.padStart(4, "0");
    const mm = m!.padStart(2, "0");
    const dd = d!.padStart(2, "0");
    const parsed = new Date(`${yyyy}-${mm}-${dd}T00:00:00+05:30`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // DD/MM/YYYY or DD-MM-YYYY (common in Indian/IST spreadsheets)
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
  if (dmy) {
    const [, d, m, y] = dmy;
    const dayNum = Number(d);
    const monthNum = Number(m);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      const mm = String(monthNum).padStart(2, "0");
      const dd = String(dayNum).padStart(2, "0");
      const parsed = new Date(`${y}-${mm}-${dd}T00:00:00+05:30`);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
  }

  // Standard ISO 8601 datetime or RFC date string
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Normalizes a sheet date cell to a YYYY-MM-DD IST key.
 */
export function normalizeToIstDateKey(raw: unknown): string {
  const date = parseSheetDate(raw);
  if (!date) return "";
  return formatDateKeyInIst(date);
}

/**
 * Formats a date key or ISO timestamp for editorial display in IST.
 * Example (short): "21 Dec 2026"
 * Example (long): "Monday, 21 December 2026"
 */
export function formatIstDate(
  raw: string | Date | null | undefined,
  variant: "short" | "long" | "compact" = "short",
): string {
  if (!raw) return "";
  const date = raw instanceof Date ? raw : parseSheetDate(raw);
  if (!date) return typeof raw === "string" ? raw : "";

  if (variant === "long") {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIME_ZONE,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  }

  if (variant === "compact") {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIME_ZONE,
      day: "numeric",
      month: "short",
    }).format(date);
  }

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatIstDateTime(raw: string | Date | null | undefined): string {
  if (!raw) return "";
  const date = raw instanceof Date ? raw : parseSheetDate(raw);
  if (!date) return typeof raw === "string" ? raw : "";

  return `${new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date)} IST`;
}

export function formatIstWindow(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
): string {
  const start = startIso ? parseSheetDate(startIso) : null;
  const end = endIso ? parseSheetDate(endIso) : null;

  if (!start && !end) return "";

  const fmt = (d: Date) =>
    new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIME_ZONE,
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(d);

  if (start && end) {
    return `${fmt(start)} – ${fmt(end)} IST`;
  }
  if (start) return `From ${fmt(start)} IST`;
  return `Until ${fmt(end!)} IST`;
}

/**
 * Estimates reading time in minutes (~200 words/min) for readable editorial copy.
 */
export function estimateReadingMinutes(texts: Array<string | undefined>): number {
  const combined = texts.filter(Boolean).join(" ").trim();
  if (!combined) return 1;
  const words = combined.split(/\s+/).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function compareDateKeysDesc(a: string, b: string): number {
  return b.localeCompare(a);
}
