import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Client, ID, Query, Storage, TablesDB, Users } from 'node-appwrite';

const VILLAGES = JSON.parse(readFileSync(new URL('./villages.json', import.meta.url), 'utf8'));
const ROLES = new Set(['admin', 'supervisor', 'officer', 'viewer']);
const DOCUMENT_TYPES = [
  'satbara',
  'original_owner_proof',
  'mojani_map',
  'development_agreement',
  'na_permission',
  'gram_panchayat_permission',
  'property_tax_receipt',
  'csmrda_zone_certificate',
  'building_permission_application',
  'sanctioned_building_plan',
  'construction_type',
  'court_case_details',
];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PAGE_SIZE = 100;

function response(res, status, body) {
  return res.json(body, status);
}

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function parseBody(req) {
  if (req.bodyJson && typeof req.bodyJson === 'object') return req.bodyJson;
  if (!req.bodyRaw) return {};
  try {
    return JSON.parse(req.bodyRaw);
  } catch {
    fail(400, 'Request body must be valid JSON.');
  }
}

function jsonColumn(value) {
  return JSON.stringify(value);
}

function parseColumn(value, fallback) {
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function text(value, field, max = 500) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    fail(400, `${field} is required and must be no more than ${max} characters.`);
  }
  return value.trim();
}

function optionalText(value, field, max = 500) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > max) fail(400, `${field} must be no more than ${max} characters.`);
  return value.trim();
}

function positiveInt(value, field, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isInteger(value) || value < 1 || value > max) fail(400, `${field} is invalid.`);
  return value;
}

function appwrite(req) {
  const key = req.headers['x-appwrite-key'];
  if (!key) fail(500, 'Appwrite Function runtime key is unavailable.');
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    .setKey(key);
  return {
    tables: new TablesDB(client),
    users: new Users(client),
    storage: new Storage(client),
  };
}

function config() {
  const required = [
    'APPWRITE_DATABASE_ID',
    'APPWRITE_CASES_TABLE_ID',
    'APPWRITE_LEGACY_TABLE_ID',
    'APPWRITE_INSPECTION_DOCUMENTS_TABLE_ID',
    'APPWRITE_NOTICE_DOCUMENTS_TABLE_ID',
    'APPWRITE_PUSH_TOKENS_TABLE_ID',
    'APPWRITE_ALERT_DELIVERIES_TABLE_ID',
    'APPWRITE_INSPECTION_BUCKET_ID',
    'APPWRITE_LEGACY_BUCKET_ID',
  ];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) fail(500, `Missing Function configuration: ${missing.join(', ')}.`);
  return {
    databaseId: process.env.APPWRITE_DATABASE_ID,
    cases: process.env.APPWRITE_CASES_TABLE_ID,
    legacy: process.env.APPWRITE_LEGACY_TABLE_ID,
    inspectionDocs: process.env.APPWRITE_INSPECTION_DOCUMENTS_TABLE_ID,
    noticeDocs: process.env.APPWRITE_NOTICE_DOCUMENTS_TABLE_ID,
    pushTokens: process.env.APPWRITE_PUSH_TOKENS_TABLE_ID,
    alertDeliveries: process.env.APPWRITE_ALERT_DELIVERIES_TABLE_ID,
    inspectionBucket: process.env.APPWRITE_INSPECTION_BUCKET_ID,
    legacyBucket: process.env.APPWRITE_LEGACY_BUCKET_ID,
  };
}

async function listRows(tables, cfg, tableId, queries = []) {
  const rows = [];
  let cursor;
  do {
    const pageQueries = [...queries, Query.limit(PAGE_SIZE)];
    if (cursor) pageQueries.push(Query.cursorAfter(cursor));
    const page = await tables.listRows({
      databaseId: cfg.databaseId,
      tableId,
      queries: pageQueries,
      total: false,
    });
    rows.push(...page.rows);
    cursor = page.rows.length === PAGE_SIZE ? page.rows[page.rows.length - 1].$id : undefined;
  } while (cursor);
  return rows;
}

async function getRow(tables, cfg, tableId, rowId) {
  try {
    return await tables.getRow({ databaseId: cfg.databaseId, tableId, rowId });
  } catch (error) {
    if (error.code === 404) fail(404, 'Requested record was not found.');
    throw error;
  }
}

async function createRow(tables, cfg, tableId, data, rowId = ID.unique()) {
  return tables.createRow({
    databaseId: cfg.databaseId,
    tableId,
    rowId,
    data,
  });
}

async function updateRow(tables, cfg, tableId, rowId, data) {
  return tables.updateRow({ databaseId: cfg.databaseId, tableId, rowId, data });
}

async function currentUser(users, req) {
  const userId = req.headers['x-appwrite-user-id'];
  if (!userId) fail(401, 'Sign in is required.');
  return users.get({ userId });
}

async function currentRole(users, req) {
  const user = await currentUser(users, req);
  const roles = (user.labels || []).filter((label) => ROLES.has(label));
  if (roles.length !== 1) fail(403, 'Account must have exactly one valid staff role.');
  return { user, role: roles[0] };
}

