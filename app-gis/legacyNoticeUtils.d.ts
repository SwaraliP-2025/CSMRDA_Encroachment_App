export interface LegacyNoticeRecord {
  id?: string;
  gat_number?: string;
  gut_number?: string;
  gat_no?: string;
  mauje_name?: string;
  mauje?: string;
  village_name?: string;
  taluka_name?: string;
  owner_name?: string;
  notice_stage?: string;
  notices_issued?: number;
  legacy_notice_documents?: Array<Record<string, unknown>>;
}

export interface LegacyNoticeGroup {
  key: string;
  village_name: string;
  taluka_name: string;
  gat_number: string;
  records: LegacyNoticeRecord[];
  owners: string[];
  documents: Array<Record<string, unknown>>;
}

export function normalizeGat(value: unknown): string;
export function normalizeLocation(value: unknown): string;
export function noticeStageRank(record: LegacyNoticeRecord): number;
export function noticeStageLabel(rank: number): string;
export function groupLegacyNoticeRecords(records: LegacyNoticeRecord[]): LegacyNoticeGroup[];
export function matchNoticeGroupForFeature(
  feature: { properties?: Record<string, unknown> } | null | undefined,
  groups: LegacyNoticeGroup[],
): LegacyNoticeGroup | null;
