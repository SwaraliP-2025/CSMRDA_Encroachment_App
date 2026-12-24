import { Account, AppwriteException, Client, Functions, ID, Permission, Role, Storage } from 'react-native-appwrite';
import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import { Case, InspectionDocument, LegacyRecord } from './types';
import { LegacyImportRow } from './legacyCsv';

const endpoint = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT?.trim() ?? '';
const projectId = process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID?.trim() ?? '';
const apiFunctionId = process.env.EXPO_PUBLIC_APPWRITE_API_FUNCTION_ID?.trim() ?? '';
const inspectionBucketId = process.env.EXPO_PUBLIC_APPWRITE_INSPECTION_BUCKET_ID?.trim() ?? '';
const endpointIsSecure = (() => {
  if (!endpoint) return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
})();
const platform = Platform.OS === 'web'
  ? (typeof window === 'undefined' ? '' : window.location.hostname)
  : process.env.EXPO_PUBLIC_APPWRITE_PLATFORM?.trim() ?? 'in.gov.csmrda.encroachment';
const configuredValues = [endpoint, projectId, apiFunctionId];

export const backendConfigured = configuredValues.every(Boolean) && endpointIsSecure;
export const backendConfigIncomplete = configuredValues.some(Boolean) && !backendConfigured;
export const backendConfigurationError = endpoint && !endpointIsSecure
  ? 'Appwrite endpoint must use HTTPS.'
  : 'Appwrite backend is not configured.';

export const appwriteClient = new Client();
if (endpointIsSecure && projectId && platform) {
  appwriteClient.setEndpoint(endpoint).setProject(projectId).setPlatform(platform);
}

export const account = new Account(appwriteClient);
const functions = new Functions(appwriteClient);
const storage = new Storage(appwriteClient);

function requireBackend() {
  if (!backendConfigured) throw new Error(backendConfigurationError);
}

export async function appwriteApi<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  requireBackend();
  try {
    const execution = await functions.createExecution({
      functionId: apiFunctionId,
      body: JSON.stringify({ action, ...payload }),
      async: false,
    });
    if (execution.responseStatusCode < 200 || execution.responseStatusCode >= 300) {
      let detail = execution.responseBody;
      try {
        const body = JSON.parse(detail);
        detail = body.error || body.message || detail;
      } catch {
        // Keep the original response body for diagnostic errors.
      }
      throw new Error(String(detail || `Appwrite function failed (${execution.responseStatusCode}).`));
    }
    if (!execution.responseBody) throw new Error('The Appwrite function returned an empty response.');
    return JSON.parse(execution.responseBody) as T;
  } catch (error) {
    if (error instanceof AppwriteException) {
      throw new Error(`Appwrite request failed (${error.code}): ${error.message}`);
    }
    throw error;
  }
}

export function retainLocalAttachments(remote: Case, local?: Case): Case {
  if (!local) return remote;
  return {
    ...remote,
    inspection: remote.inspection
      ? {
          ...remote.inspection,
          documentUploads: local.inspection?.documentUploads ?? remote.inspection.documentUploads,
          sitePhotos: remote.inspection.sitePhotos?.map((photo) => {
            const localPhoto = local.inspection?.sitePhotos?.find((item) => item.id === photo.id);
            return localPhoto ? { ...photo, uri: localPhoto.uri } : photo;
          }) ?? remote.inspection.sitePhotos,
        }
      : remote.inspection,
    notices: remote.notices.map((notice) => {
      const documentUri = local.notices.find((item) => item.no === notice.no)?.documentUri;
      return documentUri ? { ...notice, documentUri } : notice;
    }),
    evidence: remote.evidence?.map((evidence) => {
      const localUri = local.evidence?.find((item) => item.id === evidence.id)?.uri;
      return localUri ? { ...evidence, uri: localUri } : evidence;
    }),
  };
}

function remoteCasePayload(caseRecord: Case): Case {
  return {
    ...caseRecord,
    isDemo: undefined,
    inspection: caseRecord.inspection
      ? {
          ...caseRecord.inspection,
          documentUploads: undefined,
          sitePhotos: caseRecord.inspection.sitePhotos?.map(({ uri: _uri, ...photo }) => ({
            ...photo,
            uri: '',
          })),
        }
      : undefined,
    notices: caseRecord.notices.map(({ documentUri: _documentUri, ...notice }) => notice),
    evidence: caseRecord.evidence?.map(({ uri: _uri, ...evidence }) => ({ ...evidence, uri: '' })),
  };
}

interface DocumentReservation {
  id: string;
  fileId: string;
  fileName: string;
  documentType: string;
}

