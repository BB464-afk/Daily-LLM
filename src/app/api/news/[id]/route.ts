import { NextResponse } from "next/server";
import { getAuthorizedUser } from "@/lib/auth";
import { getPublishedNewsById } from "@/lib/sheets";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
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

  const { id } = await context.params;
  const decodedId = decodeURIComponent(id).trim();
  if (!decodedId) {
    return NextResponse.json({ error: "Invalid news ID." }, { status: 400 });
  }

  const { item, edition } = await getPublishedNewsById(decodedId);
  if (!item) {
    return NextResponse.json(
      { error: "Announcement not found or not published." },
      {
        status: 404,
        headers: {
          "Cache-Control": "private, no-store, no-cache, must-revalidate",
          Vary: "Cookie",
        },
      },
    );
  }

  return NextResponse.json(
    { item, edition },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
        Vary: "Cookie",
      },
    },
  );
}