async function requireRole(users, req, allowed) {
  const identity = await currentRole(users, req);
  if (!allowed.includes(identity.role)) fail(403, 'Your staff role cannot perform this action.');
  return identity;
}

function rowToLegacy(row) {
  return parseColumn(row.payload, null);
}

function rowToCase(row) {
  const payload = parseColumn(row.payload, null);
  if (!payload || typeof payload !== 'object') fail(500, `Stored case ${row.$id} has invalid data.`);
  return { ...payload, id: row.$id, origin: payload.origin || 'department_inspection' };
}

export function validateCasePayload(payload, caseId) {
  const normalizedName = (value) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  const villageInput = text(payload.village, 'village', 180);
  const village = VILLAGES.find((item) =>
    normalizedName(item.nameEn) === normalizedName(villageInput) ||
    normalizedName(item.nameMr) === normalizedName(villageInput),
  );
  if (!village) fail(400, `Village "${villageInput}" is not in the approved 299-village list.`);
  if (payload.taluka && ![village.talukaEn, village.talukaMr].some((item) => normalizedName(item) === normalizedName(payload.taluka))) {
    fail(400, `Taluka does not match the approved taluka for ${village.nameEn}.`);
  }
  text(payload.ownerName, 'ownerName', 180);
  const mobile = optionalText(payload.mobile, 'mobile', 40);
  const maujeNumber = optionalText(payload.maujeNumber, 'maujeNumber', 30);
  text(payload.gatNo, 'gatNo', 80);
  const address = optionalText(payload.address, 'address', 1000);
  text(payload.uniqueId, 'uniqueId', 80);
  if (payload.latitude !== undefined && (!Number.isFinite(payload.latitude) || payload.latitude < -90 || payload.latitude > 90)) {
    fail(400, 'latitude must be between -90 and 90.');
  }
  if (payload.longitude !== undefined && (!Number.isFinite(payload.longitude) || payload.longitude < -180 || payload.longitude > 180)) {
    fail(400, 'longitude must be between -180 and 180.');
  }
  if ((payload.latitude === undefined) !== (payload.longitude === undefined)) {
    fail(400, 'latitude and longitude must be provided together.');
  }
  if (payload.pendingFirstNotice !== undefined && typeof payload.pendingFirstNotice !== 'boolean') {
    fail(400, 'pendingFirstNotice must be a boolean.');
  }
  const origin = payload.origin ?? 'department_inspection';
  if (!['department_inspection', 'complaint'].includes(origin)) fail(400, 'Case origin is invalid.');
  if (payload.complaintReference !== undefined && payload.complaintReference !== null &&
    typeof payload.complaintReference !== 'string') {
    fail(400, 'Complaint reference must be text.');
  }
  const complaintReference = typeof payload.complaintReference === 'string'
    ? payload.complaintReference.trim()
    : '';
  if (complaintReference.length > 100) fail(400, 'Complaint reference must be no more than 100 characters.');
  const complaintReceivedAt = payload.complaintReceivedAt;
  if (origin === 'complaint' && complaintReceivedAt !== undefined && complaintReceivedAt !== '') {
    if (typeof complaintReceivedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(complaintReceivedAt)) {
      fail(400, 'Complaint received date must use YYYY-MM-DD format.');
    }
    const date = new Date(`${complaintReceivedAt}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== complaintReceivedAt) {
      fail(400, 'Complaint received date is invalid.');
    }
  }
  if (!Number.isFinite(payload.createdAt)) fail(400, 'createdAt must be a timestamp.');
  if (!['open', 'panchnama', 'closed', 'no_notice'].includes(payload.status)) fail(400, 'Case status is invalid.');
  if (!Array.isArray(payload.notices) || payload.notices.length > 3) fail(400, 'Case must have no more than three notices.');
  for (let index = 0; index < payload.notices.length; index += 1) {
    const notice = payload.notices[index];
    if (!notice || notice.no !== index + 1 || !Number.isFinite(notice.issuedAt) ||
      !Number.isFinite(notice.dueAt) || notice.dueAt <= notice.issuedAt) {
      fail(400, 'Notice numbers and issue/due timestamps are invalid.');
    }
    if (notice.noticeId !== undefined) text(notice.noticeId, 'noticeId', 100);
    if (notice.storagePath !== undefined) text(notice.storagePath, 'notice storage path', 200);
  }
  if (payload.noticeReviews !== undefined) {
    if (!payload.noticeReviews || typeof payload.noticeReviews !== 'object' || Array.isArray(payload.noticeReviews)) {
      fail(400, 'noticeReviews must be an object.');
    }
    for (const [noticeNo, review] of Object.entries(payload.noticeReviews)) {
      const notice = payload.notices[Number(noticeNo) - 1];
      if (!['1', '2', '3'].includes(noticeNo) || !notice || !review ||
        !Number.isFinite(review.checkedAt) || review.checkedAt < notice.dueAt ||
        typeof review.complied !== 'boolean') {
        fail(400, `Notice ${noticeNo} review is invalid or predates the notice deadline.`);
      }
      optionalText(review.tippani, 'notice review note', 2000);
    }
  }
  if (JSON.stringify(payload).length > 500_000) fail(413, 'Case data exceeds the allowed size.');
  return {
    ...payload,
    id: caseId,
    village: village.nameEn,
    maujeNumber,
    taluka: village.talukaEn,
    mobile,
    address,
    origin,
    ...(origin === 'complaint' ? {
      ...(complaintReference ? { complaintReference } : { complaintReference: undefined }),
      ...(complaintReceivedAt ? { complaintReceivedAt } : { complaintReceivedAt: undefined }),
    } : {
      complaintReference: undefined,
      complaintReceivedAt: undefined,
    }),
  };
}

export function validateCaseTransition(existing, next, now = Date.now()) {
  const previousNotices = Array.isArray(existing.notices) ? existing.notices : [];
  const nextNotices = Array.isArray(next.notices) ? next.notices : [];
  if (nextNotices.length < previousNotices.length || nextNotices.length > previousNotices.length + 1) {
    fail(409, 'Notices must be advanced one at a time.');
  }

  if (nextNotices.length > previousNotices.length && previousNotices.length > 0) {
    const currentNotice = previousNotices[previousNotices.length - 1];
    if (existing.status !== 'open' || now < currentNotice.dueAt) {
      fail(409, 'The current notice must expire before another notice can be issued.');
    }
    const review = existing.noticeReviews?.[currentNotice.no];
    if (!review || review.complied !== false || review.checkedAt < currentNotice.dueAt) {
      fail(409, 'A saved post-expiry non-compliance review is required before issuing another notice.');
    }
  }

  if (next.status === 'panchnama' && existing.status !== 'panchnama') {
    const currentNotice = previousNotices[previousNotices.length - 1];
    const review = existing.noticeReviews?.[3];
    if (existing.status !== 'open' || currentNotice?.no !== 3 ||
      now < currentNotice.dueAt || !review || review.complied !== false ||
      review.checkedAt < currentNotice.dueAt) {
      fail(409, 'A saved post-expiry non-compliance review for Notice 3 is required before panchnama.');
    }
  }
}

async function caseById(tables, cfg, caseId) {
  return getRow(tables, cfg, cfg.cases, text(caseId, 'caseId', 100));
}

async function ensureInspectionCase(tables, cfg, caseId, checklistIndex) {
  const row = await caseById(tables, cfg, caseId);
  const record = rowToCase(row);
  if (!record.inspection || record.inspection.documents?.[checklistIndex] !== 'presented') {
    fail(400, 'The selected inspection checklist item is not marked as presented.');
  }
  if (!DOCUMENT_TYPES[checklistIndex]) fail(400, 'Inspection checklist index is invalid.');
  return record;
}

function storageFileName(baseName, version) {
  const clean = text(baseName, 'fileName', 1024).replace(/[\\/:*?"<>|]/g, '_');
  if (!/\.pdf$/i.test(clean)) fail(400, 'Only PDF documents can be uploaded.');
  const fileName = version <= 1 ? clean : `${clean.slice(0, -4)}_${version}.pdf`;
  return fileName.length <= 255 ? fileName : `${fileName.slice(0, 251)}.pdf`;
}

async function reserveInspectionDocument(services, cfg, req, body) {
  const { user } = await requireRole(services.users, req, ['officer']);
  const caseId = text(body.caseId, 'caseId', 100);
  const checklistIndex = body.checklistIndex;
  if (!Number.isInteger(checklistIndex) || checklistIndex < 0 || checklistIndex >= DOCUMENT_TYPES.length) {
    fail(400, 'checklistIndex is invalid.');
  }
  const originalFileName = text(body.originalFileName, 'originalFileName', 255);
  const fileSize = positiveInt(body.fileSize, 'fileSize', MAX_FILE_BYTES);
  const fileId = text(body.fileId, 'fileId', 100);
  const record = await ensureInspectionCase(services.tables, cfg, caseId, checklistIndex);
  const existing = await listRows(services.tables, cfg, cfg.inspectionDocs, [
    Query.equal('case_id', caseId),
    Query.equal('checklist_index', checklistIndex),
    Query.equal('status', 'ready'),
  ]);
  const fileName = storageFileName(body.fileName, existing.length + 1);
  const row = await createRow(services.tables, cfg, cfg.inspectionDocs, {
    case_id: caseId,
    checklist_index: checklistIndex,
    document_type: DOCUMENT_TYPES[checklistIndex],
    file_id: fileId,
    file_name: fileName,
    original_file_name: originalFileName,
    mime_type: 'application/pdf',
    size_bytes: fileSize,
    uploaded_by: user.$id,
    uploaded_at: '',
    status: 'uploading',
  });
  return { id: row.$id, fileId, fileName, documentType: DOCUMENT_TYPES[checklistIndex], uniqueId: record.uniqueId };
}

async function completeDocument(services, cfg, req, tableId, bucketId, body) {
  const { user, role } = await requireRole(services.users, req, tableId === cfg.inspectionDocs ? ['officer'] : ['admin']);
  const row = await getRow(services.tables, cfg, tableId, text(body.documentId, 'documentId', 100));
  if (row.uploaded_by !== user.$id && role !== 'admin') {
    fail(403, 'Only the uploading staff member or an administrator can complete this upload.');
  }
  if (row.status !== 'uploading') fail(409, 'This upload is no longer pending.');
  const file = await services.storage.getFile({ bucketId, fileId: row.file_id });
  if (file.mimeType !== 'application/pdf' || file.sizeOriginal < 5 || file.sizeOriginal > MAX_FILE_BYTES) {
    fail(400, 'Uploaded file must be a PDF between 5 bytes and 10 MB.');
  }
  return updateRow(services.tables, cfg, tableId, row.$id, {
    status: 'ready',
    uploaded_at: new Date().toISOString(),
  });
}

async function failDocument(services, cfg, req, tableId, body) {
  const { user, role } = await requireRole(services.users, req, tableId === cfg.inspectionDocs ? ['officer'] : ['admin']);
  const row = await getRow(services.tables, cfg, tableId, text(body.documentId, 'documentId', 100));
  if (row.uploaded_by !== user.$id && role !== 'admin') fail(403, 'Only the uploader or an administrator can cancel this upload.');
  if (row.status === 'ready') fail(409, 'A completed document cannot be cancelled.');
  return updateRow(services.tables, cfg, tableId, row.$id, { status: 'failed' });
}

async function listInspectionDocuments(services, cfg, req, body) {
  await requireRole(services.users, req, ['admin', 'supervisor', 'officer', 'viewer']);
  const caseId = text(body.caseId, 'caseId', 100);
  await caseById(services.tables, cfg, caseId);
  const rows = await listRows(services.tables, cfg, cfg.inspectionDocs, [
    Query.equal('case_id', caseId),
    Query.equal('status', 'ready'),
  ]);
  return rows.map((row) => ({
    id: row.$id,
    checklistIndex: row.checklist_index,
    documentType: row.document_type,
    fileName: row.file_name,
    originalFileName: row.original_file_name,
    mimeType: 'application/pdf',
    sizeBytes: row.size_bytes,
    uploadedAt: Date.parse(row.uploaded_at) || 0,
    storagePath: row.file_id,
  }));
}

export function legacyRecord(input, sourceFileName) {
  const villageInput = text(input.village ?? input.village_name ?? input.mauje_name ?? input.mauje, 'village', 180);
  const approvedVillage = VILLAGES.find((item) => {
    const normalize = (value) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
    return normalize(item.nameEn) === normalize(villageInput) || normalize(item.nameMr) === normalize(villageInput);
  });
  if (!approvedVillage) fail(400, `Village "${villageInput}" is not in the approved 299-village list.`);
  const village = approvedVillage.nameEn;
  const talukaInput = typeof input.taluka === 'string' ? input.taluka : input.taluka_name;
  if (talukaInput) {
    const normalize = (value) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
    if (![approvedVillage.talukaEn, approvedVillage.talukaMr].some((name) => normalize(name) === normalize(talukaInput))) {
      fail(400, `Taluka "${talukaInput}" does not match the approved taluka for ${approvedVillage.nameEn}.`);
    }
  }
  const gatNumber = text(input.gat_number ?? input.gut_number ?? input.gat_no, 'gat_number', 80);
  const noticesIssued = Number(input.notices_issued ?? input.notice_count ?? 0);
  if (!Number.isInteger(noticesIssued) || noticesIssued < 0 || noticesIssued > 3) {
    fail(400, `Legacy record ${village} / ${gatNumber} has an invalid notices_issued value.`);
  }
  if (input.notice_stage && !['none', 'notice1', 'notice2', 'notice3', 'unknown'].includes(input.notice_stage)) {
    fail(400, `Legacy record ${village} / ${gatNumber} has an invalid notice_stage value.`);
  }
  const issueStage = ['none', 'notice1', 'notice2', 'notice3', 'unknown'].includes(input.notice_stage)
    ? input.notice_stage
    : noticesIssued ? `notice${noticesIssued}` : 'none';
  const stageCount = issueStage === 'none' ? 0
    : issueStage === 'notice1' ? 1
      : issueStage === 'notice2' ? 2
        : issueStage === 'notice3' ? 3
          : null;
  if (stageCount !== null && stageCount !== noticesIssued) {
    fail(400, `Legacy record ${village} / ${gatNumber} has conflicting notice count and stage.`);
  }
  const nonCompliant = Array.isArray(input.non_compliant_elements)
    ? input.non_compliant_elements.filter((value) => typeof value === 'string').map((value) => value.slice(0, 500))
    : [];
  return {
    village_name: village,
    mauje_name: village,
    taluka_name: approvedVillage.talukaEn,
    gat_number: gatNumber,
    gut_number: gatNumber,
    owner_name: text(input.owner_name, 'owner_name', 180),
    non_compliant_elements: nonCompliant,
    notices_issued: noticesIssued,
    notice_stage: issueStage,
    existing_case_status: typeof input.existing_case_status === 'string' ? input.existing_case_status.slice(0, 100) : null,
    source_file_name: sourceFileName,
    imported_at: new Date().toISOString(),
  };
}

async function importLegacy(services, cfg, req, body) {
  await requireRole(services.users, req, ['admin']);
  if (!Array.isArray(body.rows) || body.rows.length < 1 || body.rows.length > 5000) {
    fail(400, 'Import must contain between 1 and 5,000 legacy records.');
  }
  const sourceFileName = text(body.sourceFileName, 'sourceFileName', 255);
  const records = body.rows.map((row) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) fail(400, 'Every imported row must be an object.');
    return legacyRecord(row, sourceFileName);
  });
  let imported = 0;
  for (let offset = 0; offset < records.length; offset += 20) {
    const batch = records.slice(offset, offset + 20);
    try {
      await Promise.all(batch.map((record) =>
        createRow(services.tables, cfg, cfg.legacy, { payload: jsonColumn(record) }),
      ));
      imported += batch.length;
    } catch (error) {
      fail(500, `Legacy import stopped after ${imported} records; some rows in the next batch may have been saved. ${error.message || String(error)}`);
    }
  }
  return imported;
}

async function listStaff(services, cfg, req) {
  await requireRole(services.users, req, ['admin']);
  const result = [];
  let cursor;
  do {
    const queries = [Query.limit(PAGE_SIZE)];
    if (cursor) queries.push(Query.cursorAfter(cursor));
    const page = await services.users.list({ queries });
    result.push(...page.users.map((user) => {
      const roles = (user.labels || []).filter((label) => ROLES.has(label));
      return { id: user.$id, email: user.email, name: user.name, role: roles.length === 1 ? roles[0] : 'unassigned' };
    }));
    cursor = page.users.length === PAGE_SIZE ? page.users[page.users.length - 1].$id : undefined;
  } while (cursor);
  return result;
}

async function changeStaffRole(services, req, body) {
  const { user: actor } = await requireRole(services.users, req, ['admin']);
  const userId = text(body.userId, 'userId', 100);
  const role = text(body.role, 'role', 32);
  if (!ROLES.has(role)) fail(400, 'Role must be admin, supervisor, officer, or viewer.');
  if (actor.$id === userId && role !== 'admin') fail(400, 'Administrators cannot remove their own administrator role.');
  const target = await services.users.get({ userId });
  const targetRoles = (target.labels || []).filter((label) => ROLES.has(label));
  if (targetRoles.includes('admin') && role !== 'admin') {
    const allUsers = await services.users.list({ queries: [Query.limit(PAGE_SIZE)] });
    let remainingAdmins = allUsers.users.filter((user) => user.labels?.includes('admin')).length;
    let cursor = allUsers.users.length === PAGE_SIZE ? allUsers.users[allUsers.users.length - 1].$id : undefined;
    while (cursor && remainingAdmins > 1) {
      const page = await services.users.list({ queries: [Query.limit(PAGE_SIZE), Query.cursorAfter(cursor)] });
      remainingAdmins += page.users.filter((user) => user.labels?.includes('admin')).length;
      cursor = page.users.length === PAGE_SIZE ? page.users[page.users.length - 1].$id : undefined;
    }
    if (remainingAdmins <= 1) fail(409, 'The last administrator cannot be demoted.');
  }
  const labels = (target.labels || []).filter((label) => !ROLES.has(label));
  labels.push(role);
  const updated = await services.users.updateLabels({ userId, labels });
  return { id: updated.$id, email: updated.email, name: updated.name, role };
}

async function registerPushToken(services, cfg, req, body) {
  const { user } = await requireRole(services.users, req, ['admin', 'supervisor', 'officer', 'viewer']);
  const token = text(body.token, 'token', 512);
  const platform = text(body.platform, 'platform', 20);
  const existing = await listRows(services.tables, cfg, cfg.pushTokens, [
    Query.equal('token', token),
  ]);
  if (existing.length) {
    const row = existing[0];
    return updateRow(services.tables, cfg, cfg.pushTokens, row.$id, {
      user_id: user.$id,
      platform,
      updated_at: new Date().toISOString(),
    });
  }
  return createRow(services.tables, cfg, cfg.pushTokens, {
    user_id: user.$id,
    token,
    platform,
    updated_at: new Date().toISOString(),
  });
}

async function unregisterPushToken(services, cfg, req, body) {
  const { user } = await requireRole(services.users, req, ['admin', 'supervisor', 'officer', 'viewer']);
  const token = text(body.token, 'token', 512);
  const rows = await listRows(services.tables, cfg, cfg.pushTokens, [
    Query.equal('token', token),
    Query.equal('user_id', user.$id),
  ]);
  for (const row of rows) {
    await services.tables.deleteRow({ databaseId: cfg.databaseId, tableId: cfg.pushTokens, rowId: row.$id });
  }
  return { removed: rows.length };
}

async function reserveNoticeDocument(services, cfg, req, body) {
  const { user } = await requireRole(services.users, req, ['admin']);
  const recordId = text(body.recordId, 'recordId', 100);
  const noticeNo = positiveInt(body.noticeNo, 'noticeNo', 3);
  const recordRow = await getRow(services.tables, cfg, cfg.legacy, recordId);
  const record = rowToLegacy(recordRow);
  if (!record || Number(record.notices_issued) < noticeNo) fail(400, 'The notice number is beyond the recorded notice stage.');
  const originalFileName = text(body.originalFileName, 'originalFileName', 255);
  const fileSize = positiveInt(body.fileSize, 'fileSize', MAX_FILE_BYTES);
  const fileId = text(body.fileId, 'fileId', 100);
  const existing = await listRows(services.tables, cfg, cfg.noticeDocs, [
    Query.equal('record_id', recordId),
    Query.equal('notice_no', noticeNo),
    Query.equal('status', 'ready'),
  ]);
  const fileName = storageFileName(`Notice_${noticeNo}_${record.mauje_name || record.village_name}_${record.gat_number}_${originalFileName}`, existing.length + 1);
  const row = await createRow(services.tables, cfg, cfg.noticeDocs, {
    record_id: recordId,
    notice_no: noticeNo,
    file_id: fileId,
    file_name: fileName.slice(0, 255),
    original_file_name: originalFileName,
    size_bytes: fileSize,
    uploaded_by: user.$id,
    uploaded_at: '',
    status: 'uploading',
  });
  return { id: row.$id, fileId, fileName };
}

async function listNoticeRecords(services, cfg, req) {
  await requireRole(services.users, req, ['admin', 'supervisor', 'officer', 'viewer']);
  const rows = await listRows(services.tables, cfg, cfg.legacy);
  const documents = await listRows(services.tables, cfg, cfg.noticeDocs, [Query.equal('status', 'ready')]);
  const docsByRecord = new Map();
  for (const doc of documents) {
    const list = docsByRecord.get(doc.record_id) || [];
    list.push({
      id: doc.$id,
      notice_no: doc.notice_no,
      original_file_name: doc.original_file_name,
      file_name: doc.file_name,
      storage_path: doc.file_id,
      size_bytes: doc.size_bytes,
      uploaded_at: doc.uploaded_at,
    });
    docsByRecord.set(doc.record_id, list);
  }
  return rows.map((row) => {
    const record = rowToLegacy(row);
    if (!record) fail(500, `Stored legacy record ${row.$id} has invalid data.`);
    return { ...record, id: row.$id, legacy_notice_documents: docsByRecord.get(row.$id) || [] };
  });
}

export function noticeCounts(cases, legacy) {
  const byNoticeNumber = { '1': 0, '2': 0, '3': 0 };
  const byStage = { none: 0, notice1: 0, notice2: 0, notice3: 0, unknown: 0 };
  const allNotices = [...cases.flatMap((item) => item.notices || []), ...legacy.flatMap((row) => {
    const record = rowToLegacy(row);
    return Array.from({ length: Math.max(0, Math.min(3, Number(record?.notices_issued) || 0)) }, (_, index) => ({ no: index + 1 }));
  })];
  for (const notice of allNotices) {
    if (byNoticeNumber[String(notice.no)] !== undefined) byNoticeNumber[String(notice.no)] += 1;
  }
  for (const row of legacy) {
    const record = rowToLegacy(row);
    if (record && Object.prototype.hasOwnProperty.call(byStage, record.notice_stage)) byStage[record.notice_stage] += 1;
  }
  return { byNoticeNumber, legacyByStage: byStage, totalIssuedNotices: allNotices.length };
}

export function villageStatistics(cases, legacy) {
  const byVillage = new Map();
  const add = (village, taluka, notices) => {
    const key = `${village.trim().toLocaleLowerCase()}|${taluka.trim().toLocaleLowerCase()}`;
    const row = byVillage.get(key) || {
      village,
      taluka,
      cases: 0,
      legacyRecords: 0,
      notices: { '1': 0, '2': 0, '3': 0 },
      totalIssuedNotices: 0,
    };
    for (const notice of notices) {
      if (row.notices[String(notice.no)] !== undefined) {
        row.notices[String(notice.no)] += 1;
        row.totalIssuedNotices += 1;
      }
    }
    byVillage.set(key, row);
    return row;
  };
  for (const item of cases) add(item.village, item.taluka || '', item.notices || []).cases += 1;
  for (const item of legacy) {
    const notices = Array.from({ length: Math.max(0, Math.min(3, Number(item.notices_issued) || 0)) }, (_, index) => ({ no: index + 1 }));
    add(item.village_name, item.taluka_name || '', notices).legacyRecords += 1;
  }
  return [...byVillage.values()].sort((a, b) => a.village.localeCompare(b.village));
}

export function caseNoticeStatusCounts(cases, now) {
  const result = {
    '1': { issued: 0, active: 0, expired: 0, resolved: 0 },
    '2': { issued: 0, active: 0, expired: 0, resolved: 0 },
    '3': { issued: 0, active: 0, expired: 0, resolved: 0 },
  };
  for (const item of cases) {
    for (const notice of item.notices || []) {
      const counts = result[String(notice.no)];
      if (!counts) continue;
      counts.issued += 1;
      if (item.status === 'closed') counts.resolved += 1;
      else if (Number.isFinite(notice.dueAt) && notice.dueAt <= now) counts.expired += 1;
      else counts.active += 1;
    }
  }
  return result;
}

export function caseOriginCounts(cases) {
  const counts = { departmentInspection: 0, complaint: 0 };
  for (const item of cases) {
    if (item.origin === 'complaint') counts.complaint += 1;
    else counts.departmentInspection += 1;
  }
  return counts;
}

async function dashboardSummary(services, cfg, req) {
  await requireRole(services.users, req, ['admin', 'supervisor', 'officer', 'viewer']);
  const [caseRows, legacyRows] = await Promise.all([
    listRows(services.tables, cfg, cfg.cases),
    listRows(services.tables, cfg, cfg.legacy),
  ]);
  const cases = caseRows.map(rowToCase).filter((item) => !item.isDemo);
  const legacy = legacyRows.map((row) => rowToLegacy(row)).filter(Boolean);
  const byStatus = { open: 0, panchnama: 0, closed: 0, no_notice: 0 };
  for (const item of cases) if (Object.prototype.hasOwnProperty.call(byStatus, item.status)) byStatus[item.status] += 1;
  const counts = noticeCounts(cases, legacyRows);
  counts.caseNoticeStatus = caseNoticeStatusCounts(cases, Date.now());
  counts.byVillage = villageStatistics(cases, legacy);
  return {
    generatedAt: new Date().toISOString(),
    first_notice_count: counts.byNoticeNumber['1'],
    cases: { total: cases.length, byStatus, byOrigin: caseOriginCounts(cases) },
    legacyRecords: { total: legacy.length },
    notices: counts,
  };
}

async function processAlerts(services, cfg) {
  const caseRows = await listRows(services.tables, cfg, cfg.cases);
  const cases = caseRows.map(rowToCase);
  const tokens = await listRows(services.tables, cfg, cfg.pushTokens);
  const now = Date.now();
  const alerts = [];
  for (const item of cases) {
    if (item.status === 'closed' || item.status === 'no_notice') continue;
    const lastNotice = item.notices?.[item.notices.length - 1];
    if (!lastNotice || !Number.isFinite(lastNotice.dueAt)) continue;
    const hoursRemaining = (lastNotice.dueAt - now) / 3_600_000;
    if (hoursRemaining > 0 && hoursRemaining <= 24) {
      alerts.push({ kind: 'DUE_SOON', caseRecord: item, notice: lastNotice });
    } else if (hoursRemaining <= 0 && lastNotice.no < 3) {
      alerts.push({ kind: `ISSUE_${lastNotice.no + 1}`, caseRecord: item, notice: lastNotice });
    } else if (hoursRemaining <= 0 && lastNotice.no === 3 && item.status !== 'panchnama') {
      alerts.push({ kind: 'PANCHNAMA', caseRecord: item, notice: lastNotice });
    }
  }
  const deliveryTokens = tokens.map((row) => row.token).filter((token) => typeof token === 'string');
  if (!deliveryTokens.length || !alerts.length) return { processed: alerts.length, sent: 0 };
  let sent = 0;
  for (const alert of alerts) {
    const key = createHash('sha256')
      .update(`${alert.caseRecord.id}:${alert.kind}:${alert.notice.no}:${alert.notice.dueAt}`)
      .digest('hex');
    const deliveryId = key.slice(0, 32);
    let existing;
    try {
      existing = await services.tables.getRow({ databaseId: cfg.databaseId, tableId: cfg.alertDeliveries, rowId: deliveryId });
      if (existing.status === 'sent') continue;
    } catch (error) {
      if (error.code !== 404) throw error;
      existing = null;
    }
    const data = {
      key,
      case_id: alert.caseRecord.id,
      kind: alert.kind,
      notice_no: alert.notice.no,
      due_at: String(alert.notice.dueAt),
      status: 'sending',
      updated_at: new Date().toISOString(),
    };
    if (existing) {
      await updateRow(services.tables, cfg, cfg.alertDeliveries, deliveryId, data);
    } else {
      await createRow(services.tables, cfg, cfg.alertDeliveries, data, deliveryId);
    }
    const alertText = {
      DUE_SOON: 'Notice deadline is approaching; verify the response and inspect the site.',
      ISSUE_2: 'Notice 1 expired; inspect the site and record compliance before considering Notice 2.',
      ISSUE_3: 'Notice 2 expired; inspect the site and record compliance before considering Notice 3. A pending Town Planning decision does not pause the deadline.',
      PANCHNAMA: 'Notice 3 expired; inspect the site and record compliance before proceeding to panchnama.',
    }[alert.kind];
    const messages = deliveryTokens.map((to) => ({
      to,
      sound: 'default',
      title: alert.kind === 'DUE_SOON' ? 'Notice response due soon' : 'Encroachment case action due',
      body: `${alert.caseRecord.uniqueId}: ${alertText} (${alert.caseRecord.ownerName})`,
      data: { caseId: alert.caseRecord.id, kind: alert.kind },
    }));
    const result = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
    });
    if (!result.ok) {
      await updateRow(services.tables, cfg, cfg.alertDeliveries, deliveryId, { status: 'failed', updated_at: new Date().toISOString() });
      fail(502, `Expo push service returned HTTP ${result.status}.`);
    }
    const receipt = await result.json();
    const failed = receipt.data?.some((item) => item.status === 'error');
    await updateRow(services.tables, cfg, cfg.alertDeliveries, deliveryId, {
      status: failed ? 'failed' : 'sent',
      updated_at: new Date().toISOString(),
    });
    if (failed) fail(502, 'Expo rejected one or more push notifications.');
    sent += 1;
  }
  return { processed: alerts.length, sent };
}

export async function execute(req, res) {
  try {
    const cfg = config();
    const services = appwrite(req);
    const scheduled = req.headers['x-appwrite-trigger'] === 'schedule';
    const body = parseBody(req);
    const action = scheduled && !body.action ? 'alerts.process' : text(body.action, 'action', 100);
    if (scheduled && action === 'alerts.process') return response(res, 200, await processAlerts(services, cfg));
    if (!scheduled && action === 'alerts.process') await requireRole(services.users, req, ['admin']);

    switch (action) {
      case 'cases.list': {
        await requireRole(services.users, req, ['admin', 'supervisor', 'officer', 'viewer']);
        return response(res, 200, (await listRows(services.tables, cfg, cfg.cases)).map(rowToCase));
      }
      case 'cases.create': {
        const { user } = await requireRole(services.users, req, ['officer']);
        const payload = body.payload;
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) fail(400, 'Case payload is required.');
        const uniqueId = text(payload.uniqueId, 'uniqueId', 80);
        const duplicate = await listRows(services.tables, cfg, cfg.cases, [Query.equal('unique_id', uniqueId)]);
        if (duplicate.length) fail(409, 'A case with this unique ID already exists.');
        const caseId = ID.unique();
        const validated = validateCasePayload(payload, caseId);
        const row = await createRow(services.tables, cfg, cfg.cases, {
          unique_id: uniqueId,
          status: validated.status,
          created_by: user.$id,
          payload: jsonColumn({ ...validated, revision: 1 }),
        }, caseId);
        return response(res, 201, rowToCase(row));
      }
      case 'cases.save': {
        await requireRole(services.users, req, ['officer']);
        const caseId = text(body.caseId, 'caseId', 100);
        const current = await caseById(services.tables, cfg, caseId);
        const payload = body.payload;
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) fail(400, 'Case payload is required.');
        const existing = rowToCase(current);
        if (payload.id && payload.id !== caseId) fail(400, 'Case payload ID does not match the requested case.');
        const validated = validateCasePayload(payload, caseId);
        validateCaseTransition(existing, validated);
        const saved = await updateRow(services.tables, cfg, cfg.cases, caseId, {
          unique_id: text(validated.uniqueId || existing.uniqueId, 'uniqueId', 80),
          status: text(validated.status || existing.status, 'status', 30),
          payload: jsonColumn({ ...validated, revision: (existing.revision || 0) + 1 }),
        });
        return response(res, 200, rowToCase(saved));
      }
      case 'legacy.list': {
        await requireRole(services.users, req, ['admin', 'supervisor', 'officer', 'viewer']);
        return response(res, 200, (await listRows(services.tables, cfg, cfg.legacy)).map((row) => ({
          ...rowToLegacy(row),
          id: row.$id,
        })));
      }
      case 'legacy.import':
        return response(res, 200, await importLegacy(services, cfg, req, body));
      case 'inspection.reserve':
        return response(res, 201, await reserveInspectionDocument(services, cfg, req, body));
      case 'inspection.complete':
        return response(res, 200, await completeDocument(services, cfg, req, cfg.inspectionDocs, cfg.inspectionBucket, body));
      case 'inspection.fail':
        return response(res, 200, await failDocument(services, cfg, req, cfg.inspectionDocs, body));
      case 'inspection.list':
        return response(res, 200, await listInspectionDocuments(services, cfg, req, body));
      case 'staff.list':
        return response(res, 200, await listStaff(services, cfg, req));
      case 'staff.setRole':
        return response(res, 200, await changeStaffRole(services, req, body));
      case 'push.register':
        return response(res, 200, await registerPushToken(services, cfg, req, body));
      case 'push.unregister':
        return response(res, 200, await unregisterPushToken(services, cfg, req, body));
      case 'gis.notices.list':
        return response(res, 200, await listNoticeRecords(services, cfg, req));
      case 'gis.notice-document.reserve':
        return response(res, 201, await reserveNoticeDocument(services, cfg, req, body));
      case 'gis.notice-document.complete':
        return response(res, 200, await completeDocument(services, cfg, req, cfg.noticeDocs, cfg.legacyBucket, body));
      case 'gis.notice-document.fail':
        return response(res, 200, await failDocument(services, cfg, req, cfg.noticeDocs, body));
      case 'dashboard.summary':
        return response(res, 200, await dashboardSummary(services, cfg, req));
      case 'alerts.process':
        return response(res, 200, await processAlerts(services, cfg));
      default:
        fail(404, 'Unknown API action.');
    }
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : error.code === 401 ? 401 : 500;
    console.error(`[csmrda-api] ${error.message || String(error)}`);
    return response(res, status, { error: error.message || 'Internal server error.' });
  }
}

export default execute;
