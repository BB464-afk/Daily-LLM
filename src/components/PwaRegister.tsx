"use client";

import { useEffect } from "react";

/**
 * Registers the security-first minimal service worker for PWA installability.
 * Only static brand assets are cached; private news pages and APIs are never stored offline.
 */
export function PwaRegister() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    ) {
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Service worker registration is progressive enhancement only
    });
  }, []);

  return null;
}
