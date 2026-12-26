import { Platform } from 'react-native';
import { Directory, File as ExpoFile, Paths } from 'expo-file-system';
import type { DocumentPickerAsset } from 'expo-document-picker';
import * as Print from 'expo-print';
import type { InspectionDocument } from './types';

export const MAX_INSPECTION_PDF_BYTES = 10 * 1024 * 1024;
export type PickedDocument = Pick<DocumentPickerAsset, 'uri' | 'name' | 'mimeType' | 'file'>;

export const INSPECTION_DOCUMENT_TYPES = [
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
] as const;

export async function readPdfAsset(asset: PickedDocument) {
  const name = asset.name.trim();
  const extensionMatches = name.toLocaleLowerCase().endsWith('.pdf');
  if (!extensionMatches && asset.mimeType?.toLocaleLowerCase() !== 'application/pdf') {
    throw new Error('Choose a PDF document.');
  }
  if (asset.mimeType && asset.mimeType.toLocaleLowerCase() !== 'application/pdf' && !extensionMatches) {
    throw new Error('The selected file is not a PDF.');
  }
  const data = asset.file
    ? await asset.file.arrayBuffer()
    : await new ExpoFile(asset.uri).arrayBuffer();
  if (data.byteLength < 5 || data.byteLength > MAX_INSPECTION_PDF_BYTES) {
    throw new Error('PDF must be between 5 bytes and 10 MB.');
  }
  const header = new Uint8Array(data, 0, 5);
  if (String.fromCharCode(...header) !== '%PDF-') {
    throw new Error('The selected file does not contain a valid PDF header.');
  }
  return data;
}

export async function createScannedInspectionPdf(pages: string[]) {
  if (Platform.OS === 'web') throw new Error('Document scanning is available in the Android and iOS app.');
  if (pages.length === 0) throw new Error('Capture at least one page before saving the scan.');

  const htmlPages = pages.map((base64) =>
    `<section class="page"><img src="data:image/jpeg;base64,${base64}" /></section>`
  ).join('');
  const html = `<!doctype html>
    <html><head><meta charset="utf-8" />
    <style>
      @page { size: A4 portrait; margin: 0; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; }
      .page { width: 210mm; height: 297mm; display: flex; align-items: center; justify-content: center; overflow: hidden; page-break-after: always; break-after: page; }
      .page:last-child { page-break-after: auto; break-after: auto; }
      img { max-width: 210mm; max-height: 297mm; object-fit: contain; }
    </style></head><body>${htmlPages}</body></html>`;

  const result = await Print.printToFileAsync({
    html,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
  });
  const androidPageCountOverreported = Platform.OS === 'android' && result.numberOfPages === pages.length + 1;
  if (result.numberOfPages !== undefined &&
    result.numberOfPages !== pages.length &&
    !androidPageCountOverreported
  ) {
    throw new Error(`The scanned PDF has ${result.numberOfPages} pages; ${pages.length} were captured.`);
  }
  const data = await new ExpoFile(result.uri).arrayBuffer();
  if (data.byteLength < 5 || data.byteLength > MAX_INSPECTION_PDF_BYTES) {
    throw new Error('Scanned PDF must be between 5 bytes and 10 MB. Scan fewer pages or recapture at a lower resolution.');
  }
  if (String.fromCharCode(...new Uint8Array(data, 0, 5)) !== '%PDF-') {
    throw new Error('The camera scan did not produce a valid PDF.');
  }
  return result.uri;
}

export function makeInspectionFileName(ownerName: string, checklistIndex: number, existingNames: string[] = []) {
  const ownerStem = ownerName
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '') || 'owner';
  const documentType = INSPECTION_DOCUMENT_TYPES[checklistIndex];
  if (!documentType) throw new Error('Invalid inspection document type.');
  const base = `${ownerStem}_${documentType}`;
  let suffix = 1;
  let filename = `${base}.pdf`;
  const used = new Set(existingNames.map((name) => name.toLocaleLowerCase()));
  while (used.has(filename.toLocaleLowerCase())) {
    suffix += 1;
    filename = `${base}_${suffix}.pdf`;
  }
  return { fileName: filename, documentType };
}

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

let databasePromise: Promise<IDBDatabase> | undefined;

function openDocumentDatabase() {
  if (typeof indexedDB === 'undefined') throw new Error('Persistent browser file storage is not available.');
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open('csmrda-inspection-documents', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('documents', { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Could not open browser document storage.'));
    });
  }
  return databasePromise;
}

function saveBrowserPdf(id: string, fileName: string, data: ArrayBuffer) {
  return openDocumentDatabase().then((database) => new Promise<void>((resolve, reject) => {
    const transaction = database.transaction('documents', 'readwrite');
    transaction.objectStore('documents').put({
      id,
      fileName,
      blob: new Blob([data], { type: 'application/pdf' }),
    });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save PDF in browser storage.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Browser PDF save was cancelled.'));
  }));
}

export async function saveLocalInspectionPdf(
  caseId: string,
  checklistIndex: number,
  ownerName: string,
  originalFileName: string,
  data: ArrayBuffer,
  existingNames: string[] = [],
): Promise<InspectionDocument> {
  const { fileName, documentType } = makeInspectionFileName(ownerName, checklistIndex, existingNames);
  const id = createId();
  let uri: string;
  if (Platform.OS === 'web') {
    await saveBrowserPdf(id, fileName, data);
    uri = `indexeddb://${id}`;
  } else {
    const directory = new Directory(Paths.document, 'inspection-documents', caseId);
    if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
    const destination = new ExpoFile(directory, fileName);
    await destination.write(data);
    uri = destination.uri;
  }
  return {
    id,
    checklistIndex,
    documentType,
    fileName,
    originalFileName,
    mimeType: 'application/pdf',
    sizeBytes: data.byteLength,
    uploadedAt: Date.now(),
    uri,
  };
}

export async function getLocalInspectionPdfPreviewUri(
  document: InspectionDocument,
): Promise<{ uri: string; cleanup?: () => void }> {
  if (document.uri?.startsWith('indexeddb://')) {
    const id = document.uri.slice('indexeddb://'.length);
    const database = await openDocumentDatabase();
    const stored = await new Promise<{ blob: Blob }>((resolve, reject) => {
      const request = database.transaction('documents').objectStore('documents').get(id);
      request.onsuccess = () => request.result
        ? resolve(request.result as { blob: Blob })
        : reject(new Error('The locally stored PDF could not be found.'));
      request.onerror = () => reject(request.error ?? new Error('Could not read the saved PDF.'));
    });
    const url = URL.createObjectURL(stored.blob);
    return {
      uri: url,
      cleanup: () => URL.revokeObjectURL(url),
    };
  }
  if (!document.uri) throw new Error('The local PDF file is not available on this device.');
  return { uri: document.uri };
}

export async function openLocalInspectionPdf(document: InspectionDocument) {
  if (document.uri?.startsWith('indexeddb://')) {
    const { uri, cleanup } = await getLocalInspectionPdfPreviewUri(document);
    const link = window.document.createElement('a');
    link.href = uri;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.download = document.fileName;
    link.click();
    if (cleanup) window.setTimeout(cleanup, 60_000);
    return;
  }
  if (!document.uri) throw new Error('The local PDF file is not available on this device.');
  await new ExpoFile(document.uri).preview({ title: document.fileName, mimeType: 'application/pdf' });
}
