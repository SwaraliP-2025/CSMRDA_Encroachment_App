import React from 'react';
import { View } from 'react-native';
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
  const writable = canWrite(useAuthStore((s) => s.role));
  const now = useNow();
  const alerts = getAlerts(cases, now);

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
              <Btn label={writable ? bilingual('तपासणीसाठी प्रकरण उघडा', 'Open case for review') : bilingual('प्रकरण उघडा', 'Open case')} kind="ghost" onPress={() => router.push(`/case/${a.caseId}`)} />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
