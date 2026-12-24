import { VILLAGES, VillageEntry } from './villages';

export interface LegacyImportRow {
  village: string;
  taluka: string;
  gat_number: string;
  owner_name: string;
  non_compliant_elements: string[];
  notices_issued: number;
  notice_stage: 'none' | 'notice1' | 'notice2' | 'notice3' | 'unknown';
  existing_case_status: string;
}

export interface LegacyCsvParseResult {
  rows: LegacyImportRow[];
  errors: string[];
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ',') {
      row.push(cell);
      cell = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && source[index + 1] === '\n') index += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.');
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function headerKey(value: string) {
  return value.trim().toLocaleLowerCase().replace(/[^a-z0-9]/g, '');
}

const HEADER_ALIASES: Record<keyof LegacyImportRow, string[]> = {
  village: ['village', 'villagename', 'mauje', 'maujenam'],
  taluka: ['taluka', 'talukaname', 'tehsil'],
  gat_number: ['gatnumber', 'gatno', 'gat', 'surveynumber', 'surveyno', 'ctsnumber', 'ctsno', 'propertyidentification'],
  owner_name: ['ownername', 'owner', 'holdername', 'propertyowner'],
  non_compliant_elements: ['noncompliantelements', 'identifiednoncompliantelements', 'violations', 'encroachmentdetails'],
  notices_issued: ['noticesissued', 'noticecount', 'numberofnotices'],
  notice_stage: ['noticestage', 'currentnoticestage'],
  existing_case_status: ['existingcasestatus', 'casestatus', 'status'],
};

function noticeStage(value: string): LegacyImportRow['notice_stage'] | null {
  const normalized = value.trim().toLocaleLowerCase().replace(/[\s_-]+/g, '');
  if (!normalized || normalized === 'unknown') return 'unknown';
  if (normalized.includes('none') || normalized.includes('nonotice')) return 'none';
  if (normalized.includes('3') || normalized.includes('third')) return 'notice3';
  if (normalized.includes('2') || normalized.includes('second')) return 'notice2';
  if (normalized.includes('1') || normalized.includes('first')) return 'notice1';
  return null;
}

function normalizeLabel(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function parseLegacyCsv(
  text: string,
  approvedVillages: readonly VillageEntry[] = VILLAGES,
): LegacyCsvParseResult {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('CSV must contain a header row and at least one data row.');
  const headers = rows[0].map(headerKey);
  const columnIndex = (key: keyof LegacyImportRow) => headers.findIndex((header) => HEADER_ALIASES[key].includes(header));
  const villageColumn = columnIndex('village');
  const gatColumn = columnIndex('gat_number');
  const ownerColumn = columnIndex('owner_name');
  if (villageColumn < 0 || gatColumn < 0 || ownerColumn < 0) {
    throw new Error('Required CSV headers: Village, Gat Number, Owner Name. Taluka is recommended.');
  }
  const read = (cells: string[], key: keyof LegacyImportRow) => {
    const column = columnIndex(key);
    return column < 0 ? '' : (cells[column] ?? '').trim();
  };
  const parsed: LegacyImportRow[] = [];
  const errors: string[] = [];
  for (let index = 1; index < rows.length; index += 1) {
    const cells = rows[index];
    const village = read(cells, 'village');
    const gatNumber = read(cells, 'gat_number');
    const ownerName = read(cells, 'owner_name');
    if (!village || !gatNumber || !ownerName) {
      errors.push(`Row ${index + 1}: Village, Gat Number, and Owner Name are required.`);
      continue;
    }
    const approvedVillage = approvedVillages.find((candidate) =>
      [candidate.nameEn, candidate.nameMr].some((name) =>
        normalizeLabel(name) === normalizeLabel(village),
      ),
    );
    if (!approvedVillage) {
      errors.push(`Row ${index + 1}: "${village}" is not in the approved ${approvedVillages.length}-village list.`);
      continue;
    }
    const taluka = read(cells, 'taluka');
    if (taluka && ![
      approvedVillage.talukaEn,
      approvedVillage.talukaMr,
    ].some((name) => normalizeLabel(name) === normalizeLabel(taluka))) {
      errors.push(`Row ${index + 1}: Taluka "${taluka}" does not match the approved taluka for ${approvedVillage.nameEn}.`);
      continue;
    }
    const stageText = read(cells, 'notice_stage');
    const stage = noticeStage(stageText);
    if (stage === null) {
      errors.push(`Row ${index + 1}: Notice Stage must be none, Notice 1, Notice 2, Notice 3, or unknown.`);
      continue;
    }
    const countText = read(cells, 'notices_issued');
    const stageCount = stage === 'none' ? 0
      : stage === 'notice1' ? 1
        : stage === 'notice2' ? 2
          : stage === 'notice3' ? 3
            : null;
    const noticesIssued = countText
      ? Number(countText)
      : stageCount;
    if (noticesIssued === null) {
      errors.push(`Row ${index + 1}: Provide Notices Issued or a known Notice Stage; the count cannot be inferred from "unknown".`);
      continue;
    }
    if (!Number.isInteger(noticesIssued) || noticesIssued < 0 || noticesIssued > 3) {
      errors.push(`Row ${index + 1}: Notices Issued must be a whole number from 0 to 3.`);
      continue;
    }
    if (stageCount !== null && noticesIssued !== stageCount) {
      errors.push(`Row ${index + 1}: Notices Issued (${noticesIssued}) conflicts with Notice Stage (${stage}).`);
      continue;
    }
    parsed.push({
      village: approvedVillage.nameEn,
      taluka: approvedVillage.talukaEn,
      gat_number: gatNumber,
      owner_name: ownerName,
      non_compliant_elements: read(cells, 'non_compliant_elements').split(/[;|]/).map((value) => value.trim()).filter(Boolean),
      notices_issued: noticesIssued,
      notice_stage: stage,
      existing_case_status: read(cells, 'existing_case_status'),
    });
  }
  return { rows: parsed, errors };
}
