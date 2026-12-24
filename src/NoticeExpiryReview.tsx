import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Case, NoticeNo } from './types';
import { useStore } from './store';
import { Btn, Card, Field, H, T, bilingual } from './ui';
import { colors } from './theme';
import { fmtDate, NOTICE_NAME } from './rules';
import { useLanguageStore } from './i18n';

export function NoticeExpiryReview({ caseRecord, noticeNo }: { caseRecord: Case; noticeNo: NoticeNo }) {
  const language = useLanguageStore((state) => state.language);
  const recordReview = useStore((state) => state.recordNoticeReview);
  const previous = caseRecord.noticeReviews?.[noticeNo];
  const [complied, setComplied] = useState<boolean | null>(null);
  const [tippani, setTippani] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (complied === null || saving) return;
    setSaving(true);
    try {
      const result = await recordReview(caseRecord.id, noticeNo, complied, tippani);
      Alert.alert(result.ok
        ? bilingual('तपासणी नोंदवली', 'Review recorded')
        : bilingual('तपासणी नोंदवता आली नाही', 'Could not record review'), result.msg);
    } catch (error) {
      Alert.alert(
        bilingual('तपासणी नोंदवता आली नाही', 'Could not record review'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setSaving(false);
    }
  };

  const choices: { value: boolean; label: string }[] = [
    { value: true, label: bilingual('स्थळ तपासले: अनुपालन झाले; प्रकरण बंद करा', 'Site checked: compliant; close case') },
    { value: false, label: bilingual('स्थळ तपासले: अनुपालन झाले नाही; पुढील कारवाई करा', 'Site checked: not compliant; proceed to next step') },
  ];

  return (
    <Card style={{ borderColor: colors.amber }}>
      <H>{bilingual(
        `${NOTICE_NAME[noticeNo].mr} मुदत-पश्चात तपासणी`,
        `${NOTICE_NAME[noticeNo].en} expiry review`,
      )}</H>
      <T muted>{bilingual(
        noticeNo === 2
          ? 'नोटीस 3 पूर्वी स्थळ तपासून अनुपालनाचा निकाल नोंदवा. प्रलंबित नगररचना अर्जामुळे नोटीस 2 ची 7 दिवसांची मुदत थांबत नाही.'
          : 'पुढील कारवाईपूर्वी स्थळ तपासून अनुपालनाचा निकाल नोंदवा.',
        noticeNo === 2
          ? 'Inspect the site and record compliance before Notice 3. A pending Town Planning request does not pause Notice 2’s 7-day period.'
          : 'Inspect the site and record compliance before the next action.',
      )}</T>
      {previous && <T muted>{bilingual('मागील तपासणी', 'Previous review')}: {fmtDate(previous.checkedAt)} · {previous.complied
        ? bilingual('अनुपालन झाले', 'Compliant')
        : bilingual('अनुपालन झाले नाही', 'Not compliant')}{previous.tippani ? ` · ${previous.tippani}` : ''}</T>}
      <T bold>{bilingual('स्थळ तपासणीनंतरचा निकाल', 'Result after site inspection')}</T>
      <View style={{ gap: 7 }}>
        {choices.map((choice) => {
          const selected = complied === choice.value;
          return (
            <Pressable
              key={String(choice.value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setComplied(choice.value)}
              style={{
                borderWidth: 1,
                borderColor: selected ? colors.navy : colors.line,
                backgroundColor: selected ? colors.navy : colors.card,
                borderRadius: 6,
                padding: 10,
              }}
            >
              <T style={{ color: selected ? '#fff' : colors.navy }}>{choice.label}</T>
            </Pressable>
          );
        })}
      </View>
      <Field
        label={bilingual('तपासणी / कारवाई नोंद', 'Inspection / action note')}
        value={tippani}
        onChangeText={setTippani}
        multiline
        placeholder={bilingual('उदा. स्थळी बांधकामाची स्थिती तपासली', 'e.g. Construction status verified at site')}
      />
      <Btn
        label={saving ? bilingual('जतन होत आहे...', 'Saving...') : bilingual('तपासणी निकाल जतन करा', 'Save review result')}
        disabled={complied === null || saving}
        onPress={() => void save()}
      />
    </Card>
  );
}
