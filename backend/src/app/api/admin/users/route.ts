import { NextRequest, NextResponse } from "next/server";
import { canManageUsers } from "@/lib/authorization";
import { getPrincipal } from "@/lib/auth";
import { hashPassword } from "@/lib/credentials";
import { db } from "@/lib/db";
import { badRequest, forbidden, jsonError, unauthorized } from "@/lib/http";
import { newUserSchema } from "@/lib/schemas";

const userView = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

export async function GET(request: NextRequest) {
  const principal = await getPrincipal(request);
  if (!principal) return unauthorized();
  if (!canManageUsers(principal)) return forbidden();

  const users = await db.user.findMany({
    select: userView,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ users });
}

export async function POST(request: NextRequest) {
  const principal = await getPrincipal(request);
  if (!principal) return unauthorized();
  if (!canManageUsers(principal)) return forbidden();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest();
  }
  const parsed = newUserSchema.safeParse(body);
  if (!parsed.success) return badRequest();

  const passwordHash = await hashPassword(parsed.data.password);
  try {
    const user = await db.$transaction(async (transaction) => {
      const created = await transaction.user.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email,
          phone: parsed.data.phone,
          passwordHash,
          role: parsed.data.role,
        },
        select: userView,
      });
      await transaction.auditLog.create({
        data: {
          actorId: principal.id,
          action: "USER_CREATED",
          targetType: "user",
          targetId: created.id,
          metadata: { role: created.role },
        },
      });
      return created;
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return jsonError("A user with this email already exists", 409);
    }
    throw error;
  }
}
