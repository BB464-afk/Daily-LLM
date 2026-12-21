import { NextResponse } from "next/server";
import {
  isAdminConfigured,
  isDemoModeEnabled,
  isOpenEmailSigninEnabled,
  isSheetsConfigured,
} from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Lightweight non-sensitive health check endpoint.
 * Never exposes secrets, spreadsheet IDs, emails, password hashes, or private data.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "hb-pulse",
      adminConfigured: isAdminConfigured(),
      openEmailSignin: isOpenEmailSigninEnabled(),
      sheetsConfigured: isSheetsConfigured(),
      demoMode: isDemoModeEnabled(),
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
