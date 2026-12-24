import { NextRequest, NextResponse } from "next/server";
import { badRequest, jsonError } from "@/lib/http";
import { rotateMobileSession } from "@/lib/mobile-tokens";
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

  const tokens = await rotateMobileSession(parsed.data.refreshToken);
  if (!tokens) return jsonError("Invalid or expired refresh token", 401);
  return NextResponse.json(tokens, {
    headers: { "Cache-Control": "no-store" },
  });
}
