/**
 * Server-side environment configuration and safety guards.
 * Never import this module from Client Components.
 */

export const DEFAULT_SPREADSHEET_ID =
  "1bvHURlozhr66t3SuyVrF99ZGSNcEu0lhrNSdaN8dJT8";

export const DEFAULT_CACHE_TTL_SECONDS = 300; // 5 minutes

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Local-development-only demo mode.
 * Hard-disabled in production so fictional sample data never appears live.
 */
export function isDemoModeEnabled(): boolean {
  if (isProduction()) {
    return false;
  }
  return process.env.HB_PULSE_DEMO_MODE?.trim().toLowerCase() === "true";
}

export function getAdminEmail(): string | null {
  const raw = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!raw || !raw.includes("@")) return null;
  return raw;
}

export function getAdminPasswordHash(): string | null {
  const raw = process.env.ADMIN_PASSWORD_HASH?.trim();
  return raw && raw.startsWith("scrypt:") ? raw : null;
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const adminEmail = getAdminEmail();
  if (!adminEmail) return false;
  return email.trim().toLowerCase() === adminEmail;
}

export function isAdminConfigured(): boolean {
  return Boolean(getAdminEmail() && getAdminPasswordHash());
}

/**
 * When true, any syntactically valid email ID may sign in as a standard reader.
 * When false (recommended for stricter environments), reader emails must be
 * explicitly listed in APPROVED_EMAILS.
 */
export function isOpenEmailSigninEnabled(): boolean {
  return process.env.ALLOW_ANY_EMAIL_SIGNIN?.trim().toLowerCase() === "true";
}

export function getApprovedEmails(): string[] {
  const raw = process.env.APPROVED_EMAILS ?? "";
  return raw
    .split(/[\n,;]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0 && entry.includes("@"));
}

/**
 * Validates whether an email is allowed to access HB Pulse.
 * - Admin email is always permitted at the allowlist stage (and strictly
 *   requires password verification during sign-in).
 * - Otherwise checks APPROVED_EMAILS, or ALLOW_ANY_EMAIL_SIGNIN when explicitly enabled.
 */
export function isEmailAllowed(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return false;
  }

  if (isAdminEmail(normalized)) {
    return true;
  }

  const allowlist = getApprovedEmails();
  if (allowlist.includes(normalized)) {
    return true;
  }

  if (isOpenEmailSigninEnabled()) {
    return true;
  }

  return false;
}

export function isSheetsConfigured(): boolean {
  return Boolean(
    getSpreadsheetId() &&
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() &&
      process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim(),
  );
}

export function getSpreadsheetId(): string {
  return (
    process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim() || DEFAULT_SPREADSHEET_ID
  );
}

export function getServiceAccountCredentials(): {
  clientEmail: string;
  privateKey: string;
} | null {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();

  if (!clientEmail || !rawKey) return null;

  const privateKey = rawKey
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n");

  return { clientEmail, privateKey };
}

export function getCacheTtlSeconds(): number {
  const raw = process.env.SHEETS_CACHE_TTL_SECONDS?.trim();
  if (!raw) return DEFAULT_CACHE_TTL_SECONDS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_CACHE_TTL_SECONDS;
  }
  return Math.min(Math.max(parsed, 30), 86_400);
}

export function getNextAuthSecret(): string | undefined {
  const secret = process.env.NEXTAUTH_SECRET?.trim();
  if (secret) return secret;
  if (!isProduction()) {
    return "hb-pulse-local-dev-only-secret-change-in-production";
  }
  return undefined;
}