export async function uploadRemoteInspectionPdf(options: {
  caseId: string;
  checklistIndex: number;
  fileName: string;
  originalFileName: string;
  data: ArrayBuffer;
  uri: string;
}): Promise<InspectionDocument> {
  requireBackend();
  if (!inspectionBucketId) throw new Error('Appwrite inspection-document storage is not configured.');
  const reservation = await appwriteApi<DocumentReservation>('inspection.reserve', {
    caseId: options.caseId,
    checklistIndex: options.checklistIndex,
    fileName: options.fileName,
    originalFileName: options.originalFileName,
    fileSize: options.data.byteLength,
    fileId: ID.unique(),
  });
  if (!reservation.id || !reservation.fileId || !reservation.fileName || !reservation.documentType) {
    throw new Error('Appwrite returned an invalid inspection-document reservation.');
  }

  const user = await account.get();
  let uploaded = false;
  try {
    await storage.createFile({
      bucketId: inspectionBucketId,
      fileId: reservation.fileId,
      file: {
        name: reservation.fileName,
        type: 'application/pdf',
        size: options.data.byteLength,
        uri: options.uri,
      },
      permissions: [
        Permission.read(Role.label('admin')),
        Permission.read(Role.label('supervisor')),
        Permission.read(Role.label('officer')),
        Permission.read(Role.label('viewer')),
        Permission.update(Role.user(user.$id)),
        Permission.delete(Role.user(user.$id)),
      ],
    });
    uploaded = true;
    await appwriteApi('inspection.complete', { documentId: reservation.id });
  } catch (error) {
    const cleanupErrors: string[] = [];
    if (uploaded) {
      try {
        await storage.deleteFile({ bucketId: inspectionBucketId, fileId: reservation.fileId });
      } catch (cleanupError) {
        cleanupErrors.push(`Uploaded file cleanup failed: ${errorMessage(cleanupError)}`);
      }
    }
    try {
      await appwriteApi('inspection.fail', { documentId: reservation.id });
    } catch (cleanupError) {
      cleanupErrors.push(`Reservation cleanup failed: ${errorMessage(cleanupError)}`);
    }
    throw new Error(`${errorMessage(error)}${cleanupErrors.length ? ` ${cleanupErrors.join(' ')}` : ''}`);
  }

  return {
    id: reservation.id,
    checklistIndex: options.checklistIndex,
    documentType: reservation.documentType,
    fileName: reservation.fileName,
    originalFileName: options.originalFileName,
    mimeType: 'application/pdf',
    sizeBytes: options.data.byteLength,
    uploadedAt: Date.now(),
    storagePath: reservation.fileId,
  };
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export async function listRemoteInspectionDocuments(caseId: string): Promise<InspectionDocument[]> {
  return appwriteApi('inspection.list', { caseId });
}

export async function getInspectionDocumentUrl(fileId: string): Promise<string> {
  requireBackend();
  if (!inspectionBucketId) throw new Error('Appwrite inspection-document storage is not configured.');
  return storage.getFileDownloadURL(inspectionBucketId, fileId).toString();
}

export async function downloadRemoteInspectionPdf(fileId: string): Promise<ArrayBuffer> {
  requireBackend();
  if (!inspectionBucketId) throw new Error('Appwrite inspection-document storage is not configured.');
  return storage.getFileDownload({ bucketId: inspectionBucketId, fileId });
}

export async function downloadRemoteFile(bucketId: string, fileId: string): Promise<ArrayBuffer> {
  requireBackend();
  if (!bucketId || !fileId) throw new Error('Appwrite file storage is not configured.');
  return storage.getFileDownload({ bucketId, fileId });
}

export async function uploadRemoteNoticePdf(caseId: string, uri: string): Promise<string> {
  requireBackend();
  if (!inspectionBucketId) throw new Error('Appwrite notice-document storage is not configured.');
  const file = new File(uri);
  if (!file.exists || file.size < 5 || file.size > 10 * 1024 * 1024) {
    throw new Error('The notice PDF must exist and be no larger than 10 MB.');
  }
  const user = await account.get();
  const fileId = ID.unique();
  try {
    await storage.createFile({
      bucketId: inspectionBucketId,
      fileId,
      file: {
        name: file.name,
        type: 'application/pdf',
        size: file.size,
        uri,
      },
      permissions: [
        Permission.read(Role.label('admin')),
        Permission.read(Role.label('supervisor')),
        Permission.read(Role.label('officer')),
        Permission.read(Role.label('viewer')),
        Permission.update(Role.user(user.$id)),
        Permission.delete(Role.user(user.$id)),
      ],
    });
  } catch (error) {
    if (error instanceof AppwriteException) {
      throw new Error(`Appwrite notice upload failed (${error.code}): ${error.message}`);
    }
    throw error;
  }
  return fileId;
}

export async function downloadRemoteNoticePdf(fileId: string): Promise<ArrayBuffer> {
  requireBackend();
  if (!inspectionBucketId || !fileId) throw new Error('The saved notice file is unavailable.');
  return storage.getFileDownload({ bucketId: inspectionBucketId, fileId });
}

export async function deleteRemoteNoticePdf(fileId: string): Promise<void> {
  requireBackend();
  if (!inspectionBucketId || !fileId) throw new Error('The uploaded notice file cannot be identified for cleanup.');
  await storage.deleteFile({ bucketId: inspectionBucketId, fileId });
}

export async function fetchLegacyRecords(): Promise<LegacyRecord[]> {
  return appwriteApi('legacy.list');
}

export async function importLegacyRecords(rows: LegacyImportRow[], sourceFileName: string): Promise<number> {
  return appwriteApi('legacy.import', { rows, sourceFileName });
}

export async function fetchRemoteCases(): Promise<Case[]> {
  const cases = await appwriteApi<Case[]>('cases.list');
  return cases.map((caseRecord) => ({ ...caseRecord, isDemo: undefined }));
}

export async function createRemoteCase(payload: Omit<Case, 'id' | 'uniqueId'>): Promise<Case> {
  return appwriteApi('cases.create', { payload });
}

export async function saveRemoteCase(caseRecord: Case): Promise<Case> {
  const payload = remoteCasePayload(caseRecord);
  return appwriteApi('cases.save', { caseId: caseRecord.id, payload });
}
