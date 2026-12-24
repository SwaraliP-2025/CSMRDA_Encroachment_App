import { describe, expect, it } from "vitest";
import {
  canCreateCase,
  canManageUsers,
  canReadCase,
  canUpdateCase,
} from "@/lib/authorization";

const visitor = { id: "visitor-1", role: "SITE_VISITOR" as const };
const otherVisitor = { id: "visitor-2", role: "SITE_VISITOR" as const };
const admin = { id: "admin-1", role: "ADMIN" as const };
const openOwnCase = { createdById: visitor.id, status: "OPEN" as const };

describe("role and case access rules", () => {
  it("allows only site visitors to create cases", () => {
    expect(canCreateCase(visitor)).toBe(true);
    expect(canCreateCase(admin)).toBe(false);
  });

  it("limits visitors to their cases while admins can read any case", () => {
    expect(canReadCase(visitor, openOwnCase)).toBe(true);
    expect(canReadCase(otherVisitor, openOwnCase)).toBe(false);
    expect(canReadCase(admin, openOwnCase)).toBe(true);
  });

  it("allows updates only by the owner while a case is open", () => {
    expect(canUpdateCase(visitor, openOwnCase)).toBe(true);
    expect(canUpdateCase(otherVisitor, openOwnCase)).toBe(false);
    expect(canUpdateCase(admin, openOwnCase)).toBe(false);
    expect(
      canUpdateCase(visitor, { ...openOwnCase, status: "CLOSED" }),
    ).toBe(false);
  });

  it("reserves user management for admins", () => {
    expect(canManageUsers(admin)).toBe(true);
    expect(canManageUsers(visitor)).toBe(false);
  });
});
