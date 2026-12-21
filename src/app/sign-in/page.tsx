import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import { SignInCard } from "@/components/SignInCard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getAuthorizedUser } from "@/lib/auth";
import { isDemoModeEnabled, isOpenEmailSigninEnabled } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const user = await getAuthorizedUser();
  if (user) {
    redirect("/today");
  }

  const params = await searchParams;
  const rawCallback = params.callbackUrl ?? "/today";
  const safeCallback =
    rawCallback.startsWith("/") && !rawCallback.startsWith("//")
      ? rawCallback
      : "/today";

  return (
    <div className="flex min-h-svh flex-col bg-canvas">
      <div className="flex items-center justify-end p-4 sm:p-6">
        <ThemeToggle variant="compact" />
      </div>

      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-4 pb-16"
      >
        <div className="w-full max-w-[440px] rounded-xl border border-hairline bg-surface p-7 shadow-[var(--shadow-card)] sm:p-9">
          <div className="flex justify-center">
            <BrandMark href="" size="default" />
          </div>

          <div className="mt-7 border-t border-hairline pt-6 text-center">
            <p className="text-[0.72rem] font-medium uppercase tracking-[0.14em] text-accent-brand">
              Internal AI Intelligence
            </p>
            <h1 className="font-editorial mt-2 text-[2rem] font-bold leading-tight text-ink">
              Stay informed. Think ahead.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              Daily AI developments explained in plain English, paired with
              practical examples and client discussion notes for Hidden Brains
              teams.
            </p>

            <SignInCard
              callbackUrl={safeCallback}
              allowlistActive={!isOpenEmailSigninEnabled()}
              demoEnabled={isDemoModeEnabled()}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
