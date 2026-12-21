import { NextResponse } from "next/server";
import { getAuthorizedUser } from "@/lib/auth";
import { getRepositorySnapshot } from "@/lib/sheets";

export const dynamic = "force-dynamic";

/**
 * Admin-only endpoint to force-refresh the server-side Google Sheets cache
 * immediately after publishing a new edition.
 */
export async function POST() {
  const user = await getAuthorizedUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  if (user.role !== "admin") {
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const snapshot = await getRepositorySnapshot({ forceRefresh: true });
  return NextResponse.json(
    {
      ok: true,
      mode: snapshot.meta.mode,
      editionsCount: snapshot.editions.length,
      newsCount: snapshot.news.length,
      fetchedAtIso: snapshot.meta.fetchedAtIso,
      isStale: snapshot.meta.isStale,
      warningsCount: snapshot.meta.warnings.length,
    },
    { status: 200, headers: { "Cache-Control": "private, no-store" } },
  );
}
