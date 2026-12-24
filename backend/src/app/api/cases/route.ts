import { NextRequest, NextResponse } from "next/server";
import { canCreateCase } from "@/lib/authorization";
import { getPrincipal } from "@/lib/auth";
import { db } from "@/lib/db";
import { badRequest, forbidden, unauthorized } from "@/lib/http";
import { createCaseSchema } from "@/lib/schemas";

const caseView = {
  village: { select: { id: true, name: true, taluka: true, district: true } },
  createdBy: { select: { id: true, name: true } },
};

export async function GET(request: NextRequest) {
  const principal = await getPrincipal(request);
  if (!principal) return unauthorized();

  const cases = await db.encroachmentCase.findMany({
    where: principal.role === "ADMIN" ? {} : { createdById: principal.id },
    include: caseView,
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ cases });
}

export async function POST(request: NextRequest) {
  const principal = await getPrincipal(request);
  if (!principal) return unauthorized();
  if (!canCreateCase(principal)) return forbidden();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest();
  }
  const parsed = createCaseSchema.safeParse(body);
  if (!parsed.success) return badRequest();

  const village = await db.village.findUnique({
    where: { id: parsed.data.villageId },
    select: { id: true },
  });
  if (!village) return badRequest("Unknown village");

  const created = await db.$transaction(async (transaction) => {
    const record = await transaction.encroachmentCase.create({
      data: { ...parsed.data, createdById: principal.id },
      include: caseView,
    });
    await transaction.auditLog.create({
      data: {
        actorId: principal.id,
        caseId: record.id,
        action: "CASE_CREATED",
        targetType: "case",
        targetId: record.id,
      },
    });
    return record;
  });
  return NextResponse.json({ case: created }, { status: 201 });
}
