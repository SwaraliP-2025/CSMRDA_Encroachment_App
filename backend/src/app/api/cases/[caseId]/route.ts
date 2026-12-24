import { NextRequest, NextResponse } from "next/server";
import { canReadCase, canUpdateCase } from "@/lib/authorization";
import { getPrincipal } from "@/lib/auth";
import { db } from "@/lib/db";
import { badRequest, forbidden, jsonError, unauthorized } from "@/lib/http";
import { updateCaseSchema } from "@/lib/schemas";

const caseView = {
  village: { select: { id: true, name: true, taluka: true, district: true } },
  createdBy: { select: { id: true, name: true } },
};

type RouteContext = { params: Promise<{ caseId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const principal = await getPrincipal(request);
  if (!principal) return unauthorized();
  const { caseId } = await context.params;

  const record = await db.encroachmentCase.findUnique({
    where: { id: caseId },
    include: caseView,
  });
  if (!record || !canReadCase(principal, record)) {
    return jsonError("Case not found", 404);
  }
  return NextResponse.json({ case: record });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const principal = await getPrincipal(request);
  if (!principal) return unauthorized();
  const { caseId } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest();
  }
  const parsed = updateCaseSchema.safeParse(body);
  if (!parsed.success) return badRequest();

  const existing = await db.encroachmentCase.findUnique({
    where: { id: caseId },
    select: { id: true, createdById: true, status: true },
  });
  if (!existing) return jsonError("Case not found", 404);
  if (!canUpdateCase(principal, existing)) return forbidden();

  if (parsed.data.villageId) {
    const village = await db.village.findUnique({
      where: { id: parsed.data.villageId },
      select: { id: true },
    });
    if (!village) return badRequest("Unknown village");
  }

  const updated = await db.$transaction(async (transaction) => {
    const result = await transaction.encroachmentCase.updateMany({
      where: {
        id: caseId,
        createdById: principal.id,
        status: "OPEN",
      },
      data: parsed.data,
    });
    if (result.count !== 1) return null;

    const record = await transaction.encroachmentCase.findUnique({
      where: { id: caseId },
      include: caseView,
    });
    if (!record) return null;
    await transaction.auditLog.create({
      data: {
        actorId: principal.id,
        caseId,
        action: "CASE_UPDATED",
        targetType: "case",
        targetId: caseId,
        metadata: { updatedFields: Object.keys(parsed.data) },
      },
    });
    return record;
  });

  if (!updated) return jsonError("Case not found or no longer open", 404);
  return NextResponse.json({ case: updated });
}
