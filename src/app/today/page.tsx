import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { TodayWorkspace } from "@/components/TodayWorkspace";
import { getAuthorizedUser } from "@/lib/auth";
import { getTodayIstDateKey } from "@/lib/dates";
import { getRepositorySnapshot } from "@/lib/sheets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Today · The Daily Brief",
};

export default async function TodayPage() {
  const user = await getAuthorizedUser();
  if (!user) {
    redirect("/sign-in?callbackUrl=/today");
  }

  const snapshot = await getRepositorySnapshot();
  const todayIstKey = getTodayIstDateKey();

  return (
    <AppShell user={user} dataMode={snapshot.meta.mode}>
      <TodayWorkspace snapshot={snapshot} todayIstKey={todayIstKey} />
    </AppShell>
  );
}
