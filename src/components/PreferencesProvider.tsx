"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  EMPTY_PREFERENCES,
  getPreferencesStorageKey,
  readUserPreferences,
  writeUserPreferences,
  type UserPreferences,
} from "@/lib/preferences";

interface PreferencesContextValue {
  userEmail: string;
  savedIds: string[];
  readIds: string[];
  /** Timestamp from the previous visit (captured before updating for this session) */
  previousVisitIso: string | null;
  hydrated: boolean;
  isSaved: (newsId: string) => boolean;
  isRead: (newsId: string) => boolean;
  toggleSaved: (newsId: string) => boolean;
  toggleRead: (newsId: string) => boolean;
  markRead: (newsId: string) => void;
  clearSaved: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const prefListeners = new Map<string, Set<() => void>>();
const prefSnapshotCache = new Map<
  string,
  { raw: string | null; value: UserPreferences }
>();
const initialVisitByUser = new Map<string, string | null>();

function emitPrefChange(userEmail: string) {
  const key = getPreferencesStorageKey(userEmail);
  const set = prefListeners.get(key);
  if (!set) return;
  for (const listener of set) {
    listener();
  }
}

function getClientPrefsSnapshot(userEmail: string): UserPreferences {
  const key = getPreferencesStorageKey(userEmail);
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return EMPTY_PREFERENCES;
  }

  const cached = prefSnapshotCache.get(key);
  if (cached && cached.raw === raw) {
    return cached.value;
  }

  const parsed = readUserPreferences(userEmail);
  prefSnapshotCache.set(key, { raw, value: parsed });
  return parsed;
}

function subscribeMounted() {
  return () => {};
}

interface PreferencesProviderProps {
  userEmail: string;
  children: React.ReactNode;
}

export function PreferencesProvider({
  userEmail,
  children,
}: PreferencesProviderProps) {
  const hydrated = useSyncExternalStore(
    subscribeMounted,
    () => true,
    () => false,
  );

  const subscribe = useCallback(
    (callback: () => void) => {
      const key = getPreferencesStorageKey(userEmail);
      const set = prefListeners.get(key) ?? new Set<() => void>();
      set.add(callback);
      prefListeners.set(key, set);

      const onStorage = (event: StorageEvent) => {
        if (event.key === key) {
          callback();
        }
      };
      window.addEventListener("storage", onStorage);

      return () => {
        set.delete(callback);
        window.removeEventListener("storage", onStorage);
      };
    },
    [userEmail],
  );

  const getSnapshot = useCallback(
    () => getClientPrefsSnapshot(userEmail),
    [userEmail],
  );

  const prefs = useSyncExternalStore<UserPreferences>(
    subscribe,
    getSnapshot,
    () => EMPTY_PREFERENCES,
  );

  const recordVisit = useCallback(
    (email: string) => {
      if (initialVisitByUser.has(email)) return;
      const existing = readUserPreferences(email);
      initialVisitByUser.set(email, existing.lastVisitIso);
      writeUserPreferences(email, {
        ...existing,
        lastVisitIso: new Date().toISOString(),
      });
    },
    [],
  );

  useEffect(() => {
    recordVisit(userEmail);
  }, [userEmail, recordVisit]);

  const previousVisitIso = useSyncExternalStore<string | null>(
    subscribe,
    () => initialVisitByUser.get(userEmail) ?? null,
    () => null,
  );

  const updatePrefs = useCallback(
    (updater: (prev: UserPreferences) => UserPreferences) => {
      const current = readUserPreferences(userEmail);
      const next = updater(current);
      writeUserPreferences(userEmail, {
        ...next,
        lastVisitIso: next.lastVisitIso ?? new Date().toISOString(),
      });
      emitPrefChange(userEmail);
    },
    [userEmail],
  );

  const isSaved = useCallback(
    (newsId: string) => prefs.savedIds.includes(newsId),
    [prefs.savedIds],
  );

  const isRead = useCallback(
    (newsId: string) => prefs.readIds.includes(newsId),
    [prefs.readIds],
  );

  const toggleSaved = useCallback(
    (newsId: string) => {
      let nowSaved = false;
      updatePrefs((prev) => {
        const exists = prev.savedIds.includes(newsId);
        nowSaved = !exists;
        return {
          ...prev,
          savedIds: exists
            ? prev.savedIds.filter((id) => id !== newsId)
            : [newsId, ...prev.savedIds],
        };
      });
      return nowSaved;
    },
    [updatePrefs],
  );

  const toggleRead = useCallback(
    (newsId: string) => {
      let nowRead = false;
      updatePrefs((prev) => {
        const exists = prev.readIds.includes(newsId);
        nowRead = !exists;
        return {
          ...prev,
          readIds: exists
            ? prev.readIds.filter((id) => id !== newsId)
            : [newsId, ...prev.readIds],
        };
      });
      return nowRead;
    },
    [updatePrefs],
  );

  const markRead = useCallback(
    (newsId: string) => {
      updatePrefs((prev) => {
        if (prev.readIds.includes(newsId)) return prev;
        return {
          ...prev,
          readIds: [newsId, ...prev.readIds],
        };
      });
    },
    [updatePrefs],
  );

  const clearSaved = useCallback(() => {
    updatePrefs((prev) => ({
      ...prev,
      savedIds: [],
    }));
  }, [updatePrefs]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      userEmail,
      savedIds: prefs.savedIds,
      readIds: prefs.readIds,
      previousVisitIso,
      hydrated,
      isSaved,
      isRead,
      toggleSaved,
      toggleRead,
      markRead,
      clearSaved,
    }),
    [
      userEmail,
      prefs.savedIds,
      prefs.readIds,
      previousVisitIso,
      hydrated,
      isSaved,
      isRead,
      toggleSaved,
      toggleRead,
      markRead,
      clearSaved,
    ],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return ctx;
}
