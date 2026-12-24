import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  caseNoticeStatusCounts,
  caseOriginCounts,
  legacyRecord,
  noticeCounts,
  validateCasePayload,
  validateCaseTransition,
  villageStatistics,
} from '../src/index.js';

const villages = JSON.parse(await readFile(new URL('../src/villages.json', import.meta.url), 'utf8'));

test('server allowlist contains exactly the approved 299 villages', () => {
  assert.equal(villages.length, 299);
  assert.equal(new Set(villages.map((village) => village.nameEn)).size, 299);
});

test('server allowlist matches the mobile app village list', async () => {
  const source = await readFile(new URL('../../../../src/villages.ts', import.meta.url), 'utf8');
  const assignment = 'export const VILLAGES: readonly VillageEntry[] = ';
  const start = source.indexOf(assignment) + assignment.length;
  const end = source.indexOf('\n];', start) + 2;
  assert.deepEqual(villages, JSON.parse(source.slice(start, end)));
});

test('legacy import accepts app CSV fields and resolves Marathi village names', () => {
  const village = villages[0];
  const imported = legacyRecord({
    village: village.nameMr,
    taluka: village.talukaMr,
    gat_number: '58/2',
    owner_name: 'Test Owner',
    notices_issued: 2,
    notice_stage: 'notice2',
  }, 'legacy.csv');

  assert.equal(imported.village_name, village.nameEn);
  assert.equal(imported.taluka_name, village.talukaEn);
  assert.equal(imported.gat_number, '58/2');
  assert.equal(imported.notices_issued, 2);
});

test('legacy import rejects unapproved villages and mismatched notice stages', () => {
  assert.throws(() => legacyRecord({
    village: 'Unapproved village',
    gat_number: '1',
    notices_issued: 0,
    notice_stage: 'none',
  }, 'legacy.csv'), /approved 299-village list/);

  assert.throws(() => legacyRecord({
    village: villages[0].nameEn,
    taluka: villages[0].talukaEn,
    gat_number: '1',
    owner_name: 'Test Owner',
    notices_issued: 2,
    notice_stage: 'notice1',
  }, 'legacy.csv'), /conflicting notice count and stage/);
});

test('case validation rejects parcel names outside the approved village list', () => {
  assert.throws(() => validateCasePayload({
    uniqueId: 'CS-2026-001',
    ownerName: 'Test Owner',
    mobile: '0000000000',
    village: 'Unapproved village',
    gatNo: '58/2',
    address: 'Test address',
    createdAt: Date.now(),
    status: 'open',
    notices: [],
  }, 'case-id'), /approved 299-village list/);
});

test('case validation stores complaint provenance and rejects invalid complaint dates', () => {
  const village = villages[0];
  const payload = {
    uniqueId: 'CS-2026-001',
    ownerName: 'Test Owner',
    mobile: '0000000000',
    village: village.nameEn,
    taluka: village.talukaEn,
    gatNo: '58/2',
    address: 'Test address',
    createdAt: Date.now(),
    status: 'open',
    notices: [],
    origin: 'complaint',
    complaintReference: 'T-42',
    complaintReceivedAt: '2026-12-20',
  };
  const validated = validateCasePayload(payload, 'case-id');
  assert.equal(validated.origin, 'complaint');
  assert.equal(validated.complaintReference, 'T-42');
  assert.equal(validated.complaintReceivedAt, '2026-12-20');
  assert.equal(validateCasePayload({ ...payload, origin: undefined }, 'old-case').origin, 'department_inspection');
  assert.throws(() => validateCasePayload({ ...payload, complaintReceivedAt: '2026-02-31' }, 'case-id'), /date is invalid/);
  const geotagged = validateCasePayload({
    ...payload,
    latitude: 19.876543,
    longitude: 75.123456,
    pendingFirstNotice: true,
  }, 'geotagged-case');
  assert.equal(geotagged.latitude, 19.876543);
  assert.equal(geotagged.longitude, 75.123456);
  assert.equal(geotagged.pendingFirstNotice, true);
  assert.throws(() => validateCasePayload({ ...payload, latitude: 19.8 }, 'partial-gps'), /provided together/);
  assert.throws(() => validateCasePayload({ ...payload, latitude: 91, longitude: 75 }, 'invalid-gps'), /between -90 and 90/);
  assert.deepEqual(caseOriginCounts([{ origin: 'complaint' }, { origin: 'department_inspection' }, {}]), {
    departmentInspection: 2,
    complaint: 1,
  });
});

