const GAT_FIELDS = new Set([
  'gat', 'gatno', 'gatnumber', 'gut', 'gutno', 'gutnumber', 'propertygat',
]);
const VILLAGE_FIELDS = new Set([
  'gaon', 'mauje', 'revenuevillage', 'village', 'villagename',
]);
const TALUKA_FIELDS = new Set([
  'taluka', 'talukaname', 'tehsil',
]);
const NOTICE_STAGE_RANKS = { notice1: 1, notice2: 2, notice3: 3 };
const NOTICE_STAGE_LABELS = {
  0: 'Notice stage not recorded',
  1: 'First notice issued',
  2: 'Second notice issued',
  3: 'Third notice issued',
};

export function normalizeGat(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/^(?:(?:search\s+)?(?:gut|gat)\s*(?:no\.?|number)?\s*[:#-]?\s*)/i, '')
    .replace(/\s+/g, '')
    .toLocaleLowerCase('en');
}

export function normalizeLocation(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('en')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function noticeStageRank(record) {
  const stage = String(record?.notice_stage || '').trim().toLocaleLowerCase('en');
  if (Object.prototype.hasOwnProperty.call(NOTICE_STAGE_RANKS, stage)) {
    return NOTICE_STAGE_RANKS[stage];
  }
  if (stage && stage !== 'unknown') return 0;
  const importedStage = Number(record?.notices_issued) || 0;
  return Number.isInteger(importedStage) && importedStage >= 1 && importedStage <= 3 ? importedStage : 0;
}

export function noticeStageLabel(rank) {
  return NOTICE_STAGE_LABELS[rank] || NOTICE_STAGE_LABELS[0];
}

export function noticeStageSummary(records) {
  const ranks = new Set((records || []).map(noticeStageRank));
  if (ranks.size > 1) return 'Notice stages vary by owner';
  return noticeStageLabel(ranks.size ? [...ranks][0] : 0);
}

export function noticeIssueCounts(records) {
  const counts = { total: 0, notice1: 0, notice2: 0, notice3: 0 };
  (records || []).forEach((record) => {
    const rank = noticeStageRank(record);
    for (let noticeNo = 1; noticeNo <= Math.min(rank, 3); noticeNo += 1) {
      counts[`notice${noticeNo}`] += 1;
      counts.total += 1;
    }
  });
  return counts;
}

function propertyValue(properties, fieldNames) {
  for (const [key, value] of Object.entries(properties || {})) {
    const normalizedKey = key.toLocaleLowerCase('en').replace(/[^a-z0-9]/g, '');
    if (fieldNames.has(normalizedKey) && value !== null && value !== undefined && String(value).trim()) {
      return String(value).trim();
    }
  }
  return '';
}

export function groupLegacyNoticeRecords(records) {
  const groups = new Map();
  (records || []).forEach((record) => {
    const gatNumber = String(record.gat_number || record.gut_number || record.gat_no || '').trim();
    const villageName = String(record.mauje_name || record.mauje || record.village_name || '').trim();
    const talukaName = String(record.taluka_name || '').trim();
    const gatKey = normalizeGat(gatNumber);
    if (!noticeStageRank(record) || !gatKey || !villageName) return;

    const key = [normalizeLocation(villageName), normalizeLocation(talukaName), gatKey].join('|');
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        village_name: villageName,
        taluka_name: talukaName,
        gat_number: gatNumber,
        records: [],
        owners: [],
        documents: [],
      };
      groups.set(key, group);
    }
    group.records.push(record);
    if (record.owner_name && !group.owners.some((owner) =>
      normalizeLocation(owner) === normalizeLocation(record.owner_name))) {
      group.owners.push(String(record.owner_name).trim());
    }
    (record.legacy_notice_documents || []).forEach((document) => {
      group.documents.push({ ...document, owner_name: record.owner_name || '' });
    });
  });
  return [...groups.values()];
}

export function matchNoticeGroupForFeature(feature, groups) {
  const properties = feature?.properties || {};
  const gatNumber = normalizeGat(propertyValue(properties, GAT_FIELDS));
  if (!gatNumber) return null;

  let candidates = (groups || []).filter((group) => normalizeGat(group.gat_number) === gatNumber);
  const villageName = normalizeLocation(propertyValue(properties, VILLAGE_FIELDS));
  const talukaName = normalizeLocation(propertyValue(properties, TALUKA_FIELDS));
  if (villageName) candidates = candidates.filter((group) => normalizeLocation(group.village_name) === villageName);
  if (talukaName) candidates = candidates.filter((group) => normalizeLocation(group.taluka_name) === talukaName);
  return candidates.length === 1 ? candidates[0] : null;
}

function containsGat(query, gatNumber) {
  const identifier = normalizeGat(gatNumber);
  if (!identifier) return false;
  const escaped = identifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, 'iu').test(
    String(query ?? '').normalize('NFKC'),
  );
}

export function findNoticeGroupsForQuery(query, groups) {
  const source = String(query ?? '').trim();
  if (!source) return [];
  const normalizedQuery = normalizeGat(source);
  const candidates = (groups || []).filter((group) =>
    normalizeGat(group.gat_number) === normalizedQuery ||
    containsGat(source, group.gat_number));
  if (candidates.length < 2) return candidates;

  const locationQuery = normalizeLocation(source);
  const locationMatches = candidates.filter((group) => {
    const villageName = normalizeLocation(group.village_name);
    const talukaName = normalizeLocation(group.taluka_name);
    return (villageName && locationQuery.includes(villageName)) ||
      (talukaName && locationQuery.includes(talukaName));
  });
  return locationMatches.length ? locationMatches : candidates;
}
