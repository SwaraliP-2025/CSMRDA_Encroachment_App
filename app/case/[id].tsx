import React, { useState } from 'react';
import { Alert, Image, Pressable, Switch, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Btn, Card, Field, H, Pill, Screen, T, bilingual } from '../../src/ui';
import { colors } from '../../src/theme';
import { useNow, useStore } from '../../src/store';
import { ComplianceForm } from '../../src/ComplianceForm';
import { MediaEvidenceSection } from '../../src/MediaEvidenceSection';
import { NoticeDocumentActions } from '../../src/NoticeDocumentActions';
import { FirstNoticeIssueActions } from '../../src/FirstNoticeIssueActions';
import { NoticeExpiryReview } from '../../src/NoticeExpiryReview';
import { currentNotice, DOC_CHECKLIST, DOC_CHECKLIST_MR, fmtDate, fmtRemaining, formatTimelineText, NOTICE_NAME, NOTICE_PERIOD_LABEL } from '../../src/rules';
import { Case, SitePhoto } from '../../src/types';
import { canWrite, useAuthStore } from '../../src/auth';
import { useLanguageStore } from '../../src/i18n';
import { InspectionDocuments } from '../../src/InspectionDocuments';
import { VILLAGES, villageDisplayName } from '../../src/villages';
import { backendConfigured } from '../../src/backend';
import { DocumentPreviewModal, PreviewDocument } from '../../src/DocumentPreviewModal';

function Khulasa({ c, now }: { c: Case; now: number }) {
  const language = useLanguageStore((s) => s.language);
  const record = useStore((s) => s.recordKhulasa);
  const [docs, setDocs] = useState<boolean[]>(c.khulasa?.docs ?? DOC_CHECKLIST.map(() => false));
  const [tippani, setTippani] = useState(c.khulasa?.tippani ?? '');
  const firstNotice = c.notices.find((notice) => notice.no === 1);
  const expired = !firstNotice || now >= firstNotice.dueAt;
  const shortfallIndices = DOC_CHECKLIST.flatMap((_, index) =>
    !c.inspection || c.inspection.documents[index] === 'not_presented' ? [index] : [],
  );
  return (
    <Card>
      <H>{bilingual('खुलासा पडताळणी', 'Khulasa verification')}</H>
      <T muted>{bilingual(
        'पहिली नोटीस जारी झाल्यापासून 10 दिवसांत मालकाने सादर केलेल्या उणीव कागदपत्रांवर खूण करा.',
        'Tick the shortfall documents submitted by the owner within 10 days of the first notice being issued.',
      )}</T>
      {firstNotice && <T muted>{bilingual('सादरीकरणाची अंतिम तारीख', 'Submission deadline')}: {fmtDate(firstNotice.dueAt)} · {fmtRemaining(firstNotice.dueAt, now)}</T>}
      {expired && <T style={{ color: colors.red }}>{bilingual('10 दिवसांची मुदत संपली; आता कागदपत्रांचा प्रतिसाद नोंदवता येणार नाही.', 'The 10-day period has expired; document submissions can no longer be recorded.')}</T>}
      {shortfallIndices.map((i) => (
        <View key={DOC_CHECKLIST[i]} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Switch
            accessibilityLabel={language === 'mr' ? DOC_CHECKLIST_MR[i] : DOC_CHECKLIST[i]}
            value={docs[i]}
            onValueChange={(v) => setDocs(docs.map((x, j) => (j === i ? v : x)))}
            trackColor={{ true: colors.green }}
            disabled={expired}
          />
          <T style={{ flex: 1 }}>{i + 1}. {language === 'mr' ? DOC_CHECKLIST_MR[i] : DOC_CHECKLIST[i]}</T>
        </View>
      ))}
      <Field label={bilingual('टिप्पणी (अधिकाऱ्याची नोंद)', "Tippani (officer's note)")} value={tippani} onChangeText={setTippani} multiline editable={!expired} placeholder={bilingual('उदा. मंजूर आराखडा सादर; बांधकाम अधिकृत', 'e.g. Plan sanction found; authorised')} />
      <Btn disabled={expired} label={bilingual('समर्थनीय: अधिकृत, प्रकरण निकाली काढा', 'Justified: authorised, close case')} onPress={() => Alert.alert(record(c.id, docs, 'justified', tippani).msg)} />
      <Btn disabled={expired} label={bilingual('असमर्थनीय: प्रकरण सुरू ठेवा', 'Not justified: keep case open')} kind="ghost" onPress={() => Alert.alert(record(c.id, docs, 'not_justified', tippani).msg)} />
      {c.khulasa && <T muted>{bilingual('मागील निर्णय', 'Last verdict')}: {c.khulasa.verdict === 'justified' ? bilingual('अधिकृत', 'Authorised') : bilingual('असमर्थनीय', 'Not justified')} ({c.khulasa.docs.filter(Boolean).length}/12)</T>}
    </Card>
  );
}

