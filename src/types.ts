export type NoticeNo = 1 | 2 | 3;

export interface Notice {
  no: NoticeNo;
  outwardNo?: string;
  noticeId?: string;
  issuedAt: number;
  dueAt: number;
  documentUri?: string;
  storagePath?: string;
}

export type InspectionDocumentStatus = 'presented' | 'not_presented' | 'not_applicable';

export interface SitePhoto {
  id: string;
  uri: string;
  fileName: string;
  capturedAt: number;
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export interface InspectionDocument {
  id: string;
  checklistIndex: number;
  documentType: string;
  fileName: string;
  originalFileName: string;
  mimeType: 'application/pdf';
  sizeBytes: number;
  uploadedAt: number;
  uri?: string;
  storagePath?: string;
}

export interface SiteInspection {
  inspectedAt: number;
  documents: InspectionDocumentStatus[];
  note: string;
  sitePhotos?: SitePhoto[];
  documentUploads?: InspectionDocument[];
}

/** Khulasa = owner's reply with documents against Notice 1 */
export interface Khulasa {
  receivedAt: number;
  docs: boolean[]; // one flag per item of DOC_CHECKLIST
  verdict: 'justified' | 'not_justified';
  tippani: string; // officer's note
}

/** Tick for "whatever the notice said has been complied or not" (Notice 2 / 3) */
export interface Compliance {
  checkedAt: number;
  complied: boolean;
  tippani: string;
  siteVerified?: boolean;
  citizenAction?: 'none' | 'regularisation_request' | 'removed_or_rectified' | 'other';
  townPlanningStatus?: 'not_referred' | 'pending' | 'approved' | 'rejected';
  townPlanningNote?: string;
}

export interface NoticeReview {
  checkedAt: number;
  complied: boolean;
  tippani: string;
}

export type EvidenceStage = 'site_visit' | 'panchnama' | 'demolition';

export interface CaseEvidence {
  id: string;
  uri: string;
  fileName: string;
  mediaType: 'image' | 'video';
  mimeType?: string;
  stage: EvidenceStage;
  recordedAt: number;
  durationMs?: number;
  sizeBytes?: number;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
}

export type CaseStatus = 'open' | 'panchnama' | 'closed' | 'no_notice';
export type ClosureReason = 'authorized' | 'complied' | 'action_taken' | 'documents_verified' | 'regularized';
export type CaseOrigin = 'department_inspection' | 'complaint';

export interface Case {
  id: string;
  uniqueId: string; // e.g. CS-2026-0001
  revision?: number;
  isDemo?: boolean;
  origin: CaseOrigin;
  complaintReference?: string;
  complaintReceivedAt?: string;
  ownerName: string;
  mobile: string;
  village: string;
  maujeNumber?: string;
  taluka?: string;
  district?: string;
  gatNo: string; // Gat / Survey / CTS no.
  address: string;
  createdAt: number;
  latitude?: number;
  longitude?: number;
  pendingFirstNotice?: boolean;
  inspection?: SiteInspection;
  notices: Notice[]; // 1 to 3 entries
  khulasa?: Khulasa;
  compliance: { 2?: Compliance; 3?: Compliance };
  noticeReviews?: Partial<Record<NoticeNo, NoticeReview>>;
  evidence?: CaseEvidence[];
  status: CaseStatus;
  panchnama?: { at: number; note: string };
  closure?: { at: number; reason: ClosureReason; tippani: string };
  log: { at: number; text: string }[];
}

export type AlertKind = 'ISSUE_2' | 'ISSUE_3' | 'PANCHNAMA' | 'DUE_SOON';

export interface AlertItem {
  key: string;
  kind: AlertKind;
  caseId: string;
  uniqueId: string;
  ownerName: string;
  outwardNo?: string;
  noticeNo: NoticeNo;
  dueAt: number;
  title: string;
  message: string;
}

export interface LegacyRecord {
  id: string;
  village_name: string;
  taluka_name: string;
  gat_number: string;
  owner_name: string;
  non_compliant_elements: string[];
  notices_issued: number;
  notice_stage: 'none' | 'notice1' | 'notice2' | 'notice3' | 'unknown';
  existing_case_status: string | null;
  source_file_name: string | null;
  imported_at: string;
}
