import { NextRequest, NextResponse } from "next/server";
import { canManageUsers } from "@/lib/authorization";
import { getPrincipal } from "@/lib/auth";
import { hashPassword } from "@/lib/credentials";
import { db } from "@/lib/db";
import { badRequest, forbidden, jsonError, unauthorized } from "@/lib/http";
import { updateUserSchema } from "@/lib/schemas";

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

type RouteContext = { params: Promise<{ userId: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const principal = await getPrincipal(request);
  if (!principal) return unauthorized();
  if (!canManageUsers(principal)) return forbidden();

  const { userId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest();
  }
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) return badRequest();

  if (
    userId === principal.id &&
    (parsed.data.role !== undefined && parsed.data.role !== "ADMIN" ||
      parsed.data.isActive === false)
  ) {
    return jsonError("You cannot remove your own administrator access", 400);
  }

  const currentUser = await db.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!currentUser) return jsonError("User not found", 404);

  const { password, ...userFields } = parsed.data;
  const data = {
    ...userFields,
    ...(password ? { passwordHash: await hashPassword(password) } : {}),
  };
  const user = await db.$transaction(async (transaction) => {
    const updated = await transaction.user.update({
      where: { id: userId },
      data,
      select: userView,
    });
    await transaction.auditLog.create({
      data: {
        actorId: principal.id,
        action: "USER_UPDATED",
        targetType: "user",
        targetId: userId,
        metadata: { updatedFields: Object.keys(parsed.data).filter((key) => key !== "password") },
      },
    });
    if (password !== undefined || parsed.data.isActive === false) {
      await transaction.mobileRefreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return updated;
  });
  return NextResponse.json({ user });
}
