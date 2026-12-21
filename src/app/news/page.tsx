import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { NewsRepository } from "@/components/NewsRepository";
import { getAuthorizedUser } from "@/lib/auth";
import { getRepositorySnapshot } from "@/lib/sheets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "All news",
};

export default async function AllNewsPage() {
  const user = await getAuthorizedUser();
  if (!user) {
    redirect("/sign-in?callbackUrl=/news");
  }

  const snapshot = await getRepositorySnapshot();

  return (
    <AppShell user={user} dataMode={snapshot.meta.mode}>
      <Suspense
        fallback={
          <div className="mx-auto max-w-[1040px] px-4 py-8 sm:px-6 lg:px-8">
            <div className="h-10 w-40 rounded bg-subtle animate-pulse" />
            <div className="mt-6 h-11 w-full rounded-lg bg-subtle animate-pulse" />
          </div>
        }
      >
        <NewsRepository snapshot={snapshot} />
      </Suspense>
    </AppShell>
  );
}
