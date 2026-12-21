"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

type ThemeChoice = "system" | "light" | "dark";

const themeListeners = new Set<() => void>();

function notifyThemeListeners() {
  for (const listener of themeListeners) {
    listener();
  }
}

function subscribeTheme(callback: () => void) {
  themeListeners.add(callback);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onStorage = (event: StorageEvent) => {
    if (event.key === "color-scheme") {
      applyThemeMeta(getThemeChoiceSnapshot());
      callback();
    }
  };
  media.addEventListener("change", callback);
  window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(callback);
    media.removeEventListener("change", callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getThemeChoiceSnapshot(): ThemeChoice {
  try {
    const value = window.localStorage.getItem("color-scheme");
    if (value === "light" || value === "dark") return value;
  } catch {
    // Ignore storage access errors
  }
  return "system";
}

function getSystemSchemeSnapshot(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function subscribeMounted() {
  return () => {};
}

function applyThemeMeta(choice: ThemeChoice): void {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (!meta) return;
  meta.content = choice === "system" ? "light dark" : choice;
}

interface ThemeToggleProps {
  /** Compact 2-state header toggle or explicit 3-state menu control */
  variant?: "compact" | "segmented";
}

export function ThemeToggle({ variant = "compact" }: ThemeToggleProps) {
  const mounted = useSyncExternalStore(
    subscribeMounted,
    () => true,
    () => false,
  );
  const choice = useSyncExternalStore<ThemeChoice>(
    subscribeTheme,
    getThemeChoiceSnapshot,
    () => "system",
  );
  const systemScheme = useSyncExternalStore<"light" | "dark">(
    subscribeTheme,
    getSystemSchemeSnapshot,
    () => "light",
  );

  const effectiveScheme = choice === "system" ? systemScheme : choice;

  function setExplicitChoice(next: ThemeChoice) {
    try {
      if (next === "system") {
        window.localStorage.removeItem("color-scheme");
      } else {
        window.localStorage.setItem("color-scheme", next);
      }
    } catch {
      // Still update meta even when persistence is blocked
    }
    applyThemeMeta(next);
    notifyThemeListeners();
  }

  /**
   * 2-state header toggle matching Modern Web Guidance:
   * - Targets the opposite of the currently rendered scheme.
   * - Removes stored override when returning to match the system default.
   */
  function handleQuickToggle() {
    const target: "light" | "dark" =
      effectiveScheme === "dark" ? "light" : "dark";
    if (target === systemScheme) {
      setExplicitChoice("system");
    } else {
      setExplicitChoice(target);
    }
  }

  if (variant === "segmented") {
    const options: Array<{
      id: ThemeChoice;
      label: string;
      icon: typeof Sun;
    }> = [
      { id: "light", label: "Light", icon: Sun },
      { id: "dark", label: "Dark", icon: Moon },
      { id: "system", label: "System", icon: Monitor },
    ];

    return (
      <div
        role="group"
        aria-label="Appearance theme"
        className="grid grid-cols-3 gap-1 rounded-md border border-hairline bg-subtle p-1"
      >
        {options.map(({ id, label, icon: Icon }) => {
          const active = mounted ? choice === id : id === "system";
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => setExplicitChoice(id)}
              className={`flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-surface text-ink shadow-[var(--shadow-subtle)]"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const nextLabel =
    effectiveScheme === "dark" ? "Switch to light theme" : "Switch to dark theme";

  return (
    <button
      type="button"
      onClick={handleQuickToggle}
      aria-label={mounted ? nextLabel : "Toggle color theme"}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-secondary transition-colors hover-surface hover:text-ink"
    >
      {mounted && effectiveScheme === "dark" ? (
        <Sun className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      ) : (
        <Moon className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      )}
    </button>
  );
}
