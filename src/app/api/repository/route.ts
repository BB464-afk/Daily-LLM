import { NextResponse } from "next/server";
import { getAuthorizedUser } from "@/lib/auth";
import { getRepositorySnapshot } from "@/lib/sheets";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getAuthorizedUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      {
        status: 401,
        headers: {
          "Cache-Control": "private, no-store, no-cache, must-revalidate",
          Vary: "Cookie",
        },
      },
    );
  }

  const snapshot = await getRepositorySnapshot();
  return NextResponse.json(snapshot, {
    status: 200,
    headers: {
      "Cache-Control": "private, no-store, no-cache, must-revalidate",
      Vary: "Cookie",
    },
  });
}
