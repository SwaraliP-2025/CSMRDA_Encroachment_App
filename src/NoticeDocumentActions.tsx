import React, { useState } from 'react';
import { Alert, Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Btn, T, bilingual } from './ui';
import { Case, Notice } from './types';
import { generateNoticePdf } from './noticeDocument';
import { useStore } from './store';
import { useLanguageStore } from './i18n';
import { downloadRemoteNoticePdf } from './backend';
import { fmtDate, NOTICE_NAME } from './rules';
import { DocumentPreviewModal, PreviewDocument } from './DocumentPreviewModal';

export function NoticeDocumentActions({
  caseRecord,
  notice,
  readOnly = false,
}: {
  caseRecord: Case;
  notice: Notice;
  readOnly?: boolean;
}) {
  const language = useLanguageStore((s) => s.language);
  const saveNoticeDocument = useStore((s) => s.saveNoticeDocument);
  const [working, setWorking] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<PreviewDocument | null>(null);

  const getSavedPdf = async () => {
    let uri = notice.documentUri;
    if (!uri || !new File(uri).exists) {
      if (notice.storagePath) {
        const data = await downloadRemoteNoticePdf(notice.storagePath);
        const directory = new Directory(Paths.document, 'case-notices', caseRecord.id);
        if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
        const safeName = (notice.noticeId ?? `notice-${notice.no}-${notice.issuedAt}`).replace(/[^A-Za-z0-9-]/g, '_');
        const destination = new File(directory, `${safeName}-remote.pdf`);
        await destination.write(data);
        uri = destination.uri;
      } else {
        uri = await generateNoticePdf(caseRecord, notice);
      }
      saveNoticeDocument(caseRecord.id, notice.no, uri);
    }
    return uri;
  };

  const previewPdf = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(
        language === 'mr' ? 'मोबाइल अ‍ॅप आवश्यक' : 'Mobile app required',
        language === 'mr' ? 'नोटीस PDF Android किंवा iOS अ‍ॅपमधून उघडा.' : 'Preview the notice PDF using the Android or iOS app.',
      );
      return;
    }

    setWorking(true);
    try {
      const uri = await getSavedPdf();
      setPreviewDoc({
        title: NOTICE_NAME[notice.no][language],
        subtitle: `${caseRecord.uniqueId} · ${caseRecord.ownerName}`,
        kind: 'pdf',
        uri,
        mimeType: 'application/pdf',
        fileName: `${notice.noticeId ?? `notice-${notice.no}-${caseRecord.uniqueId}`}.pdf`,
        printable: true,
        details: [
          { label: bilingual('नोटीस ID', 'Notice ID'), value: notice.noticeId ?? '—' },
          { label: bilingual('जावक क्रमांक', 'Outward no.'), value: notice.outwardNo ?? bilingual('नियुक्त नाही', 'Not assigned') },
          { label: bilingual('मालक', 'Owner'), value: caseRecord.ownerName },
          { label: bilingual('गाव / गट', 'Village / Gat'), value: `${caseRecord.village} · ${caseRecord.gatNo}` },
          { label: bilingual('जारी तारीख', 'Issued'), value: fmtDate(notice.issuedAt) },
          { label: bilingual('अंतिम तारीख', 'Due'), value: fmtDate(notice.dueAt) },
        ],
      });
    } catch (error) {
      Alert.alert(
        bilingual('नोटीस पूर्वावलोकन अयशस्वी', 'Unable to preview notice'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setWorking(false);
    }
  };

  const savePdf = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(language === 'mr' ? 'मोबाइल अ‍ॅप आवश्यक' : 'Mobile app required', language === 'mr' ? 'नोटीस PDF Android किंवा iOS अ‍ॅपमधून जतन करा.' : 'Save the notice PDF using the Android or iOS app.');
      return;
    }

    setWorking(true);
    try {
      await getSavedPdf();
      Alert.alert(language === 'mr' ? 'नोटीस जतन झाली' : 'Notice saved', language === 'mr' ? 'PDF या उपकरणावरील प्रकरणासोबत जतन झाली.' : 'The PDF is saved with this case on this device.');
    } catch (error) {
      Alert.alert(
        language === 'mr' ? 'नोटीस जतन करता आली नाही' : 'Unable to save notice',
        error instanceof Error ? error.message : 'An unexpected error occurred while saving the notice PDF.',
      );
    } finally {
      setWorking(false);
    }
  };

  const printNotice = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(language === 'mr' ? 'मोबाइल अ‍ॅप आवश्यक' : 'Mobile app required', language === 'mr' ? 'ही नोटीस Android किंवा iOS अ‍ॅपमधून मुद्रित करा.' : 'Print this notice using the Android or iOS app.');
      return;
    }

    setWorking(true);
    try {
      const uri = await getSavedPdf();
      await Print.printAsync({ uri });
    } catch (error) {
      Alert.alert(
        language === 'mr' ? 'नोटीस मुद्रित करता आली नाही' : 'Unable to print notice',
        error instanceof Error ? error.message : 'The system print dialog could not be opened.',
      );
    } finally {
      setWorking(false);
    }
  };

  const sharePdf = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(language === 'mr' ? 'मोबाइल अ‍ॅप आवश्यक' : 'Mobile app required', language === 'mr' ? 'नोटीस PDF Android किंवा iOS अ‍ॅपमधून शेअर करा.' : 'Share the notice PDF using the Android or iOS app.');
      return;
    }

    setWorking(true);
    try {
      const uri = await getSavedPdf();
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert(language === 'mr' ? 'नोटीस जतन झाली' : 'Notice saved', language === 'mr' ? 'PDF या अ‍ॅपमध्ये जतन झाली, पण या उपकरणावर शेअर करणे उपलब्ध नाही.' : 'The PDF is saved in this app, but sharing is not available on this device.');
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Notice ${notice.no}${notice.outwardNo ? ` · ${notice.outwardNo}` : ''}`,
        UTI: 'com.adobe.pdf',
      });
    } catch (error) {
      Alert.alert(
        language === 'mr' ? 'नोटीस जतन झाली; शेअर करता आले नाही' : 'Notice saved; sharing failed',
        error instanceof Error ? error.message : 'The saved PDF could not be opened in the sharing menu.',
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <>
      <T muted>
        {notice.documentUri ? language === 'mr' ? 'PDF या उपकरणावरील प्रकरणासोबत जतन झाली. ' : 'PDF saved with this case on this device. ' : ''}
        {language === 'mr'
          ? 'सेवा देण्यापूर्वी भरलेली माहिती तपासा. या PDF वर ई-स्वाक्षरी नाही आणि ती अधिकृत जावक नोंदवहीत दाखल केलेली नाही.'
          : 'Review the filled fields before service. This PDF is not e-signed or filed in the official outward register.'}
      </T>
      <Btn
        label={working
          ? (language === 'mr' ? 'नोटीस उघडत आहे...' : 'Opening preview...')
          : bilingual('अ‍ॅपमध्ये नोटीस पूर्वावलोकन', 'Preview notice in app')}
        disabled={working}
        onPress={() => void previewPdf()}
      />
      {!readOnly && (
        <Btn
          label={working ? (language === 'mr' ? 'नोटीस तयार होत आहे...' : 'Preparing notice...') : bilingual('या प्रकरणात PDF जतन करा', 'Save PDF to this case')}
          kind="ghost"
          disabled={working}
          onPress={() => void savePdf()}
        />
      )}
      <Btn
        label={working
          ? (language === 'mr' ? 'मुद्रण पर्याय उघडत आहेत...' : 'Opening print options...')
          : notice.documentUri || notice.storagePath
            ? bilingual('नोटीस पुन्हा मुद्रित करा', 'Reprint Notice')
            : bilingual('नोटीस मुद्रित करा', 'Print Notice')}
        kind="ghost"
        disabled={working}
        onPress={() => void printNotice()}
      />
      <Btn
        label={working ? (language === 'mr' ? 'शेअर करण्यासाठी तयार होत आहे...' : 'Preparing to share...') : bilingual('नोटीस PDF शेअर करा', 'Share notice PDF')}
        kind="ghost"
        disabled={working}
        onPress={() => void sharePdf()}
      />
      <DocumentPreviewModal document={previewDoc} onClose={() => setPreviewDoc(null)} />
    </>
  );
}
