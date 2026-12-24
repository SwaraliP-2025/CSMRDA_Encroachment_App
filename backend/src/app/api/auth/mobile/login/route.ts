import { NextRequest, NextResponse } from "next/server";
import { verifyCredentials } from "@/lib/credentials";
import { createMobileSession } from "@/lib/mobile-tokens";
import { badRequest, jsonError } from "@/lib/http";
import { mobileLoginSchema } from "@/lib/schemas";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest();
  }
  const parsed = mobileLoginSchema.safeParse(body);
  if (!parsed.success) return badRequest();

  const user = await verifyCredentials(parsed.data);
  if (!user) return jsonError("Invalid email or password", 401);

  const tokens = await createMobileSession(user);
  return NextResponse.json(tokens, {
    headers: { "Cache-Control": "no-store" },
  });
}