test('notice aggregates include case stages, legacy counts, and village totals', () => {
  const village = villages[0];
  const now = Date.now();
  const cases = [{
    id: 'case-1',
    uniqueId: 'CS-2026-001',
    ownerName: 'Test Owner',
    village: village.nameEn,
    taluka: village.talukaEn,
    status: 'open',
    notices: [
      { no: 1, issuedAt: now - 2_000, dueAt: now - 1_000 },
      { no: 2, issuedAt: now - 500, dueAt: now + 5_000 },
    ],
  }];
  const legacyRecordPayload = {
    village_name: village.nameEn,
    taluka_name: village.talukaEn,
    notices_issued: 2,
    notice_stage: 'notice2',
  };
  const legacyRows = [{ payload: JSON.stringify(legacyRecordPayload) }];

  assert.deepEqual(noticeCounts(cases, legacyRows).byNoticeNumber, { '1': 2, '2': 2, '3': 0 });
  assert.deepEqual(caseNoticeStatusCounts(cases, now)['1'], { issued: 1, active: 0, expired: 1, resolved: 0 });
  assert.deepEqual(caseNoticeStatusCounts(cases, now)['2'], { issued: 1, active: 1, expired: 0, resolved: 0 });
  assert.deepEqual(villageStatistics(cases, [legacyRecordPayload]), [{
    village: village.nameEn,
    taluka: village.talukaEn,
    cases: 1,
    legacyRecords: 1,
    notices: { '1': 2, '2': 2, '3': 0 },
    totalIssuedNotices: 4,
  }]);
});

test('First Notice count changes only when its saved notice record is present', () => {
  const pending = { id: 'case-2', status: 'open', pendingFirstNotice: true, notices: [] };
  assert.equal(noticeCounts([pending], []).byNoticeNumber['1'], 0);

  const issued = {
    ...pending,
    pendingFirstNotice: false,
    notices: [{ no: 1, noticeId: 'N1-CS-2026-002', issuedAt: 100, dueAt: 200, storagePath: 'private-file-id' }],
  };
  assert.equal(noticeCounts([issued], []).byNoticeNumber['1'], 1);
});

test('notice escalation requires a saved post-expiry non-compliance review', () => {
  const notice1 = { no: 1, issuedAt: 0, dueAt: 1_000 };
  const existing = { status: 'open', notices: [notice1] };
  const next = {
    status: 'open',
    notices: [notice1, { no: 2, issuedAt: 1_001, dueAt: 2_000 }],
  };

  assert.throws(() => validateCaseTransition(existing, next, 1_001), /post-expiry non-compliance review/);
  assert.throws(() => validateCaseTransition({
    ...existing,
    noticeReviews: { 1: { checkedAt: 1_000, complied: true, tippani: 'Compliant' } },
  }, next, 1_001), /post-expiry non-compliance review/);
  assert.doesNotThrow(() => validateCaseTransition({
    ...existing,
    noticeReviews: { 1: { checkedAt: 1_000, complied: false, tippani: 'Violation remains' } },
  }, next, 1_001));
  assert.throws(() => validateCaseTransition({
    ...existing,
    noticeReviews: { 1: { checkedAt: 999, complied: false, tippani: 'Checked early' } },
  }, next, 1_001), /post-expiry non-compliance review/);
});

test('case payload accepts a valid post-expiry review and rejects an early one', () => {
  const village = villages[0];
  const notice = { no: 1, issuedAt: 100, dueAt: 200 };
  const payload = {
    uniqueId: 'CS-2026-002',
    ownerName: 'Test Owner',
    village: village.nameEn,
    taluka: village.talukaEn,
    gatNo: '58/2',
    address: '',
    createdAt: 100,
    status: 'open',
    notices: [notice],
    noticeReviews: { 1: { checkedAt: 200, complied: false, tippani: '' } },
  };
  assert.equal(validateCasePayload(payload, 'case-id').noticeReviews[1].complied, false);
  assert.throws(() => validateCasePayload({
    ...payload,
    noticeReviews: { 1: { checkedAt: 199, complied: false, tippani: '' } },
  }, 'case-id'), /predates the notice deadline/);
});

test('panchnama requires a post-expiry Notice 3 non-compliance review', () => {
  const current = {
    status: 'open',
    notices: [
      { no: 1, issuedAt: 0, dueAt: 100 },
      { no: 2, issuedAt: 100, dueAt: 200 },
      { no: 3, issuedAt: 200, dueAt: 1_000 },
    ],
  };
  const panchnama = { ...current, status: 'panchnama' };
  assert.throws(() => validateCaseTransition(current, panchnama, 1_001), /Notice 3 is required before panchnama/);
  assert.doesNotThrow(() => validateCaseTransition({
    ...current,
    noticeReviews: { 3: { checkedAt: 1_000, complied: false, tippani: 'Violation remains' } },
  }, panchnama, 1_001));
});
