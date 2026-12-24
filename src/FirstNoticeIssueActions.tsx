import React, { useState } from 'react';
import { Alert, Platform } from 'react-native';
import * as Print from 'expo-print';
import { Btn, T, bilingual } from './ui';
import { Case } from './types';
import { generateNoticePdf } from './noticeDocument';
import { NOTICE_PERIOD } from './rules';
import { backendConfigured, deleteRemoteNoticePdf, uploadRemoteNoticePdf } from './backend';
import { useStore } from './store';
import { useLanguageStore } from './i18n';

export function FirstNoticeIssueActions({
  caseRecord,
  onIssued,
}: {
  caseRecord: Case;
  onIssued?: () => void | Promise<void>;
}) {
  const language = useLanguageStore((state) => state.language);
  const issueFirstNotice = useStore((state) => state.issueFirstNotice);
  const [working, setWorking] = useState(false);

  const issue = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(
        bilingual('मोबाइल अ‍ॅप आवश्यक', 'Mobile app required'),
        bilingual('पहिली नोटीस Android किंवा iOS अ‍ॅपमधून जारी करा.', 'Issue the First Notice from the Android or iOS app.'),
      );
      return;
    }

    if (!caseRecord.inspection?.sitePhotos?.length) {
      Alert.alert(
        bilingual('स्थळ छायाचित्र आवश्यक', 'Site photo required'),
        bilingual('पहिली नोटीस जारी करण्यापूर्वी GPS-टॅग केलेले स्थळ छायाचित्र घ्या.', 'Capture a GPS-tagged site photo before issuing the First Notice.'),
      );
      return;
    }

    setWorking(true);
    let storagePath: string | undefined;
    try {
      const issuedAt = Date.now();
      const notice = {
        no: 1 as const,
        noticeId: `N1-${caseRecord.uniqueId}`,
        issuedAt,
        dueAt: issuedAt + NOTICE_PERIOD[1],
      };
      const documentUri = await generateNoticePdf(caseRecord, notice);
      if (backendConfigured) {
        storagePath = await uploadRemoteNoticePdf(caseRecord.id, documentUri);
      }

      try {
        await issueFirstNotice(caseRecord.id, {
          ...notice,
          documentUri,
          ...(storagePath ? { storagePath } : {}),
        });
      } catch (error) {
        if (storagePath) {
          try {
            await deleteRemoteNoticePdf(storagePath);
          } catch (cleanupError) {
            throw new Error(
              `${error instanceof Error ? error.message : String(error)} Notice file cleanup failed: ${cleanupError instanceof Error ? cleanupError.message : String(cleanupError)}`,
            );
          }
        }
        throw error;
      }
    } catch (error) {
      Alert.alert(
        bilingual('पहिली नोटीस जतन झाली नाही', 'First Notice was not saved'),
        error instanceof Error ? error.message : String(error),
      );
      setWorking(false);
      return;
    }

    try {
      const savedNotice = useStore.getState().cases
        .find((record) => record.id === caseRecord.id)?.notices.find((notice) => notice.no === 1);
      if (savedNotice?.documentUri) await Print.printAsync({ uri: savedNotice.documentUri });
    } catch (error) {
      Alert.alert(
        bilingual('नोटीस जतन झाली; मुद्रण उघडता आले नाही', 'Notice saved; print dialog could not be opened'),
        error instanceof Error ? error.message : String(error),
      );
    }

    try {
      await onIssued?.();
    } catch (error) {
      Alert.alert(
        bilingual('नोटीस जतन झाली; पुढील फाइल्स अपलोड झाल्या नाहीत', 'Notice saved; remaining files were not uploaded'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <>
      <T muted>{bilingual(
        backendConfigured
          ? 'नोटीसचा PDF प्रथम या उपकरणावर जतन होईल. सर्व्हरवर अपलोड यशस्वी झाल्यावरच नोटीस नोंदवली जाईल आणि मुद्रण पर्याय उघडतील.'
          : 'डेमो मोडमध्ये नोटीसचा PDF आणि नोंद फक्त या उपकरणावर जतन होईल; ती सर्व्हरवर सामायिक होणार नाही.',
        backendConfigured
          ? 'The PDF is saved locally first. The notice is recorded only after server upload succeeds; printing options then open.'
          : 'In demo mode, the PDF and notice record stay on this device and are not shared with a server.',
      )}</T>
      <Btn
        label={working
          ? bilingual('नोटीस तयार होत आहे...', 'Preparing First Notice...')
          : bilingual('पहिली नोटीस जारी करा', 'Issue First Notice')}
        disabled={working}
        onPress={() => void issue()}
      />
    </>
  );
}
