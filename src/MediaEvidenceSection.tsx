import React, { useState } from 'react';
import { Alert, Image, Platform, Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { Btn, Card, H, T, bilingual } from './ui';
import type { CaseEvidence, EvidenceStage } from './types';
import { saveEvidenceFile } from './evidence';
import { useStore } from './store';
import { useLanguageStore } from './i18n';

function stageLabel(stage: EvidenceStage, language: 'mr' | 'en') {
  if (stage === 'site_visit') return language === 'mr' ? 'स्थळ पाहणी' : 'Site visit';
  if (stage === 'panchnama') return language === 'mr' ? 'पंचनामा' : 'Panchnama';
  return language === 'mr' ? 'पाडकाम / प्राधिकरणाची कारवाई' : 'Demolition / authority action';
}

function formatRecordedAt(timestamp: number, language: 'mr' | 'en') {
  return new Date(timestamp).toLocaleString(language === 'mr' ? 'mr-IN' : 'en-IN');
}

export function MediaEvidenceSection({
  caseId,
  evidence,
  allowPanchnamaEvidence,
  allowDemolitionEvidence,
  canCapture = true,
}: {
  caseId: string;
  evidence: CaseEvidence[];
  allowPanchnamaEvidence: boolean;
  allowDemolitionEvidence: boolean;
  canCapture?: boolean;
}) {
  const language = useLanguageStore((s) => s.language);
  const recordEvidence = useStore((s) => s.recordEvidence);
  const [capturing, setCapturing] = useState(false);

  const capture = async (stage: EvidenceStage, mediaType: 'image' | 'video') => {
    if (Platform.OS === 'web') {
      Alert.alert(
        language === 'mr' ? 'मोबाइल अ‍ॅप आवश्यक' : 'Mobile app required',
        language === 'mr' ? 'पुरावा Android किंवा iOS अ‍ॅपमधून नोंदवून जतन करा.' : 'Capture and save evidence using the Android or iOS app.',
      );
      return;
    }

    setCapturing(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          language === 'mr' ? 'कॅमेरा परवानगी आवश्यक' : 'Camera permission required',
          permission.canAskAgain
            ? language === 'mr' ? 'प्रकरणाचा पुरावा घेण्यासाठी कॅमेरा वापरण्याची परवानगी द्या.' : 'Allow camera access to capture case evidence.'
            : language === 'mr' ? 'प्रकरणाचा पुरावा घेण्यासाठी उपकरणाच्या सेटिंग्जमध्ये कॅमेरा परवानगी सुरू करा.' : 'Enable camera access in device settings to capture case evidence.',
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: mediaType === 'image' ? ['images'] : ['videos'],
        allowsEditing: false,
        quality: 0.9,
      });

      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('The camera did not return a media file.');

      const saved = await saveEvidenceFile(caseId, stage, asset, Date.now());
      recordEvidence(caseId, saved);
    } catch (error) {
      Alert.alert(
        language === 'mr' ? 'पुरावा जतन करता आला नाही' : 'Unable to save evidence',
        error instanceof Error ? error.message : 'An unexpected error occurred while saving the media.',
      );
    } finally {
      setCapturing(false);
    }
  };

  const openEvidence = async (item: CaseEvidence) => {
    if (Platform.OS === 'web') return;
    try {
      await new File(item.uri).preview({ title: item.fileName, mimeType: item.mimeType });
    } catch (error) {
      Alert.alert(
        language === 'mr' ? 'पुरावा उघडता आला नाही' : 'Unable to open evidence',
        error instanceof Error ? error.message : 'The media file could not be opened.',
      );
    }
  };

  const stages: { stage: EvidenceStage; title: string }[] = [
    { stage: 'site_visit', title: stageLabel('site_visit', language) },
    ...(allowPanchnamaEvidence ? [{ stage: 'panchnama' as const, title: stageLabel('panchnama', language) }] : []),
    ...(allowDemolitionEvidence ? [{ stage: 'demolition' as const, title: stageLabel('demolition', language) }] : []),
  ];

  return (
    <Card>
      <H>{bilingual('छायाचित्र आणि व्हिडिओ पुरावा', 'Photo and video evidence')}</H>
      <T muted>{language === 'mr' ? 'मीडिया या उपकरणावर जतन होतो; तो कार्यालयीन सर्व्हरवर अपलोड किंवा समक्रमित होत नाही.' : 'Media is saved on this device and is not uploaded or synced to an office server.'}</T>
      {canCapture && stages.map(({ stage, title }) => (
        <View key={stage} style={{ gap: 7 }}>
          <T bold>{title}</T>
          <Btn
            label={capturing
              ? bilingual('कॅमेरा उघडत आहे...', 'Opening camera...')
              : language === 'mr' ? `${title} छायाचित्र घ्या` : `Capture ${title.toLowerCase()} photo`}
            disabled={capturing}
            onPress={() => void capture(stage, 'image')}
          />
          <Btn
            label={capturing
              ? bilingual('कॅमेरा उघडत आहे...', 'Opening camera...')
              : language === 'mr' ? `${title} व्हिडिओ रेकॉर्ड करा` : `Record ${title.toLowerCase()} video`}
            kind="ghost"
            disabled={capturing}
            onPress={() => void capture(stage, 'video')}
          />
        </View>
      ))}

      {evidence.length === 0 ? (
        <T muted>{bilingual('या प्रकरणासाठी पुरावा नोंदवलेला नाही.', 'No evidence recorded for this case.')}</T>
      ) : (
        <View style={{ gap: 10 }}>
          {evidence.map((item) => (
            <Card key={item.id}>
              <T bold>{item.mediaType === 'image' ? (language === 'mr' ? 'छायाचित्र' : 'Photo') : (language === 'mr' ? 'व्हिडिओ' : 'Video')} · {stageLabel(item.stage, language)}</T>
              <T muted>{language === 'mr' ? 'नोंदवले' : 'Recorded'} {formatRecordedAt(item.recordedAt, language)}</T>
              {item.mediaType === 'image' ? (
                <Pressable onPress={() => openEvidence(item)} disabled={Platform.OS === 'web'}>
                  <Image source={{ uri: item.uri }} resizeMode="cover" style={{ width: '100%', height: 190, backgroundColor: '#E5E7EB' }} />
                </Pressable>
              ) : (
                <Btn
                  label={Platform.OS === 'web' ? item.fileName : bilingual('व्हिडिओ उघडा', 'Open video')}
                  kind="ghost"
                  disabled={Platform.OS === 'web'}
                  onPress={() => openEvidence(item)}
                />
              )}
              {Platform.OS === 'web' && <T muted>{bilingual('पुरावा Android किंवा iOS अ‍ॅपमध्ये उघडा.', 'Open evidence in the Android or iOS app.')}</T>}
            </Card>
          ))}
        </View>
      )}
    </Card>
  );
}
