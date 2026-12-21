/**
 * Namespaced local-storage preferences for HB Pulse.
 *
 * Privacy guarantee:
 * - Stores ONLY non-sensitive identifiers (saved News IDs, read News IDs, last visit timestamp).
 * - NEVER stores private article text, OAuth tokens, or credentials.
 * - Namespaced by authenticated user identity so shared browsers stay isolated.
 * - Device-specific (does not sync across devices).
 */

export interface UserPreferences {
  savedIds: string[];
  readIds: string[];
  lastVisitIso: string | null;
}

export const EMPTY_PREFERENCES: UserPreferences = {
  savedIds: [],
  readIds: [],
  lastVisitIso: null,
};

function sanitizeUserKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9._@-]/g, "_");
}

export function getPreferencesStorageKey(userEmail: string): string {
  return `hb-pulse:prefs:v1:${sanitizeUserKey(userEmail)}`;
}

export function readUserPreferences(userEmail: string): UserPreferences {
  if (typeof window === "undefined" || !userEmail) {
    return EMPTY_PREFERENCES;
  }

  try {
    const raw = window.localStorage.getItem(getPreferencesStorageKey(userEmail));
    if (!raw) return EMPTY_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;

    const savedIds = Array.isArray(parsed.savedIds)
      ? Array.from(
          new Set(parsed.savedIds.filter((id): id is string => typeof id === "string")),
        )
      : [];
    const readIds = Array.isArray(parsed.readIds)
      ? Array.from(
          new Set(parsed.readIds.filter((id): id is string => typeof id === "string")),
        )
      : [];
    const lastVisitIso =
      typeof parsed.lastVisitIso === "string" ? parsed.lastVisitIso : null;

    return { savedIds, readIds, lastVisitIso };
  } catch {
    return EMPTY_PREFERENCES;
  }
}

export function writeUserPreferences(
  userEmail: string,
  prefs: UserPreferences,
): void {
  if (typeof window === "undefined" || !userEmail) return;
  try {
    window.localStorage.setItem(
      getPreferencesStorageKey(userEmail),
      JSON.stringify({
        savedIds: Array.from(new Set(prefs.savedIds)),
        readIds: Array.from(new Set(prefs.readIds)),
        lastVisitIso: prefs.lastVisitIso,
      }),
    );
  } catch {
    // Ignore storage quota or private-browsing write errors gracefully.
  }
}
