import { randomBytes, randomUUID, createHash } from "node:crypto";
import { UserRole } from "@prisma/client";
import { SignJWT, jwtVerify } from "jose";
import { db } from "@/lib/db";
import type { Principal } from "@/lib/authorization";

const TOKEN_ISSUER = "csmrda-encroachment-api";
const TOKEN_AUDIENCE = "csmrda-mobile-app";
const DEFAULT_ACCESS_TTL_SECONDS = 600;
const DEFAULT_REFRESH_TTL_DAYS = 30;

type MobileUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
};

export type MobileTokenResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: string;
  user: Pick<MobileUser, "id" | "email" | "name" | "role">;
};

function positiveIntegerEnv(
  name: string,
  fallback: number,
  maximum: number,
): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0 || value > maximum) {
    throw new Error(`${name} must be a positive integer no greater than ${maximum}`);
  }
  return value;
}

function mobileSecret(): Uint8Array {
  const secret = process.env.MOBILE_TOKEN_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("MOBILE_TOKEN_SECRET must contain at least 32 bytes");
  }
  return new TextEncoder().encode(secret);
}

export function accessTokenTtlSeconds(): number {
  return positiveIntegerEnv(
    "MOBILE_ACCESS_TOKEN_TTL_SECONDS",
    DEFAULT_ACCESS_TTL_SECONDS,
    3600,
  );
}

function refreshTokenTtlDays(): number {
  return positiveIntegerEnv(
    "MOBILE_REFRESH_TOKEN_TTL_DAYS",
    DEFAULT_REFRESH_TTL_DAYS,
    90,
  );
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function isRefreshSessionUsable(
  expiresAt: Date,
  revokedAt: Date | null,
  now: Date = new Date(),
): boolean {
  return revokedAt === null && expiresAt.getTime() > now.getTime();
}

async function createAccessToken(user: Pick<MobileUser, "id" | "role">) {
  const ttl = accessTokenTtlSeconds();
  const token = await new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(mobileSecret());
  return { token, ttl };
}

export async function verifyMobileAccessToken(
  token: string,
): Promise<Principal | null> {
  try {
    const { payload } = await jwtVerify(token, mobileSecret(), {
      algorithms: ["HS256"],
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
    if (
      typeof payload.sub !== "string" ||
      (payload.role !== UserRole.ADMIN && payload.role !== UserRole.SITE_VISITOR)
    ) {
      return null;
    }
    return { id: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

async function toTokenResponse(
  user: MobileUser,
  refreshToken: string,
  refreshExpiresAt: Date,
): Promise<MobileTokenResponse> {
  const { token, ttl } = await createAccessToken(user);
  return {
    accessToken: token,
    tokenType: "Bearer",
    expiresIn: ttl,
    refreshToken,
    refreshExpiresAt: refreshExpiresAt.toISOString(),
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
  };
}

export async function createMobileSession(
  user: Pick<MobileUser, "id" | "email" | "name" | "role">,
): Promise<MobileTokenResponse> {
  const refreshToken = randomBytes(32).toString("base64url");
  const refreshExpiresAt = new Date(
    Date.now() + refreshTokenTtlDays() * 24 * 60 * 60 * 1000,
  );
  const response = await toTokenResponse(
    { ...user, isActive: true },
    refreshToken,
    refreshExpiresAt,
  );
  await db.mobileRefreshToken.create({
    data: {
      tokenHash: hashRefreshToken(refreshToken),
      familyId: randomUUID(),
      userId: user.id,
      expiresAt: refreshExpiresAt,
    },
  });
  return response;
}

export async function rotateMobileSession(
  rawRefreshToken: string,
): Promise<MobileTokenResponse | null> {
  const tokenHash = hashRefreshToken(rawRefreshToken);
  return db.$transaction(async (transaction) => {
    const previous = await transaction.mobileRefreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: { id: true, email: true, name: true, role: true, isActive: true },
        },
      },
    });
    if (!previous) return null;

    const now = new Date();
    if (previous.revokedAt) {
      await transaction.mobileRefreshToken.updateMany({
        where: { familyId: previous.familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      return null;
    }
    if (
      !isRefreshSessionUsable(previous.expiresAt, previous.revokedAt, now) ||
      !previous.user.isActive
    ) {
      return null;
    }

    const nextRefreshToken = randomBytes(32).toString("base64url");
    const nextHash = hashRefreshToken(nextRefreshToken);
    const nextExpiresAt = new Date(
      Date.now() + refreshTokenTtlDays() * 24 * 60 * 60 * 1000,
    );
    const claimed = await transaction.mobileRefreshToken.updateMany({
      where: {
        id: previous.id,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { revokedAt: now, replacedByHash: nextHash },
    });
    if (claimed.count !== 1) return null;

    await transaction.mobileRefreshToken.create({
      data: {
        tokenHash: nextHash,
        familyId: previous.familyId,
        userId: previous.userId,
        expiresAt: nextExpiresAt,
      },
    });
    return toTokenResponse(previous.user, nextRefreshToken, nextExpiresAt);
  });
}

export async function revokeMobileSession(
  rawRefreshToken: string,
): Promise<void> {
  const existing = await db.mobileRefreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(rawRefreshToken) },
    select: { familyId: true },
  });
  if (!existing) return;
  await db.mobileRefreshToken.updateMany({
    where: { familyId: existing.familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
