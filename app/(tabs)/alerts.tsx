import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, Pill, Screen, T, bilingual } from '../../src/ui';
import { colors } from '../../src/theme';
import { useNow, useStore } from '../../src/store';
import { fmtDate, fmtRemaining, getAlerts, operationalCases } from '../../src/rules';
import { canWrite, useAuthStore, hasPermission } from '../../src/auth';
import { useLanguageStore } from '../../src/i18n';
import { 
  AlertsFilterControls, 
  AlertsStatistics, 
  AlertPriorityBadge,
  AlertFilterType,
  AlertSortType,
  useFilteredAndSortedAlerts 
} from '../../src/AlertsFiltering';
import { useState } from 'react';

export default function Alerts() {
  useLanguageStore((s) => s.language);
  const router = useRouter();
  const language = useLanguageStore((s) => s.language);
  const cases = operationalCases(useStore((s) => s.cases));
  const writable = canWrite(useAuthStore((s) => s.role));
  const now = useNow();
  const alerts = getAlerts(cases, now);
  const [filter, setFilter] = useState<AlertFilterType>('all');
  const [sort, setSort] = useState<AlertSortType>('deadline');
  
  const filteredAlerts = useFilteredAndSortedAlerts(alerts, filter, sort);

  if (!alerts.length) return <Screen><T muted>{bilingual('सूचना नाहीत. सर्व सुरू असलेल्या नोटिसा मुदतीत आहेत.', 'No alerts. All running notices are within their time limit.')}</T></Screen>;

  return (
    <Screen>
      {/* Summary Statistics */}
      <AlertsStatistics alerts={alerts} />

      {/* Filter and Sort Controls */}
      <AlertsFilterControls
        currentFilter={filter}
        currentSort={sort}
        onFilterChange={setFilter}
        onSortChange={setSort}
      />

      {/* Filtered Alerts List */}
      {filteredAlerts.length === 0 ? (
        <Card>
          <T muted>{bilingual('या फिल्टरसाठी कोणतीही सूचना आढळली नाही.', 'No alerts match this filter.')}</T>
        </Card>
      ) : (
        filteredAlerts.map((a) => {
          const soon = a.kind === 'DUE_SOON';
          return (
            <Card key={a.key} style={{ borderLeftWidth: 6, borderLeftColor: soon ? colors.amber : colors.red }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <T bold style={{ fontSize: 16 }}>{a.title}</T>
                  <Pill label={soon ? bilingual('आज मुदत संपते', 'Expires today') : bilingual('मुदत संपली', 'Expired')} color={soon ? colors.amber : colors.red} />
                </View>
                <AlertPriorityBadge alert={a} />
              </View>
              <View style={{ gap: 6, marginBottom: 8 }}>
                <T>{bilingual('जावक क्रमांक', 'Outward no.')}: {a.outwardNo ?? bilingual('नियुक्त नाही', 'Not assigned')}</T>
                <T>{bilingual('मालक', 'Owner')}: {a.ownerName}</T>
                <T>{bilingual('प्रकरण क्रमांक', 'Case ID')}: {a.uniqueId}</T>
                <T muted>{bilingual('अंतिम तारीख', 'Due')} {fmtDate(a.dueAt)} · {fmtRemaining(a.dueAt, now)}</T>
              </View>
              <T style={{ marginBottom: 12 }}>{a.message}</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Btn label={writable ? bilingual('तपासणीसाठी प्रकरण उघडा', 'Open case for review') : bilingual('प्रकरण उघडा', 'Open case')} kind="ghost" onPress={() => router.push(`/case/${a.caseId}`)} />
              </View>
            </Card>
          );
        })
      )}
    </Screen>
  );
}
