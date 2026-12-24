import { UserRole } from "@prisma/client";
import type { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import type { Session } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { db } from "@/lib/db";
import type { Principal } from "@/lib/authorization";
import { verifyMobileAccessToken } from "@/lib/mobile-tokens";

export async function getPrincipal(
  request: NextRequest,
): Promise<Principal | null> {
  const authorization = request.headers.get("authorization");
  if (authorization !== null) {
    const match = /^Bearer\s+([^\s]+)$/i.exec(authorization);
    if (!match) return null;
    const tokenPrincipal = await verifyMobileAccessToken(match[1]);
    if (!tokenPrincipal) return null;
    const user = await db.user.findUnique({
      where: { id: tokenPrincipal.id },
      select: { id: true, role: true, isActive: true },
    });
    if (!user?.isActive) return null;
    return { id: user.id, role: user.role };
  }

  const session: Session | null = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return null;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, isActive: true },
  });
  if (!user?.isActive) return null;
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.SITE_VISITOR) {
    return null;
  }
  return { id: user.id, role: user.role };
}
