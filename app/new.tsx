import React, { useState } from 'react';
import { Alert, Image, Platform, Pressable, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { Btn, Card, Field, H, Screen, T, bilingual } from '../src/ui';
import { DOC_CHECKLIST, DOC_CHECKLIST_MR } from '../src/rules';
import { CaseOrigin, InspectionDocument, InspectionDocumentStatus, SitePhoto } from '../src/types';
import { colors } from '../src/theme';
import { useStore } from '../src/store';
import { VillagePicker } from '../src/VillagePicker';
import { useAuthStore, canWrite, localDemoMode } from '../src/auth';
import { useLanguageStore } from '../src/i18n';
import { createScannedInspectionPdf, makeInspectionFileName, PickedDocument, readPdfAsset, saveLocalInspectionPdf } from '../src/documents';
import { backendConfigured, uploadRemoteInspectionPdf } from '../src/backend';
import { saveEvidenceFile } from '../src/evidence';
import { FirstNoticeIssueActions } from '../src/FirstNoticeIssueActions';
import type { ImagePickerAsset } from 'expo-image-picker';

interface CapturedSitePhoto {
  captureId: string;
  asset: ImagePickerAsset;
  capturedAt: number;
  latitude: number;
  longitude: number;
  accuracy?: number;
  saved?: SitePhoto;
}

export default function NewCase() {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language);
  const createCase = useStore((s) => s.createCase);
  const saveInspectionDocument = useStore((s) => s.saveInspectionDocument);
  const saveSitePhotos = useStore((s) => s.saveSitePhotos);
  const role = useAuthStore((s) => s.role);
  const writable = canWrite(role);
  const [f, setF] = useState({ ownerName: '', mobile: '', village: '', maujeNumber: '', taluka: '', district: '', gatNo: '', address: '' });
  const [origin, setOrigin] = useState<CaseOrigin>('department_inspection');
  const [complaintReference, setComplaintReference] = useState('');
  const [complaintReceivedAt, setComplaintReceivedAt] = useState('');
  const [talukaMr, setTalukaMr] = useState('');
  const [documents, setDocuments] = useState<(InspectionDocumentStatus | null)[]>(DOC_CHECKLIST.map(() => null));
  const [pdfs, setPdfs] = useState<(PickedDocument | null)[]>(DOC_CHECKLIST.map(() => null));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanningIndex, setScanningIndex] = useState<number | null>(null);
  const [createdCaseId, setCreatedCaseId] = useState<string | null>(null);
  const [sitePhotos, setSitePhotos] = useState<CapturedSitePhoto[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [capturingSitePhoto, setCapturingSitePhoto] = useState(false);
  const [uploadedIndices, setUploadedIndices] = useState<number[]>([]);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const createdCase = useStore((s) => s.cases.find((caseRecord) => caseRecord.id === createdCaseId));
  const checkedDocuments = documents.filter((status) => status !== null).length;
  const firstNoticeRequired = documents.some((status) => status === 'not_presented');
  const set = (k: keyof typeof f) => (v: string) => setF((current) => ({ ...current, [k]: v }));

  const captureSitePhoto = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(
        bilingual('मोबाइल अ‍ॅप आवश्यक', 'Mobile app required'),
        bilingual('GPS-टॅग केलेले छायाचित्र Android किंवा iOS अ‍ॅपमधून घ्या.', 'Capture GPS-tagged site photos in the Android or iOS app.'),
      );
      return;
    }

    setCapturingSitePhoto(true);
    try {
      const cameraPermission = await ImagePicker.requestCameraPermissionsAsync();
      if (!cameraPermission.granted) {
        Alert.alert(
          bilingual('कॅमेरा परवानगी आवश्यक', 'Camera permission required'),
          cameraPermission.canAskAgain
            ? bilingual('स्थळ छायाचित्र घेण्यासाठी कॅमेरा परवानगी द्या.', 'Allow camera access to capture a site photo.')
            : bilingual('सेटिंग्जमध्ये कॅमेरा परवानगी सुरू करा.', 'Enable camera permission in device settings.'),
        );
        return;
      }

      const locationPermission = await Location.requestForegroundPermissionsAsync();
      if (!locationPermission.granted) {
        Alert.alert(
          bilingual('स्थान परवानगी आवश्यक', 'Location permission required'),
          locationPermission.canAskAgain
            ? bilingual('स्थळ छायाचित्रावर GPS स्थान नोंदवण्यासाठी स्थान परवानगी द्या.', 'Allow foreground location so GPS coordinates can be attached to the site photo.')
            : bilingual('सेटिंग्जमध्ये स्थान परवानगी सुरू करा.', 'Enable foreground location permission in device settings.'),
        );
        return;
      }

      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.72,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('The camera did not return a site photo.');
      const capturedAt = Date.now();

      const compressed = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: 1600 } }],
        { compress: 0.72, format: ImageManipulator.SaveFormat.JPEG },
      );
      setSitePhotos((current) => [...current, {
        captureId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        asset: { ...asset, uri: compressed.uri, mimeType: 'image/jpeg' },
        capturedAt,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy ?? undefined,
      }]);
      setPhotoError('');
    } catch (error) {
      Alert.alert(
        bilingual('स्थळ छायाचित्र जतन करता आले नाही', 'Could not capture site photo'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setCapturingSitePhoto(false);
    }
  };

  const persistSitePhotos = async (caseId: string) => {
    const savedPhotos = await Promise.all(sitePhotos.map(async (photo) => {
      if (photo.saved) return photo.saved;
      const saved = await saveEvidenceFile(
        caseId,
        'site_visit',
        photo.asset,
        photo.capturedAt,
        {
          latitude: photo.latitude,
          longitude: photo.longitude,
          accuracy: photo.accuracy,
        },
      );
      const sitePhoto: SitePhoto = {
        id: saved.id,
        uri: saved.uri,
        fileName: saved.fileName,
        capturedAt: photo.capturedAt,
        latitude: photo.latitude,
        longitude: photo.longitude,
        accuracy: photo.accuracy,
      };
      setSitePhotos((current) => current.map((item) =>
        item.captureId === photo.captureId ? { ...item, saved: sitePhoto } : item,
      ));
      return sitePhoto;
    }));
    await saveSitePhotos(caseId, savedPhotos);
  };

  const choosePdf = async (index: number) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('The document picker returned no file.');
      await readPdfAsset(asset);
      setPdfs((current) => current.map((item, i) => i === index ? asset : item));
    } catch (error) {
      Alert.alert(
        bilingual('PDF निवडता आली नाही', 'Could not select PDF'),
        error instanceof Error ? error.message : String(error),
      );
    }
  };

  const scanPdf = async (index: number) => {
    if (Platform.OS === 'web') {
      Alert.alert(
        bilingual('मोबाइल अ‍ॅप आवश्यक', 'Mobile app required'),
        bilingual('कागदपत्र स्कॅन करण्यासाठी Android किंवा iOS अ‍ॅप वापरा.', 'Use the Android or iOS app to scan a document.'),
      );
      return;
    }

    setScanningIndex(index);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          bilingual('कॅमेरा परवानगी आवश्यक', 'Camera permission required'),
          permission.canAskAgain
            ? bilingual('कागदपत्र स्कॅन करण्यासाठी कॅमेरा वापरण्याची परवानगी द्या.', 'Allow camera access to scan documents.')
            : bilingual('कागदपत्र स्कॅन करण्यासाठी उपकरणाच्या सेटिंग्जमध्ये कॅमेरा परवानगी सुरू करा.', 'Enable camera access in device settings to scan documents.'),
        );
        return;
      }

      const pages: string[] = [];
      while (true) {
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.65,
          base64: true,
        });
        if (result.canceled) {
          if (pages.length === 0) return;
          break;
        }

        const page = result.assets[0];
        if (!page?.base64) throw new Error('The camera did not return a readable page image.');
        pages.push(page.base64);

        const addPage = await new Promise<boolean>((resolve) => {
          Alert.alert(
            bilingual('पुढील पृष्ठ स्कॅन करायचे?', 'Scan another page?'),
            bilingual(`आतापर्यंत ${pages.length} पृष्ठे स्कॅन केली.`, `${pages.length} page(s) scanned so far.`),
            [
              { text: bilingual('पूर्ण झाले', 'Finish'), style: 'cancel', onPress: () => resolve(false) },
              { text: bilingual('पुढील पृष्ठ', 'Add page'), onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) },
          );
        });
        if (!addPage) break;
      }

      const uri = await createScannedInspectionPdf(pages);
      const scannedPdf: PickedDocument = {
        name: 'camera-scan.pdf',
        uri,
        mimeType: 'application/pdf',
      };
      await readPdfAsset(scannedPdf);
      setPdfs((current) => current.map((item, i) => i === index ? scannedPdf : item));
    } catch (error) {
      Alert.alert(
        bilingual('स्कॅन केलेले PDF जतन करता आले नाही', 'Could not save scanned PDF'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setScanningIndex(null);
    }
  };

  const savePdfs = async (caseId: string) => {
    setBusy(true);
    setUploadErrors([]);
    const errors: string[] = [];
    const pending = pdfs.flatMap((asset, index) =>
      asset && documents[index] === 'presented' && !uploadedIndices.includes(index) ? [{ asset, index }] : [],
    );
    for (let position = 0; position < pending.length; position += 1) {
      const { asset, index } = pending[position];
      setUploadProgress(position + 1);
      try {
        const data = await readPdfAsset(asset);
        const { fileName, documentType } = makeInspectionFileName(f.ownerName, index);
        const document: InspectionDocument = backendConfigured
          ? await uploadRemoteInspectionPdf({
              caseId,
              checklistIndex: index,
              fileName,
              originalFileName: asset.name,
              data,
              uri: asset.uri,
            })
          : await saveLocalInspectionPdf(caseId, index, f.ownerName, asset.name, data);
        if (!document.documentType) document.documentType = documentType;
        saveInspectionDocument(caseId, document);
        setUploadedIndices((current) => [...current, index]);
      } catch (error) {
        errors.push(`${DOC_CHECKLIST[index]}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    setBusy(false);
    setUploadProgress(null);
    setUploadErrors(errors);
    if (errors.length) return;
    router.replace(`/case/${caseId}`);
  };

  const submit = async () => {
    if (!writable) {
      Alert.alert(bilingual('फक्त क्षेत्रीय अधिकारी नोंद करू शकतात.', 'Only field officers can create cases.'));
      return;
    }
    if (createdCaseId) {
      if (photoError) {
        setBusy(true);
        try {
          await persistSitePhotos(createdCaseId);
          setPhotoError('');
        } catch (error) {
          setPhotoError(error instanceof Error ? error.message : String(error));
          setBusy(false);
          return;
        }
        setBusy(false);
      }
      if (createdCase?.pendingFirstNotice) return;
      await savePdfs(createdCaseId);
      return;
    }
    if (!f.ownerName.trim() || !f.village.trim() || !f.gatNo.trim()) {
      Alert.alert(
        bilingual('माहिती अपूर्ण आहे', 'Required information is missing'),
        bilingual('मालकाचे नाव, गाव आणि गट/सर्वे क्रमांक आवश्यक आहेत.', 'Owner name, village and Gat/Survey number are required.'),
      );
      return;
    }
    if (documents.some((status) => status === null)) {
      Alert.alert(
        bilingual('पाहणी यादी पूर्ण करा', 'Complete the inspection checklist'),
        bilingual('प्रत्येक कागदपत्राची स्थिती निवडा.', 'Select a status for every checklist item.'),
      );
      return;
    }
    if (firstNoticeRequired && sitePhotos.length === 0) {
      Alert.alert(
        bilingual('स्थळ छायाचित्र आवश्यक', 'Site photo required'),
        bilingual('पहिली नोटीस तयार करण्यासाठी किमान एक GPS-टॅग केलेले स्थळ छायाचित्र घ्या.', 'Capture at least one GPS-tagged site photo before preparing the First Notice.'),
      );
      return;
    }
    const complaintDate = complaintReceivedAt.trim();
    if (origin === 'complaint' && complaintDate) {
      const date = new Date(`${complaintDate}T00:00:00.000Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(complaintDate) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== complaintDate) {
        Alert.alert(
          bilingual('तक्रारीची तारीख तपासा', 'Check complaint date'),
          bilingual('तारीख YYYY-MM-DD या स्वरूपात द्या.', 'Enter the date in YYYY-MM-DD format.'),
        );
        return;
      }
    }
    setBusy(true);
    try {
      const id = await createCase({
        ...f,
        origin,
        ...(origin === 'complaint' ? {
          ...(complaintReference.trim() ? { complaintReference: complaintReference.trim() } : {}),
          ...(complaintDate ? { complaintReceivedAt: complaintDate } : {}),
        } : {}),
      }, {
        inspectedAt: Date.now(),
        documents: documents as InspectionDocumentStatus[],
        note: note.trim(),
      });
      setCreatedCaseId(id);
      if (sitePhotos.length) {
        try {
          await persistSitePhotos(id);
        } catch (error) {
          setPhotoError(error instanceof Error ? error.message : String(error));
          setBusy(false);
          return;
        }
      }
      setBusy(false);
      if (useStore.getState().cases.find((caseRecord) => caseRecord.id === id)?.pendingFirstNotice) return;
      await savePdfs(id);
    } catch (error) {
      setBusy(false);
      Alert.alert(
        bilingual('नोंद जतन झाली नाही', 'Could not save case'),
        error instanceof Error ? error.message : String(error),
      );
    }
  };

  const selectStatus = (index: number, status: InspectionDocumentStatus) => {
    setDocuments((current) => current.map((value, i) => i === index ? status : value));
    if (status !== 'presented') {
      setPdfs((current) => current.map((asset, i) => i === index ? null : asset));
    }
  };

  if (!writable) return <Screen><Card><T>{bilingual('या खात्याला क्षेत्रीय नोंदीची परवानगी नाही.', 'This account does not have permission to record field inspections.')}</T></Card></Screen>;

  if (createdCaseId) {
    return (
      <Screen>
        <Card>
          <H>{createdCase?.pendingFirstNotice
            ? bilingual('पाहणी जतन झाली · पहिली नोटीस बाकी', 'Inspection saved · First Notice pending')
            : bilingual('पाहणी नोंद जतन झाली', 'Inspection saved')}</H>
          <T>{bilingual('प्रकरण क्रमांक', 'Case ID')}: {createdCaseId}</T>
          {busy && <T>{language === 'mr' ? `PDF जतन होत आहे (${uploadProgress ?? 0}/${pdfs.filter(Boolean).length})...` : `Saving PDFs (${uploadProgress ?? 0}/${pdfs.filter(Boolean).length})...`}</T>}
          {!!photoError && <>
            <T>{bilingual('स्थळ छायाचित्रे अपलोड झाली नाहीत.', 'Site photos were not saved to the case.')}</T>
            <T muted>{photoError}</T>
            <Btn label={bilingual('छायाचित्र पुन्हा जतन करा', 'Retry saving site photos')} disabled={busy} onPress={() => void submit()} />
          </>}
          {!busy && uploadErrors.length > 0 && <>
            <T>{bilingual('काही PDF जतन झाल्या नाहीत. पुन्हा प्रयत्न करा किंवा प्रकरण उघडा.', 'Some PDFs could not be saved. Retry or open the case.')}</T>
            {uploadErrors.map((error) => <T key={error} muted>{error}</T>)}
            <Btn label={bilingual('PDF अपलोड पुन्हा प्रयत्न करा', 'Retry PDF upload')} onPress={() => void savePdfs(createdCaseId)} />
          </>}
          {!busy && !photoError && createdCase?.pendingFirstNotice && (
            <FirstNoticeIssueActions
              caseRecord={createdCase}
              onIssued={() => savePdfs(createdCaseId)}
            />
          )}
          {!busy && !photoError && !createdCase?.pendingFirstNotice && uploadErrors.length === 0 && (
            <Btn label={bilingual('प्रकरण उघडा', 'Open case')} kind="ghost" onPress={() => router.replace(`/case/${createdCaseId}`)} />
          )}
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      {localDemoMode && <Card style={{ backgroundColor: '#FFF7E6', borderColor: colors.amber }}>
        <H>{bilingual('स्थानिक डेमो मोड', 'Local demo mode')}</H>
        <T>{bilingual(
          'पाहणी आणि प्रकरणाची माहिती फक्त या उपकरणावर जतन होईल; ती समक्रमित किंवा अॅपद्वारे स्वतंत्रपणे एन्क्रिप्ट केली जाणार नाही.',
          'Inspection and case data stay on this device; they are not synced or separately encrypted by the app.',
        )}</T>
      </Card>}
      <Card>
        <H>{bilingual('स्थळ पाहणी नोंद', 'Site inspection record')}</H>
        <T muted>{bilingual(
          'मालमत्तेची माहिती नोंदवा आणि पहिल्या नोटीसच्या तपासणी यादीतील कागदपत्रे तपासा.',
          'Enter the property details and check each item in the Notice 1 document checklist.',
        )}</T>
        <H>{bilingual('पाहणीचा स्रोत', 'Visit source')}</H>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
          {([
            ['department_inspection', bilingual('विभागीय पाहणी', 'Department inspection')],
            ['complaint', bilingual('तक्रार / Takrar', 'Complaint / Takrar')],
          ] as const).map(([value, label]) => {
            const selected = origin === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setOrigin(value)}
                style={{
                  borderWidth: 1,
                  borderColor: selected ? colors.navy : colors.line,
                  backgroundColor: selected ? colors.navy : '#fff',
                  borderRadius: 6,
                  paddingVertical: 8,
                  paddingHorizontal: 10,
                }}
              >
                <T style={{ color: selected ? '#fff' : colors.navy, fontSize: 12 }}>{label}</T>
              </Pressable>
            );
          })}
        </View>
        {origin === 'complaint' && <>
          <Field
            label={bilingual('तक्रार / Takrar संदर्भ क्रमांक (असल्यास)', 'Complaint / Takrar reference (if available)')}
            value={complaintReference}
            onChangeText={setComplaintReference}
            maxLength={100}
          />
          <Field
            label={bilingual('तक्रार प्राप्त तारीख (YYYY-MM-DD, ऐच्छिक)', 'Complaint received date (YYYY-MM-DD, optional)')}
            value={complaintReceivedAt}
            onChangeText={setComplaintReceivedAt}
            placeholder="YYYY-MM-DD"
            maxLength={10}
          />
        </>}
        <Field label={bilingual('मालक / धारकाचे नाव *', 'Owner / holder name *')} value={f.ownerName} onChangeText={set('ownerName')} />
        <Field label={bilingual('मोबाइल क्रमांक', 'Mobile number')} value={f.mobile} onChangeText={set('mobile')} keyboardType="phone-pad" />
        <VillagePicker
          value={f.village}
          onSelect={(village) => {
            setTalukaMr(village.talukaMr);
            setF((current) => ({
              ...current,
              village: village.nameEn,
              taluka: village.talukaEn,
            }));
          }}
        />
        <Field label={bilingual('मौजे क्रमांक (असल्यास)', 'Mauje number (if available)')} value={f.maujeNumber} onChangeText={set('maujeNumber')} keyboardType="number-pad" maxLength={30} />
        <Field label={bilingual('तालुका', 'Taluka')} value={language === 'mr' ? talukaMr : f.taluka} editable={false} />
        <Field label={bilingual('जिल्हा', 'District')} value={f.district} onChangeText={set('district')} />
        <Field label={bilingual('गट / सर्वे / CTS क्रमांक *', 'Gat / Survey / CTS number *')} value={f.gatNo} onChangeText={set('gatNo')} />
        <Field label={bilingual('पत्ता / जवळची खूण', 'Address / landmark')} value={f.address} onChangeText={set('address')} multiline />
        <Field label={bilingual('अधिकाऱ्याची नोंद', 'Officer remarks')} value={note} onChangeText={setNote} multiline maxLength={500} />
      </Card>

      <Card>
        <H>{bilingual('स्थळ छायाचित्रे आणि GPS', 'Site photos and GPS')}</H>
        <T muted>{bilingual(
          'छायाचित्र घेताना वर्तमान स्थान आणि वेळ जोडली जाईल. पहिली नोटीस जारी करण्यासाठी किमान एक छायाचित्र आवश्यक आहे.',
          'The current location and capture time are attached to each photo. At least one photo is required to issue the First Notice.',
        )}</T>
        <Btn
          label={capturingSitePhoto
            ? bilingual('कॅमेरा उघडत आहे...', 'Opening camera...')
            : bilingual('स्थळ छायाचित्र घ्या', 'Capture site photo')}
          disabled={busy || capturingSitePhoto || scanningIndex !== null}
          onPress={() => void captureSitePhoto()}
        />
        {sitePhotos.map((photo) => (
          <View key={photo.captureId} style={{ gap: 6, position: 'relative' }}>
            <Image
              source={{ uri: photo.saved?.uri ?? photo.asset.uri }}
              resizeMode="cover"
              style={{ width: '100%', height: 210, borderRadius: 8, backgroundColor: '#E5E7EB' }}
            />
            <View style={{ position: 'absolute', left: 8, right: 8, bottom: 8, padding: 7, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.72)' }}>
              <T style={{ color: '#fff', fontSize: 11 }}>
                {`${photo.latitude.toFixed(6)}, ${photo.longitude.toFixed(6)} · ${new Date(photo.capturedAt).toLocaleString(language === 'mr' ? 'mr-IN' : 'en-IN')}`}
              </T>
              {photo.accuracy !== undefined && <T style={{ color: '#fff', fontSize: 10 }}>
                {bilingual('अचूकता', 'Accuracy')}: ±{Math.round(photo.accuracy)} m
              </T>}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={bilingual('छायाचित्र काढून टाका', 'Remove photo')}
              onPress={() => setSitePhotos((current) => current.filter((item) => item.captureId !== photo.captureId))}
              style={{ alignSelf: 'flex-end', paddingVertical: 5, paddingHorizontal: 10 }}
            >
              <T style={{ color: colors.red }}>{bilingual('काढून टाका', 'Remove')}</T>
            </Pressable>
          </View>
        ))}
        {!!photoError && <T style={{ color: colors.red }}>{photoError}</T>}
      </Card>

      <Card>
        <H>{bilingual('कागदपत्र पडताळणी व PDF', 'Document verification and PDF')}</H>
        <T bold>{checkedDocuments} / {DOC_CHECKLIST.length} {bilingual('कागदपत्रे तपासली', 'items checked')}</T>
        <T muted>{bilingual(
          'उपलब्ध कागदपत्रासाठी PDF जोडणे ऐच्छिक आहे. उपलब्ध नसलेले लागू कागदपत्र असल्यास नोटीस 1 जारी होईल.',
          'Attaching a PDF for an available document is optional. Notice 1 is issued if any applicable document is not available.',
        )}</T>
        {DOC_CHECKLIST.map((item, index) => {
          const statusOptions: [InspectionDocumentStatus, string][] = [
            ['presented', bilingual('उपलब्ध', 'Available')],
            ['not_presented', bilingual('उपलब्ध नाही', 'Not available')],
            ['not_applicable', bilingual('लागू नाही', 'Not applicable')],
          ];
          const fileName = pdfs[index] ? makeInspectionFileName(f.ownerName, index).fileName : '';
          return (
            <View key={item} style={{ gap: 7, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <T bold>{index + 1}. {language === 'mr' ? DOC_CHECKLIST_MR[index] : item}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {statusOptions.map(([status, label]) => {
                  const selected = documents[index] === status;
                  return (
                    <Pressable
                      key={status}
                      accessibilityRole="radio"
                      accessibilityLabel={`${language === 'mr' ? DOC_CHECKLIST_MR[index] : item}: ${label}`}
                      accessibilityState={{ selected }}
                      onPress={() => selectStatus(index, status)}
                      style={{
                        borderWidth: 1,
                        borderColor: selected ? colors.navy : colors.line,
                        backgroundColor: selected ? colors.navy : '#fff',
                        borderRadius: 5,
                        paddingVertical: 7,
                        paddingHorizontal: 10,
                      }}
                    >
                      <T style={{ color: selected ? '#fff' : colors.navy, fontSize: 12 }}>{label}</T>
                    </Pressable>
                  );
                })}
              </View>
              {documents[index] === 'presented' && (
                <>
                  <Btn
                    label={pdfs[index] ? bilingual('PDF बदला', 'Replace PDF') : bilingual('PDF जोडा', 'Attach PDF')}
                    kind="ghost"
                    disabled={busy || scanningIndex !== null}
                    onPress={() => void choosePdf(index)}
                  />
                  <Btn
                    label={scanningIndex === index
                      ? bilingual('पृष्ठ स्कॅन होत आहे...', 'Scanning pages...')
                      : bilingual('कॅमेऱ्यातून स्कॅन करा', 'Scan with camera')}
                    kind="ghost"
                    disabled={busy || scanningIndex !== null}
                    onPress={() => void scanPdf(index)}
                  />
                  {pdfs[index] && <T muted>{fileName} · {pdfs[index].name}</T>}
                </>
              )}
            </View>
          );
        })}
        <Btn
          label={busy
            ? bilingual('नोंद जतन होत आहे...', 'Saving inspection...')
            : firstNoticeRequired
              ? bilingual('पाहणी जतन करा आणि पहिली नोटीस तयार करा', 'Save inspection and prepare First Notice')
              : bilingual('पाहणी जतन करा आणि पुढे जा', 'Save inspection and continue')}
          disabled={busy || scanningIndex !== null}
          onPress={() => void submit()}
        />
      </Card>
    </Screen>
  );
}
