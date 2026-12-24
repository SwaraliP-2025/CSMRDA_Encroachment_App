import { NextRequest, NextResponse } from "next/server";
import { canManageUsers } from "@/lib/authorization";
import { getPrincipal } from "@/lib/auth";
import { db } from "@/lib/db";
import { forbidden, unauthorized } from "@/lib/http";

export async function GET(request: NextRequest) {
  const principal = await getPrincipal(request);
  if (!principal) return unauthorized();
  if (!canManageUsers(principal)) return forbidden();

  const [totalCases, caseStatuses, noticeCounts] = await Promise.all([
    db.encroachmentCase.count(),
    db.encroachmentCase.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    db.notice.groupBy({
      by: ["sequenceNumber"],
      where: {
        sequenceNumber: { in: [1, 2, 3] },
        status: { in: ["ISSUED", "SERVED"] },
      },
      _count: { _all: true },
    }),
  ]);

  const casesByStatus = Object.fromEntries(
    caseStatuses.map(({ status, _count }) => [status.toLowerCase(), _count._all]),
  );
  const noticesByNumber = { 1: 0, 2: 0, 3: 0 };
  for (const { sequenceNumber, _count } of noticeCounts) {
    noticesByNumber[sequenceNumber as 1 | 2 | 3] = _count._all;
  }

  return NextResponse.json(
    {
      generatedAt: new Date().toISOString(),
      totalCases,
      casesByStatus,
      totalNotices: noticesByNumber[1] + noticesByNumber[2] + noticesByNumber[3],
      noticesByNumber,
      first_notice_count: noticesByNumber[1],
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
