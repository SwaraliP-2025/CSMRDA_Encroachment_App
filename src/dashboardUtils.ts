import { Case } from './types';
import { getStats, operationalCases, stageOf } from './rules';
import { StaffRole, rolePermissions } from './auth';

export interface DashboardStats {
  properties: number;
  complaintCases: number;
  totalNotices: number;
  notice1Count: number;
  notice2Count: number;
  notice3Count: number;
  compliant: number;
  pending: number;
  regularisation: number;
  activeCases: number;
  expiredCases: number;
  closedCases: number;
  panchnama: number;
  noNotice: number;
  alerts: number;
}

/**
 * Calculate dashboard statistics based on role
 * Supervisors see analytics-only view
 * Officers see operational data with write capability
 */
export function calculateDashboardStats(cases: Case[], now: number, role: StaffRole | null): DashboardStats {
  const reportCases = operationalCases(cases);
  const stats = getStats(reportCases, now);

  const complaintCases = reportCases.filter((record) => record.origin === 'complaint').length;
  const properties = new Set(reportCases.map((record) =>
    `${record.village.trim().toLocaleLowerCase()}|${(record.taluka ?? '').trim().toLocaleLowerCase()}|${record.gatNo.trim().toLocaleLowerCase()}`,
  )).size;

  const compliant = reportCases.filter((record) => record.closure?.reason === 'complied').length;
  const regularisation = reportCases.filter((record) =>
    record.closure?.reason === 'regularized' || record.compliance[2]?.citizenAction === 'regularisation_request',
  ).length;

  const expiredCases = reportCases.filter((record) => stageOf(record, now) === 'expired').length;
  const activeCases = reportCases.filter((record) => stageOf(record, now) === 'active').length;

  const totalNotices = stats.perNotice[1].issued + stats.perNotice[2].issued + stats.perNotice[3].issued;

  return {
    properties,
    complaintCases,
    totalNotices,
    notice1Count: stats.perNotice[1].issued,
    notice2Count: stats.perNotice[2].issued,
    notice3Count: stats.perNotice[3].issued,
    compliant,
    pending: stats.open + stats.panchnama,
    regularisation,
    activeCases,
    expiredCases,
    closedCases: stats.closed,
    panchnama: stats.panchnama,
    noNotice: stats.noNotice,
    alerts: stats.alerts,
  };
}

/**
 * Determine which dashboard view to show based on role
 * - supervisor: analytics dashboard (read-only, high-level overview)
 * - officer: operational dashboard (with write buttons)
 * - admin: admin dashboard (with user management)
 * - viewer: limited analytics dashboard
 */
export function getDashboardView(role: StaffRole | null): 'supervisor' | 'officer' | 'admin' | 'viewer' {
  if (role === 'admin') return 'admin';
  if (role === 'supervisor') return 'supervisor';
  if (role === 'officer') return 'officer';
  return 'viewer';
}

/**
 * Supervisor-specific analytics breakdown
 * Shows all notice statistics without write capability
 */
export function getSupervisionAnalytics(cases: Case[], now: number) {
  const reportCases = operationalCases(cases);
  const stats = getStats(reportCases, now);

  return {
    // Total notices breakdown
    totalNotices: stats.perNotice[1].issued + stats.perNotice[2].issued + stats.perNotice[3].issued,
    firstNotices: stats.perNotice[1].issued,
    secondNotices: stats.perNotice[2].issued,
    thirdNotices: stats.perNotice[3].issued,

    // Case status breakdown
    openCases: stats.open,
    closedCases: stats.closed,
    panchnama: stats.panchnama,
    noNotice: stats.noNotice,

    // Compliance metrics
    compliant: reportCases.filter((r) => r.closure?.reason === 'complied').length,
    regularized: reportCases.filter((r) =>
      r.closure?.reason === 'regularized' || r.compliance[2]?.citizenAction === 'regularisation_request'
    ).length,

    // Deadline metrics
    alerts: stats.alerts,
    expiredCases: reportCases.filter((r) => stageOf(r, now) === 'expired').length,
    activeCases: reportCases.filter((r) => stageOf(r, now) === 'active').length,

    // Property metrics
    properties: new Set(reportCases.map((r) =>
      `${r.village.trim().toLocaleLowerCase()}|${(r.taluka ?? '').trim().toLocaleLowerCase()}|${r.gatNo.trim().toLocaleLowerCase()}`,
    )).size,

    complaintBasedCases: reportCases.filter((r) => r.origin === 'complaint').length,
  };
}
