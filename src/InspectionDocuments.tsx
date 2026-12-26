import React, { useEffect, useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { Btn, Card, T, bilingual } from './ui';
import { colors } from './theme';
import { Case, InspectionDocument } from './types';
import { backendConfigured, downloadRemoteInspectionPdf, listRemoteInspectionDocuments } from './backend';
import { getLocalInspectionPdfPreviewUri, saveLocalInspectionPdf } from './documents';
import { useLanguageStore } from './i18n';
import { DOC_CHECKLIST, DOC_CHECKLIST_MR, fmtDate } from './rules';
import { DocumentPreviewModal, PreviewDocument, formatBytes } from './DocumentPreviewModal';

export function InspectionDocuments({ caseRecord }: { caseRecord: Case }) {
  const language = useLanguageStore((s) => s.language);
  const [remoteDocuments, setRemoteDocuments] = useState<InspectionDocument[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PreviewDocument | null>(null);

  useEffect(() => {
    if (!backendConfigured) return;
    let active = true;
    void listRemoteInspectionDocuments(caseRecord.id).then(
      (documents) => {
        if (active) {
          setRemoteDocuments(documents);
          setLoadError(null);
        }
      },
      (error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : String(error));
      },
    );
    return () => { active = false; };
  }, [caseRecord.id]);

  const documents = useMemo(() => {
    const local = caseRecord.inspection?.documentUploads ?? [];
    const localById = new Map(local.map((document) => [document.id, document]));
    const remote: InspectionDocument[] = remoteDocuments.map((document) => ({
      ...document,
      uri: localById.get(document.id)?.uri,
    }));
    const merged = [...remote];
    for (const document of local) {
      if (!merged.some((item) => item.id === document.id)) merged.push(document);
    }
    return merged.sort((a, b) => a.checklistIndex - b.checklistIndex || a.uploadedAt - b.uploadedAt);
  }, [caseRecord.inspection?.documentUploads, remoteDocuments]);

  const open = async (document: InspectionDocument) => {
    setOpeningId(document.id);
    try {
      const targetDoc = document.storagePath && !document.uri
        ? await saveLocalInspectionPdf(
            caseRecord.id,
            document.checklistIndex,
            caseRecord.ownerName,
            document.originalFileName,
            await downloadRemoteInspectionPdf(document.storagePath),
          )
        : document;

      const { uri, cleanup } = await getLocalInspectionPdfPreviewUri(targetDoc);
      const docLabel = language === 'mr'
        ? DOC_CHECKLIST_MR[document.checklistIndex]
        : DOC_CHECKLIST[document.checklistIndex];

      setPreviewDoc({
        title: `${document.checklistIndex + 1}. ${docLabel}`,
        subtitle: `${caseRecord.uniqueId} · ${caseRecord.ownerName}`,
        kind: 'pdf',
        uri,
        mimeType: 'application/pdf',
        fileName: document.fileName,
        printable: true,
        onCloseCleanup: cleanup,
        details: [
          { label: bilingual('कागदपत्र प्रकार', 'Document type'), value: document.documentType },
          { label: bilingual('जतन फाइल', 'Stored file'), value: document.fileName },
          { label: bilingual('मूळ फाइल', 'Original file'), value: document.originalFileName },
          { label: bilingual('आकार', 'Size'), value: formatBytes(document.sizeBytes) },
          { label: bilingual('अपलोड तारीख', 'Uploaded'), value: fmtDate(document.uploadedAt) },
          { label: bilingual('प्रकरण', 'Case'), value: `${caseRecord.uniqueId} · ${caseRecord.ownerName}` },
        ],
      });
    } catch (error) {
      Alert.alert(
        bilingual('PDF उघडता आली नाही', 'Could not open PDF'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setOpeningId(null);
    }
  };

  if (!documents.length && !loadError) return null;

  return (
    <>
      <Card>
        <T bold style={{ fontSize: 16 }}>{bilingual('पाहणी कागदपत्रे', 'Inspection documents')}</T>
        {!!loadError && <T style={{ color: colors.red }}>{loadError}</T>}
        {documents.map((document) => (
          <View key={document.id} style={{ gap: 5, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <T bold>{document.checklistIndex + 1}. {language === 'mr' ? DOC_CHECKLIST_MR[document.checklistIndex] : DOC_CHECKLIST[document.checklistIndex]}</T>
            <T muted>{document.fileName}</T>
            <T muted style={{ fontSize: 13 }}>
              {bilingual('मूळ फाइल', 'Original file')}: {document.originalFileName} · {formatBytes(document.sizeBytes)} · {fmtDate(document.uploadedAt)}
            </T>
            <Btn
              kind="ghost"
              disabled={openingId === document.id}
              label={openingId === document.id ? bilingual('उघडत आहे...', 'Opening...') : bilingual('अ‍ॅपमध्ये पूर्वावलोकन पहा', 'Preview in app')}
              onPress={() => void open(document)}
            />
          </View>
        ))}
      </Card>
      <DocumentPreviewModal document={previewDoc} onClose={() => setPreviewDoc(null)} />
    </>
  );
}
