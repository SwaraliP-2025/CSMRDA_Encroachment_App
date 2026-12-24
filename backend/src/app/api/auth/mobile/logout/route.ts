import { NextRequest, NextResponse } from "next/server";
import { revokeMobileSession } from "@/lib/mobile-tokens";
import { badRequest } from "@/lib/http";
import { mobileRefreshSchema } from "@/lib/schemas";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest();
  }
  const parsed = mobileRefreshSchema.safeParse(body);
  if (!parsed.success) return badRequest();

  await revokeMobileSession(parsed.data.refreshToken);
  return NextResponse.json(
    { success: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
