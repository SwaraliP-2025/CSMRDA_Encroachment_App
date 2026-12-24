import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  accessTokenTtlSeconds,
  hashRefreshToken,
  isRefreshSessionUsable,
} from "@/lib/mobile-tokens";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("mobile token rules", () => {
  it("stores only a one-way digest of each opaque refresh token", () => {
    const rawToken = "refresh-token-that-is-not-stored";
    expect(hashRefreshToken(rawToken)).toBe(
      createHash("sha256").update(rawToken, "utf8").digest("hex"),
    );
    expect(hashRefreshToken(rawToken)).not.toBe(rawToken);
    expect(hashRefreshToken(rawToken)).toBe(hashRefreshToken(rawToken));
  });

  it("accepts only unrevoked refresh sessions that have not expired", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const expiry = new Date("2026-01-02T00:00:00.000Z");
    expect(isRefreshSessionUsable(expiry, null, now)).toBe(true);
    expect(isRefreshSessionUsable(expiry, now, now)).toBe(false);
    expect(isRefreshSessionUsable(now, null, now)).toBe(false);
  });

  it("keeps mobile access tokens short lived and rejects unsafe TTL values", () => {
    vi.stubEnv("MOBILE_ACCESS_TOKEN_TTL_SECONDS", "");
    expect(accessTokenTtlSeconds()).toBe(600);
    vi.stubEnv("MOBILE_ACCESS_TOKEN_TTL_SECONDS", "3601");
    expect(() => accessTokenTtlSeconds()).toThrow();
  });
});
