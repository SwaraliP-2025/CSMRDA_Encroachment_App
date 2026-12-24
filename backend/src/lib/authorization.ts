import type { CaseStatus, UserRole } from "@prisma/client";

export type Principal = {
  id: string;
  role: UserRole;
};

export type CaseAccessState = {
  createdById: string;
  status: CaseStatus;
};

export function canCreateCase(principal: Principal): boolean {
  return principal.role === "SITE_VISITOR";
}

export function canReadCase(
  principal: Principal,
  target: Pick<CaseAccessState, "createdById">,
): boolean {
  return (
    principal.role === "ADMIN" || target.createdById === principal.id
  );
}

export function canUpdateCase(
  principal: Principal,
  target: CaseAccessState,
): boolean {
  return (
    principal.role === "SITE_VISITOR" &&
    target.createdById === principal.id &&
    target.status === "OPEN"
  );
}

export function canManageUsers(principal: Principal): boolean {
  return principal.role === "ADMIN";
}
