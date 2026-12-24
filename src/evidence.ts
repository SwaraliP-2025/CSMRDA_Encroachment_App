import { Directory, File, Paths } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import type { CaseEvidence, EvidenceStage } from './types';

export async function saveEvidenceFile(
  caseId: string,
  stage: EvidenceStage,
  asset: ImagePickerAsset,
  recordedAt: number,
  location?: { latitude: number; longitude: number; accuracy?: number },
): Promise<CaseEvidence> {
  const mediaType = asset.type === 'image' || asset.type === 'video'
    ? asset.type
    : asset.mimeType?.startsWith('video/')
      ? 'video'
      : asset.mimeType?.startsWith('image/')
        ? 'image'
        : null;

  if (!mediaType) {
    throw new Error('The camera returned an unsupported media type.');
  }

  const source = new File(asset.uri);
  const sourceExtension = source.extension.toLowerCase();
  const extension = /^\.[a-z0-9]{1,8}$/.test(sourceExtension)
    ? sourceExtension
    : mediaType === 'video' ? '.mp4' : '.jpg';
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const directory = new Directory(Paths.document, 'case-evidence', caseId);

  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }

  const destination = new File(directory, `${id}${extension}`);
  await source.copy(destination);

  return {
    id,
    uri: destination.uri,
    fileName: destination.name,
    mediaType,
    mimeType: asset.mimeType ?? undefined,
    stage,
    recordedAt,
    durationMs: asset.duration ?? undefined,
    sizeBytes: asset.fileSize,
    ...location,
  };
}