function Panchnama({ c, expired }: { c: Case; expired: boolean }) {
  useLanguageStore((s) => s.language);
  const start = useStore((s) => s.startPanchnama);
  const recordAction = useStore((s) => s.recordAction);
  const review = c.noticeReviews?.[3];
  const [note, setNote] = useState('');
  if (c.status === 'panchnama') {
    return (
      <Card>
        <H>{bilingual('पंचनाम्यानंतरची कारवाई', 'Action after panchnama')}</H>
        <T muted>{bilingual('पंचनामा नोंदवला', 'Panchnama recorded')} {fmtDate(c.panchnama!.at)}: {c.panchnama!.note || bilingual('नोंद नाही', 'no note')}</T>
        <Field label={bilingual('केलेली कारवाई (उदा. पाडकाम)', 'Action taken (e.g. demolition)')} value={note} onChangeText={setNote} multiline />
        <Btn label={bilingual('कारवाई नोंदवा आणि प्रकरण निकाली काढा', 'Record action and close case')} onPress={() => recordAction(c.id, note)} />
      </Card>
    );
  }
  return (
    <Card>
      <H>{bilingual('पंचनामा', 'Panchnama')}</H>
      <T muted>{bilingual(
        'नोटीस 3 ची (24 तासांची) मुदत संपल्यानंतर आणि अनुपालन तपासणीत उल्लंघन कायम असल्याची नोंद झाल्यानंतर उपलब्ध.',
        'Available after Notice 3 expires and the compliance review records that the violation remains.',
      )}</T>
      <Field label={bilingual('पंचनामा नोंद', 'Panchnama note')} value={note} onChangeText={setNote} multiline />
      <Btn label={bilingual('पंचनामा नोंदवा', 'Record panchnama')} disabled={!expired || review?.complied !== false} onPress={() => {
        void start(c.id, note)
          .then((result) => Alert.alert(result.msg))
          .catch((error: unknown) => Alert.alert(bilingual('पंचनामा जतन झाले नाही', 'Panchnama was not saved'), error instanceof Error ? error.message : String(error)));
      }} />
    </Card>
  );
}

