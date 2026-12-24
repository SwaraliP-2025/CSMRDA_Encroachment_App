import { NextResponse } from "next/server";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function unauthorized() {
  return jsonError("Authentication required", 401);
}

export function forbidden() {
  return jsonError("Insufficient permissions", 403);
}

export function badRequest(message = "Invalid request body") {
  return jsonError(message, 400);
}
