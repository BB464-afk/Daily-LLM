"use client";

import { ShieldX } from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { BrandMark } from "@/components/BrandMark";

function UnauthorizedContent() {
  const params = useSearchParams();
  const reason = params.get("reason");

  const explanation =
    reason === "unverified-email"
      ? "Your Google account email address is not verified, so HB Pulse cannot grant access."
      : reason === "demo-disabled"
        ? "Demo mode is disabled in this environment."
        : "This Google account is not currently on the approved HB Pulse access list. Access is granted individually rather than by email domain.";

  return (
    <div className="w-full max-w-[460px] rounded-xl border border-hairline bg-surface p-7 text-center shadow-[var(--shadow-card)] sm:p-9">
      <div className="flex justify-center">
        <BrandMark href="" size="compact" />
      </div>

      <div className="mx-auto mt-7 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--hb-crimson)]/10 text-accent-brand">
        <ShieldX className="h-6 w-6" aria-hidden="true" />
      </div>

      <h1 className="font-editorial mt-4 text-2xl font-bold text-ink">
        Access not approved
      </h1>
      <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
        {explanation}
      </p>
      <p className="mt-3 text-xs text-ink-muted">
        If you need access for your role, please ask the HB Pulse administrator
        to add your work email to the approved allowlist.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/sign-in" })}
          className="inline-flex h-9 items-center rounded-md bg-[var(--hb-navy-deep)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          Try another account
        </button>
        <Link
          href="/sign-in"
          className="inline-flex h-9 items-center rounded-md border border-hairline bg-surface px-4 text-sm font-medium text-ink-secondary hover-surface hover:text-ink"
        >
          Back to sign in
        </Link>
      </div>
    </div>
  );
}

export default function UnauthorizedPage() {
  return (
    <main
      id="main-content"
      className="flex min-h-svh items-center justify-center bg-canvas px-4 py-12"
    >
      <Suspense fallback={null}>
        <UnauthorizedContent />
      </Suspense>
    </main>
  );
}
