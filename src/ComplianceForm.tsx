import React, { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Case } from './types';
import { useStore } from './store';
import { Btn, Field, T, bilingual } from './ui';
import { colors } from './theme';
import { useLanguageStore } from './i18n';

export function ComplianceForm({ c, noticeNo }: { c: Case; noticeNo: 2 | 3 }) {
  const language = useLanguageStore((s) => s.language);
  const mark = useStore((s) => s.markCompliance);
  const prev = c.compliance[noticeNo];
  const [complied, setComplied] = useState(prev?.complied ?? false);
  const [tippani, setTippani] = useState(prev?.tippani ?? '');
  const [siteVerified, setSiteVerified] = useState(prev?.siteVerified ?? false);
  const [citizenAction, setCitizenAction] = useState<'none' | 'regularisation_request' | 'removed_or_rectified' | 'other'>(prev?.citizenAction ?? 'none');
  const [townPlanningStatus, setTownPlanningStatus] = useState<'pending' | 'approved' | 'rejected'>(
    prev?.townPlanningStatus === 'approved' || prev?.townPlanningStatus === 'rejected' ? prev.townPlanningStatus : 'pending',
  );
  const [townPlanningNote, setTownPlanningNote] = useState(prev?.townPlanningNote ?? '');

  const save = () => {
    if (noticeNo === 3) {
      mark(c.id, noticeNo, complied, tippani);
      return;
    }

    const resolved = (citizenAction === 'removed_or_rectified' && siteVerified) ||
      (citizenAction === 'regularisation_request' && townPlanningStatus === 'approved');
    mark(c.id, 2, resolved, tippani, {
      siteVerified,
      citizenAction,
      townPlanningStatus: citizenAction === 'regularisation_request' ? townPlanningStatus : 'not_referred',
      townPlanningNote: citizenAction === 'regularisation_request' ? townPlanningNote : '',
    });
  };

  const actionOptions = [
    ['none', bilingual('कारवाई / प्रतिसाद नाही', 'No action / response')],
    ['regularisation_request', bilingual('नियमितीकरण / गुंठेवारी अर्ज', 'Regularisation / Gunthewari request')],
    ['removed_or_rectified', bilingual('काढले / दुरुस्त केले', 'Removed / rectified')],
    ['other', bilingual('इतर कारवाई', 'Other action')],
  ] as const;

  return (
    <View style={{ gap: 10 }}>
      <T muted>
        {noticeNo === 2
          ? language === 'mr'
            ? '7 दिवसांच्या मुदतीत नागरिकाचा प्रतिसाद नोंदवा. नियमितीकरण / गुंठेवारी अर्ज नगररचना विभागाकडे पुनरावलोकनासाठी नोंदवता येतो; पुनरावलोकन सुरू असतानाही 7 दिवसांची मुदत लागू राहते.'
            : 'Record the citizen’s response during the 7-day period. A regularisation / Gunthewari request can be marked for Town Planning review; the 7-day deadline continues while it is reviewed.'
          : bilingual('24 तासांत मालकाने बांधकाम काढावे किंवा नियमितीकरणाचा पुरावा द्यावा.', 'Within 24 hours the owner must remove the construction or show regularisation.')}
      </T>
      {noticeNo === 2 ? (
        <>
          <T bold>{bilingual('नागरिकाचा प्रतिसाद / कारवाई', 'Citizen response / action')}</T>
          <View style={{ gap: 6 }}>
            {actionOptions.map(([value, label]) => {
              const selected = citizenAction === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => setCitizenAction(value)}
                  style={{ borderWidth: 1, borderColor: selected ? colors.navy : colors.line, backgroundColor: selected ? colors.navy : '#fff', borderRadius: 6, padding: 9 }}
                >
                  <T style={{ color: selected ? '#fff' : colors.navy }}>{label}</T>
                </Pressable>
              );
            })}
          </View>
          {citizenAction === 'regularisation_request' && (
            <>
              <T muted>{bilingual('विभागाची स्थिती या उपकरणावर नोंदवली जाते; हा नमुना नगररचना विभागाकडे संदर्भ पाठवत नाही.', 'Department status is recorded on this device; this prototype does not send a referral to Town Planning.')}</T>
              <T bold>{bilingual('नगररचना विभाग पुनरावलोकन स्थिती', 'Town Planning review status')}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {([
                  ['pending', bilingual('प्रलंबित', 'Pending')],
                  ['approved', bilingual('मंजूर', 'Approved')],
                  ['rejected', bilingual('नामंजूर', 'Rejected')],
                ] as const).map(([value, label]) => {
                  const selected = townPlanningStatus === value;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => setTownPlanningStatus(value)}
                      style={{ borderWidth: 1, borderColor: selected ? colors.navy : colors.line, backgroundColor: selected ? colors.navy : '#fff', borderRadius: 6, paddingVertical: 7, paddingHorizontal: 10 }}
                    >
                      <T style={{ color: selected ? '#fff' : colors.navy }}>{label}</T>
                    </Pressable>
                  );
                })}
              </View>
              <Field label={bilingual('नगररचना विभाग नोंद / संदर्भ', 'Town Planning note / reference')} value={townPlanningNote} onChangeText={setTownPlanningNote} multiline />
            </>
          )}
          {citizenAction === 'removed_or_rectified' && (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <T bold style={{ flex: 1 }}>{bilingual('स्थळी तपासून बांधकाम काढले / दुरुस्त केले असल्याची खात्री झाली का?', 'Did the site check confirm removal / rectification?')}</T>
                <Switch value={siteVerified} onValueChange={setSiteVerified} trackColor={{ true: colors.green }} />
              </View>
              <T muted>{siteVerified
                ? bilingual('पडताळणीसह जतन केल्यावर प्रकरण अनुपालन म्हणून निकाली निघेल.', 'Saving the verified result closes the case as complied.')
                : bilingual('मालकाचा प्रतिसाद एकट्याने प्रकरण बंद करणार नाही.', 'The owner’s response alone will not close the case.')}</T>
            </>
          )}
          {citizenAction === 'regularisation_request' && townPlanningStatus === 'approved' && <T muted>{bilingual('नगररचना विभागाचा मंजूर निर्णय जतन केल्यावर प्रकरण नियमितीकरण म्हणून निकाली निघेल.', 'Saving an approved Town Planning decision closes the case as regularised.')}</T>}
          <Field label={bilingual('अधिकाऱ्याची नोंद / नागरिकाच्या कारवाईचा तपशील', 'Officer note / citizen action details')} value={tippani} onChangeText={setTippani} multiline />
          <Btn label={bilingual('नोटीस 2 चा प्रतिसाद जतन करा', 'Save Notice 2 response')} onPress={save} />
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T bold>{bilingual('नोटीस 3 नुसार अनुपालन झाले का?', 'Complied as per Notice 3?')}</T>
            <Switch value={complied} onValueChange={setComplied} trackColor={{ true: colors.green }} />
          </View>
          <Field label={bilingual('अधिकाऱ्याची नोंद', 'Officer note')} value={tippani} onChangeText={setTippani} multiline placeholder={bilingual('उदा. स्थळ पाहणी केली; बांधकाम काढले', 'e.g. Site inspected; structure removed')} />
          <Btn label={complied ? bilingual('अनुपालन जतन करा आणि प्रकरण निकाली काढा', 'Save: complied and close case') : bilingual('अनुपालन झाले नाही असे जतन करा', 'Save: not complied')} onPress={save} />
        </>
      )}
      {prev && <T muted>{bilingual('मागील नोंद', 'Last recorded')}: {noticeNo === 2
        ? prev.citizenAction === 'regularisation_request'
          ? bilingual('नियमितीकरण / गुंठेवारी अर्ज', 'Regularisation / Gunthewari request')
          : prev.citizenAction === 'removed_or_rectified'
            ? bilingual('काढले / दुरुस्त केले', 'Removed / rectified')
            : prev.citizenAction === 'other'
              ? bilingual('इतर कारवाई', 'Other action')
              : bilingual('कारवाई / प्रतिसाद नाही', 'No action / response')
        : prev.complied ? bilingual('अनुपालन झाले', 'Complied') : bilingual('अनुपालन झाले नाही', 'Not complied')}</T>}
    </View>
  );
}
