import { afterEach, describe, expect, it } from "vitest";
import {
  isAdminEmail,
  isDemoModeEnabled,
  isEmailAllowed,
} from "@/lib/env";
import { hashPassword, verifyPassword } from "@/lib/password";
import { getPreferencesStorageKey } from "@/lib/preferences";

describe("security, auth, and password hashing guards", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("enforces exact explicit email allowlist when ALLOW_ANY_EMAIL_SIGNIN is false", () => {
    process.env.APPROVED_EMAILS = "alice@hiddenbrains.com, bob@hiddenbrains.com";
    process.env.ALLOW_ANY_EMAIL_SIGNIN = "false";
    process.env.ADMIN_EMAIL = "admin@hiddenbrains.com";

    expect(isEmailAllowed("alice@hiddenbrains.com")).toBe(true);
    expect(isEmailAllowed("ALICE@HIDDENBRAINS.COM")).toBe(true);
    expect(isEmailAllowed("admin@hiddenbrains.com")).toBe(true);
    expect(isEmailAllowed("unauthorized@hiddenbrains.com")).toBe(false);
    expect(isEmailAllowed("outsider@gmail.com")).toBe(false);
    expect(isEmailAllowed("")).toBe(false);
    expect(isEmailAllowed(null)).toBe(false);
  });

  it("allows valid emails when ALLOW_ANY_EMAIL_SIGNIN is true while rejecting malformed emails", () => {
    process.env.APPROVED_EMAILS = "";
    process.env.ALLOW_ANY_EMAIL_SIGNIN = "true";

    expect(isEmailAllowed("employee@hiddenbrains.com")).toBe(true);
    expect(isEmailAllowed("not-an-email")).toBe(false);
    expect(isEmailAllowed("")).toBe(false);
  });

  it("identifies admin email case-insensitively and verifies salted scrypt password hashes", () => {
    process.env.ADMIN_EMAIL = "admin@hiddenbrains.com";
    expect(isAdminEmail("ADMIN@hiddenbrains.com")).toBe(true);
    expect(isAdminEmail("reader@hiddenbrains.com")).toBe(false);

    const hash = hashPassword("CorrectHorse!Battery9");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(verifyPassword("CorrectHorse!Battery9", hash)).toBe(true);
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
    expect(verifyPassword("", hash)).toBe(false);
    expect(verifyPassword("CorrectHorse!Battery9", "plain:not:valid")).toBe(false);
  });

  it("hard-disables demo mode in production even if env flag is true", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.HB_PULSE_DEMO_MODE = "true";
    expect(isDemoModeEnabled()).toBe(false);
  });

  it("namespaces localStorage preference keys by user identity", () => {
    const keyA = getPreferencesStorageKey("alice@hiddenbrains.com");
    const keyB = getPreferencesStorageKey("bob@hiddenbrains.com");
    expect(keyA).not.toBe(keyB);
    expect(keyA).toContain("hb-pulse:prefs:v1:");
  });
});
