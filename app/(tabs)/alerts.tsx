import React from 'react';
import { Alert, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, Pill, Screen, T, bilingual } from '../../src/ui';
import { colors } from '../../src/theme';
import { useNow, useStore } from '../../src/store';
import { fmtDate, fmtRemaining, getAlerts, operationalCases } from '../../src/rules';
import { canWrite, useAuthStore } from '../../src/auth';
import { useLanguageStore } from '../../src/i18n';

export default function Alerts() {
  useLanguageStore((s) => s.language);
  const router = useRouter();
  const cases = operationalCases(useStore((s) => s.cases));
  const issueNext = useStore((s) => s.issueNext);
  const writable = canWrite(useAuthStore((s) => s.role));
  const now = useNow();
  const alerts = getAlerts(cases, now);

  const issue = (id: string, label: string) =>
    Alert.alert(label, bilingual(
      'बाह्य क्रमांक प्रणाली जोडली जाईपर्यंत ही नोटीस जावक क्रमांकाशिवाय जारी होईल.',
      'This notice will be issued without an outward number until the external numbering system is linked.',
    ), [
      { text: bilingual('रद्द करा', 'Cancel'), style: 'cancel' },
      { text: bilingual('जारी करा', 'Issue'), onPress: () => Alert.alert(issueNext(id).msg) },
    ]);

  if (!alerts.length) return <Screen><T muted>{bilingual('सूचना नाहीत. सर्व सुरू असलेल्या नोटिसा मुदतीत आहेत.', 'No alerts. All running notices are within their time limit.')}</T></Screen>;

  return (
    <Screen>
      {alerts.map((a) => {
        const soon = a.kind === 'DUE_SOON';
        return (
          <Card key={a.key} style={{ borderLeftWidth: 6, borderLeftColor: soon ? colors.amber : colors.red }}>
            <Pill label={soon ? bilingual('आज मुदत संपते', 'Expires today') : bilingual('मुदत संपली', 'Expired')} color={soon ? colors.amber : colors.red} />
            <T bold style={{ fontSize: 16 }}>{a.title}</T>
            <T>{bilingual('जावक क्रमांक', 'Outward no.')}: {a.outwardNo ?? bilingual('नियुक्त नाही', 'Not assigned')}</T>
            <T>{bilingual('मालक', 'Owner')}: {a.ownerName}</T>
            <T>{bilingual('प्रकरण क्रमांक', 'Case ID')}: {a.uniqueId}</T>
            <T muted>{bilingual('अंतिम तारीख', 'Due')} {fmtDate(a.dueAt)} · {fmtRemaining(a.dueAt, now)}</T>
            <T>{a.message}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label={bilingual('प्रकरण उघडा', 'Open case')} kind="ghost" onPress={() => router.push(`/case/${a.caseId}`)} />
              {writable && a.kind === 'ISSUE_2' && <Btn label={bilingual('नोटीस 2 जारी करा', 'Issue Notice 2')} onPress={() => issue(a.caseId, bilingual('नोटीस 2 जारी करायची?', 'Issue Notice 2?'))} />}
              {writable && a.kind === 'ISSUE_3' && <Btn label={bilingual('नोटीस 3 जारी करा', 'Issue Notice 3')} onPress={() => issue(a.caseId, bilingual('नोटीस 3 जारी करायची?', 'Issue Notice 3?'))} />}
              {writable && a.kind === 'PANCHNAMA' && <Btn label={bilingual('पंचनामा', 'Panchnama')} onPress={() => router.push(`/case/${a.caseId}`)} />}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
