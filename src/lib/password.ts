import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

const KEY_LENGTH = 64;
const HASH_PREFIX = "scrypt";

/**
 * Generates a salted scrypt password hash suitable for storing in server-only
 * environment variables (`ADMIN_PASSWORD_HASH`).
 * Output format: `scrypt:<saltHex>:<hashHex>`
 */
export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, KEY_LENGTH).toString("hex");
  return `${HASH_PREFIX}:${salt}:${derived}`;
}

/**
 * Constant-time password verification against a stored `scrypt:<salt>:<hash>` value.
 */
export function verifyPassword(plain: string, storedHash: string): boolean {
  if (!plain || !storedHash) return false;
  const parts = storedHash.trim().split(":");
  if (parts.length !== 3 || parts[0] !== HASH_PREFIX) {
    return false;
  }

  const [, saltHex, expectedHex] = parts;
  if (!saltHex || !expectedHex) return false;

  try {
    const expected = Buffer.from(expectedHex, "hex");
    if (expected.length === 0) return false;
    const derived = scryptSync(plain, saltHex, expected.length);
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
