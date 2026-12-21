import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { SavedWorkspace } from "@/components/SavedWorkspace";
import { getAuthorizedUser } from "@/lib/auth";
import { getRepositorySnapshot } from "@/lib/sheets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved",
};

export default async function SavedPage() {
  const user = await getAuthorizedUser();
  if (!user) {
    redirect("/sign-in?callbackUrl=/saved");
  }

  const snapshot = await getRepositorySnapshot();

  return (
    <AppShell user={user} dataMode={snapshot.meta.mode}>
      <SavedWorkspace snapshot={snapshot} />
    </AppShell>
  );
}