export default function CaseScreen() {
  const language = useLanguageStore((s) => s.language);
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useStore((s) => s.cases.find((x) => x.id === id));
  const issueNext = useStore((s) => s.issueNext);
  const role = useAuthStore((s) => s.role);
  const writable = canWrite(role) && !(backendConfigured && c?.isDemo);
  const now = useNow();
  const [previewDoc, setPreviewDoc] = useState<PreviewDocument | null>(null);
  if (!c) return <Screen><T>{bilingual('प्रकरण आढळले नाही.', 'Case not found.')}</T></Screen>;

  const openSitePhoto = (photo: SitePhoto, index: number) => {
    if (!photo.uri) {
      Alert.alert(
        bilingual('छायाचित्र उपलब्ध नाही', 'Photo unavailable'),
        bilingual('हे छायाचित्र या उपकरणावर उपलब्ध नाही.', 'This photo is not available on this device.'),
      );
      return;
    }
    setPreviewDoc({
      title: `${bilingual('स्थळ छायाचित्र', 'Site photo')} ${index + 1}`,
      subtitle: `${c.uniqueId} · ${c.ownerName}`,
      kind: 'image',
      uri: photo.uri,
      mimeType: 'image/jpeg',
      fileName: photo.fileName,
      details: [
        { label: bilingual('फाइल नाव', 'File name'), value: photo.fileName },
        { label: bilingual('वेळ', 'Captured'), value: fmtDate(photo.capturedAt) },
        { label: bilingual('GPS स्थान', 'GPS'), value: `${photo.latitude.toFixed(6)}, ${photo.longitude.toFixed(6)}` },
        ...(photo.accuracy !== undefined
          ? [{ label: bilingual('अचूकता', 'Accuracy'), value: `±${Math.round(photo.accuracy)} m` }]
          : []),
        { label: bilingual('गाव / गट', 'Village / Gat'), value: `${villageName} · ${c.gatNo}` },
      ],
    });
  };

  const cur = currentNotice(c);
  const expired = c.status === 'open' && !!cur && now >= cur.dueAt;
  const currentReview = cur ? c.noticeReviews?.[cur.no] : undefined;
  const village = VILLAGES.find((item) => item.nameEn === c.village || item.nameMr === c.village);
  const villageName = villageDisplayName(c.village, language);
  const talukaName = language === 'mr' ? village?.talukaMr ?? c.taluka : village?.talukaEn ?? c.taluka;
  const n2Action = c.compliance[2]?.citizenAction;
  const n2ActionLabel = n2Action === 'regularisation_request'
    ? bilingual('नियमितीकरण / गुंठेवारी अर्ज', 'Regularisation / Gunthewari request')
    : n2Action === 'removed_or_rectified'
      ? bilingual('काढले / दुरुस्त केले', 'Removed / rectified')
      : n2Action === 'other'
        ? bilingual('इतर कारवाई', 'Other action')
        : n2Action === 'none'
          ? bilingual('कारवाई / प्रतिसाद नाही', 'No action / response')
          : c.compliance[2]?.complied ? bilingual('अनुपालन झाले', 'Complied') : bilingual('कारवाई नोंदवलेली नाही', 'No action recorded');

  return (
    <Screen>
      <Card>
        <T bold style={{ fontSize: 18 }}>{c.ownerName}</T>
        <T muted>{c.uniqueId} · {villageName}{c.maujeNumber ? ` · ${bilingual('मौजे क्र.', 'Mauje No.')} ${c.maujeNumber}` : ''}{talukaName ? ` · ${talukaName} ${language === 'mr' ? 'तालुका' : 'taluka'}` : ''} · {bilingual('गट', 'Gat')} {c.gatNo}</T>
        {!!c.address && <T muted>{c.address}</T>}
        <T>{bilingual('पाहणीचा स्रोत', 'Visit source')}: {c.origin === 'complaint'
          ? bilingual('तक्रार / Takrar', 'Complaint / Takrar')
          : bilingual('विभागीय पाहणी', 'Department inspection')}</T>
        {c.origin === 'complaint' && <>
          {!!c.complaintReference && <T>{bilingual('तक्रार संदर्भ', 'Complaint reference')}: {c.complaintReference}</T>}
          {!!c.complaintReceivedAt && <T>{bilingual('तक्रार प्राप्त तारीख', 'Complaint received')}: {c.complaintReceivedAt}</T>}
        </>}
        {c.status === 'no_notice' ? (
          <>
            <Pill label={bilingual('नोटीस आवश्यक नाही', 'No notice required')} color={colors.green} />
              <T>{bilingual('स्थळ पाहणीत आवश्यक कागदपत्रांची खात्री झाली.', 'Site inspection confirmed the required documents.')}</T>
              <T muted>{bilingual('पाहणी नोंद', 'Inspection recorded')} {c.inspection ? fmtDate(c.inspection.inspectedAt) : fmtDate(c.createdAt)}</T>
          </>
        ) : c.status === 'closed' ? (
          <>
            <Pill label={bilingual('निकाली', 'Closed')} color={colors.green} />
            <T>{bilingual('कारण', 'Reason')}: {c.closure?.reason === 'authorized'
              ? bilingual('अधिकृत', 'Authorised')
              : c.closure?.reason === 'complied'
                ? bilingual('अनुपालन झाले', 'Complied')
                : c.closure?.reason === 'regularized'
                  ? bilingual('नियमितीकरण', 'Regularised')
                  : c.closure?.reason === 'action_taken'
                    ? bilingual('कारवाई केली', 'Action taken')
                    : c.closure?.reason === 'documents_verified'
                      ? bilingual('कागदपत्रे पडताळली', 'Documents verified')
                      : '-'}</T>
            <T muted>{bilingual('टिप्पणी', 'Tippani')}: {c.closure?.tippani || '-'}</T>
          </>
        ) : c.status === 'panchnama' ? (
          <Pill label={bilingual('पंचनामा स्थिती', 'Panchnama stage')} color={colors.amber} />
        ) : cur ? (
          <>
            <Pill label={`${NOTICE_NAME[cur.no][language]} · ${fmtRemaining(cur.dueAt, now)}`} color={expired ? colors.red : colors.blue} />
            <T>{bilingual('जावक क्रमांक', 'Outward no.')}: {cur.outwardNo ?? bilingual('नियुक्त नाही', 'Not assigned')}</T>
            <T muted>{bilingual('दिलेली मुदत', 'Time given')}: {NOTICE_PERIOD_LABEL[cur.no][language]} · {bilingual('अंतिम तारीख', 'Due')} {fmtDate(cur.dueAt)}</T>
          </>
        ) : c.pendingFirstNotice
          ? <Pill label={bilingual('पहिली नोटीस तयार करणे बाकी', 'First Notice soft copy pending')} color={colors.amber} />
          : <T>{bilingual('नोटीस जारी केलेली नाही.', 'No notice has been issued.')}</T>}
      </Card>
      {!writable && <Card><T>{bilingual('केवळ वाचन दृश्य — या खात्यातून प्रकरण संपादित करता येत नाही.', 'Read-only view — this account cannot edit case records.')}</T></Card>}

      {writable && c.pendingFirstNotice && (
        <Card>
          <H>{bilingual('पहिली नोटीस', 'First Notice')}</H>
          <T muted>{bilingual(
            'नोटीसचा PDF आणि स्थळ छायाचित्रे जतन झाल्यावरच नोटीस नोंदवली जाईल.',
            'The notice is recorded only after its PDF and site photos are saved.',
          )}</T>
          <FirstNoticeIssueActions caseRecord={c} />
        </Card>
      )}
      {writable && expired && cur && <NoticeExpiryReview caseRecord={c} noticeNo={cur.no} />}

      {c.inspection && (
        <Card>
          <H>{bilingual('स्थळ पाहणी तपासणी यादी', 'Site inspection checklist')}</H>
          <T muted>{bilingual('नोंदवले', 'Recorded')} {fmtDate(c.inspection.inspectedAt)}</T>
          {DOC_CHECKLIST.map((document, index) => {
            const status = c.inspection?.documents[index];
            const translatedStatus = status === 'presented' ? bilingual('उपलब्ध', 'Available') : status === 'not_presented' ? bilingual('उपलब्ध नाही', 'Not available') : bilingual('लागू नाही', 'Not applicable');
            return <T key={document}>{index + 1}. {language === 'mr' ? DOC_CHECKLIST_MR[index] : document} — {translatedStatus}</T>;
          })}
          {!!c.inspection.note && <T muted>{bilingual('पाहणी नोंद', 'Inspection note')}: {c.inspection.note}</T>}
          {c.latitude !== undefined && c.longitude !== undefined && (
            <T muted>{bilingual('स्थळ GPS', 'Site GPS')}: {c.latitude.toFixed(6)}, {c.longitude.toFixed(6)}</T>
          )}
        </Card>
      )}
      {c.inspection && <InspectionDocuments caseRecord={c} />}
      {!!c.inspection?.sitePhotos?.length && (
        <Card>
          <H>{bilingual('स्थळ पाहणी छायाचित्रे', 'Site inspection photos')}</H>
          <View style={{ gap: 10 }}>
            {c.inspection.sitePhotos.map((photo, index) => (
              <View key={photo.id} style={{ gap: 6, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}>
                {!!photo.uri && (
                  <Pressable onPress={() => openSitePhoto(photo, index)}>
                    <Image
                      source={{ uri: photo.uri }}
                      resizeMode="cover"
                      style={{ width: '100%', height: 190, borderRadius: 6, backgroundColor: '#E5E7EB' }}
                    />
                  </Pressable>
                )}
                <T muted style={{ fontSize: 13 }}>
                  {photo.fileName} · {fmtDate(photo.capturedAt)}
                </T>
                <T muted style={{ fontSize: 13 }}>
                  GPS: {photo.latitude.toFixed(6)}, {photo.longitude.toFixed(6)}
                  {photo.accuracy !== undefined ? ` (±${Math.round(photo.accuracy)} m)` : ''}
                </T>
                <Btn
                  kind="ghost"
                  label={bilingual('अ‍ॅपमध्ये पूर्वावलोकन पहा', 'Preview in app')}
                  onPress={() => openSitePhoto(photo, index)}
                />
              </View>
            ))}
          </View>
        </Card>
      )}

      {c.compliance[2] && (!writable || cur?.no !== 2) && (
        <Card>
          <H>{bilingual('नोटीस 2 प्रतिसाद आणि नगररचना विभाग नोंद', 'Notice 2 response and Town Planning record')}</H>
          <T>{bilingual('नागरिकाची कारवाई', 'Citizen action')}: {n2ActionLabel}</T>
          <T muted>{bilingual('नोंदवले', 'Recorded')} {fmtDate(c.compliance[2].checkedAt)}</T>
          {c.compliance[2].townPlanningStatus && c.compliance[2].townPlanningStatus !== 'not_referred' && (
            <T>{bilingual('नगररचना विभाग स्थिती', 'Town Planning status')}: {c.compliance[2].townPlanningStatus === 'approved'
              ? bilingual('मंजूर', 'Approved')
              : c.compliance[2].townPlanningStatus === 'rejected'
                ? bilingual('नामंजूर', 'Rejected')
                : bilingual('प्रलंबित', 'Pending')}</T>
          )}
          {!!c.compliance[2].townPlanningNote && <T muted>{bilingual('नगररचना विभाग नोंद', 'Town Planning note')}: {c.compliance[2].townPlanningNote}</T>}
          {!!c.compliance[2].tippani && <T muted>{bilingual('अधिकाऱ्याची नोंद', 'Officer note')}: {c.compliance[2].tippani}</T>}
        </Card>
      )}
      {!writable && c.khulasa && (
        <Card>
          <H>{bilingual('खुलासा निर्णय', 'Khulasa decision')}</H>
          <T>{bilingual('निर्णय', 'Verdict')}: {c.khulasa.verdict === 'justified' ? bilingual('समर्थनीय', 'Justified') : bilingual('असमर्थनीय', 'Not justified')}</T>
          {!!c.khulasa.tippani && <T>{bilingual('अधिकाऱ्याची नोंद', 'Officer note')}: {c.khulasa.tippani}</T>}
        </Card>
      )}
      {!writable && c.panchnama && (
        <Card>
          <H>{bilingual('पंचनामा नोंद', 'Panchnama record')}</H>
          <T>{fmtDate(c.panchnama.at)}</T>
          {!!c.panchnama.note && <T>{c.panchnama.note}</T>}
        </Card>
      )}

      {writable && expired && cur && cur.no < 3 && (
        <Card style={{ backgroundColor: '#FDECEA', borderColor: colors.red }}>
          <T bold style={{ color: colors.red }}>{language === 'mr'
            ? `नोटीस ${cur.no} ची मुदत संपली. तपासणी नोंदवल्यानंतरच नोटीस ${cur.no + 1} जारी करा.`
            : `Notice ${cur.no} expired. Record the compliance review before issuing Notice ${cur.no + 1}.`}</T>
          <Btn disabled={currentReview?.complied !== false} label={language === 'mr'
            ? `नोटीस ${cur.no + 1} जारी करा (${NOTICE_PERIOD_LABEL[(cur.no + 1) as 2 | 3].mr})`
            : `Issue Notice ${cur.no + 1} (${NOTICE_PERIOD_LABEL[(cur.no + 1) as 2 | 3].en})`} onPress={() => {
              void issueNext(c.id)
                .then((result) => Alert.alert(result.msg))
                .catch((error: unknown) => Alert.alert(bilingual('नोटीस जारी झाली नाही', 'Notice was not issued'), error instanceof Error ? error.message : String(error)));
            }} />
        </Card>
      )}

      {writable && c.status === 'open' && cur?.no === 1 && <Khulasa c={c} now={now} />}
      {writable && c.status === 'open' && cur?.no === 2 && <Card><H>{bilingual('नोटीस 2 प्रतिसाद आणि नगररचना विभाग', 'Notice 2 response and Town Planning')}</H><ComplianceForm c={c} noticeNo={2} /></Card>}
      {writable && c.status === 'open' && cur?.no === 3 && <Card><H>{bilingual('नोटीस 3 अनुपालन', 'Notice 3 compliance')}</H><ComplianceForm c={c} noticeNo={3} /></Card>}
      {writable && (c.status === 'panchnama' || (c.status === 'open' && cur?.no === 3)) && <Panchnama c={c} expired={expired} />}
      <MediaEvidenceSection
        caseId={c.id}
        evidence={c.evidence ?? []}
        allowPanchnamaEvidence={c.status === 'panchnama'}
        allowDemolitionEvidence={c.status === 'panchnama' || c.closure?.reason === 'action_taken'}
        canCapture={writable}
      />

      <H>{bilingual('नोटिसा', 'Notices')}</H>
      {!c.notices.length && <T muted>{bilingual('या पाहणीसाठी नोटीस जारी केली नाही.', 'No notice was issued for this inspection.')}</T>}
      {c.notices.map((n) => (
        <Card key={`${c.id}-${n.no}`}>
          <T bold>{NOTICE_NAME[n.no][language]}</T>
          {!!n.noticeId && <T>{bilingual('नोटीस ID', 'Notice ID')}: {n.noticeId}</T>}
          <T>{bilingual('जावक क्रमांक', 'Outward no.')}: {n.outwardNo ?? bilingual('नियुक्त नाही', 'Not assigned')}</T>
          <T muted>{bilingual('जारी', 'Issued')} {fmtDate(n.issuedAt)} · {bilingual('अंतिम तारीख', 'Due')} {fmtDate(n.dueAt)}</T>
          {(writable || !!n.documentUri || !!n.storagePath) && (
            <NoticeDocumentActions caseRecord={c} notice={n} readOnly={!writable} />
          )}
        </Card>
      ))}

      <H>{bilingual('घटनाक्रम', 'Timeline')}</H>
      <Card>
        {[...c.log].reverse().map((l, i) => (
          <T key={i} muted>{fmtDate(l.at)}: {formatTimelineText(l.text, language)}</T>
        ))}
      </Card>
      <DocumentPreviewModal document={previewDoc} onClose={() => setPreviewDoc(null)} />
    </Screen>
  );
}
