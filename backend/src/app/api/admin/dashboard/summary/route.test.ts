import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getPrincipal: vi.fn(),
  countCases: vi.fn(),
  groupCases: vi.fn(),
  groupNotices: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ getPrincipal: mocks.getPrincipal }));
vi.mock("@/lib/db", () => ({
  db: {
    encroachmentCase: {
      count: mocks.countCases,
      groupBy: mocks.groupCases,
    },
    notice: { groupBy: mocks.groupNotices },
  },
}));

import { GET } from "./route";

const request = () => new NextRequest("https://api.example.test/api/admin/dashboard/summary");

describe("admin dashboard summary route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns server-side case and issued notice counts to administrators", async () => {
    mocks.getPrincipal.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
    mocks.countCases.mockResolvedValue(4);
    mocks.groupCases.mockResolvedValue([
      { status: "OPEN", _count: { _all: 3 } },
      { status: "CLOSED", _count: { _all: 1 } },
    ]);
    mocks.groupNotices.mockResolvedValue([
      { sequenceNumber: 1, _count: { _all: 2 } },
      { sequenceNumber: 3, _count: { _all: 1 } },
    ]);

    const response = await GET(request());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      totalCases: 4,
      casesByStatus: { open: 3, closed: 1 },
      totalNotices: 3,
      noticesByNumber: { 1: 2, 2: 0, 3: 1 },
      first_notice_count: 2,
    });
    expect(mocks.groupNotices).toHaveBeenCalledWith({
      by: ["sequenceNumber"],
      where: {
        sequenceNumber: { in: [1, 2, 3] },
        status: { in: ["ISSUED", "SERVED"] },
      },
      _count: { _all: true },
    });
  });

  it("denies non-admin callers without querying the dashboard data", async () => {
    mocks.getPrincipal.mockResolvedValue({ id: "visitor-1", role: "SITE_VISITOR" });

    const response = await GET(request());

    expect(response.status).toBe(403);
    expect(mocks.countCases).not.toHaveBeenCalled();
    expect(mocks.groupCases).not.toHaveBeenCalled();
    expect(mocks.groupNotices).not.toHaveBeenCalled();
  });
});
