import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, H, T, bilingual } from './ui';
import { colors } from './theme';
import { Case } from './types';
import { getSupervisionAnalytics } from './dashboardUtils';
import { StaffRole } from './auth';
import { useLanguageStore, t } from './i18n';
import { DonutChart, HorizontalBars } from './charts';
import { NOTICE_NAME, NOTICE_PERIOD_LABEL } from './rules';

interface Tile {
  n: number;
  label: string;
  onPress?: () => void;
}

function TileComponent({ n, label, onPress }: Tile) {
  const inner = (
    <View style={{
      width: '100%',
      minHeight: 82,
      backgroundColor: colors.card,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.line,
      borderLeftWidth: 4,
      borderLeftColor: colors.navy,
      padding: 11,
      gap: 5,
    }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T bold style={{ fontSize: 23 }}>{n}</T>
        {onPress && <T muted style={{ fontSize: 16 }}>›</T>}
      </View>
      <T muted style={{ fontSize: 14 }}>{label}</T>
    </View>
  );
  if (!onPress) return <View style={{ width: '48%', flexGrow: 1 }}>{inner}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${n}`}
      onPress={onPress}
      style={({ pressed }) => ({ width: '48%', flexGrow: 1, opacity: pressed ? 0.78 : 1 })}
    >
      {inner}
    </Pressable>
  );
}

interface SupervisionDashboardProps {
  cases: Case[];
  now: number;
  role: StaffRole | null;
}

export function SupervisionDashboard({ cases, now, role }: SupervisionDashboardProps) {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language);
  const analytics = useMemo(() => getSupervisionAnalytics(cases, now), [cases, now]);
  const openFiltered = (filter: string) => router.push({ pathname: '/(tabs)/cases', params: { filter } });

  // Status distribution for donut chart
  const statusData = [
    { label: t('dashboard.active', language), value: analytics.activeCases, color: colors.navy },
    { label: t('dashboard.expired', language), value: analytics.expiredCases, color: colors.red },
    { label: t('dashboard.closed', language), value: analytics.closedCases, color: colors.blue },
    { label: t('dashboard.panchnama', language), value: analytics.panchnama, color: colors.muted },
    { label: t('dashboard.noNotice', language), value: analytics.noNotice, color: colors.line },
  ];

  // Notice stage distribution
  const noticeStageData = [
    {
      label: `${NOTICE_NAME[1][language]} · ${NOTICE_PERIOD_LABEL[1][language]}`,
      value: analytics.firstNotices,
      color: colors.navy,
    },
    {
      label: `${NOTICE_NAME[2][language]} · ${NOTICE_PERIOD_LABEL[2][language]}`,
      value: analytics.secondNotices,
      color: colors.navy,
    },
    {
      label: `${NOTICE_NAME[3][language]} · ${NOTICE_PERIOD_LABEL[3][language]}`,
      value: analytics.thirdNotices,
      color: colors.navy,
    },
  ];

  const totalCases = analytics.openCases + analytics.closedCases + analytics.panchnama + analytics.noNotice;

  return (
    <View style={{ gap: 12 }}>
      {/* Executive Summary */}
      <Card style={{ gap: 12 }}>
        <H>{bilingual('पर्यवेक्षण आढावा', 'Supervision Overview')}</H>
        <T muted>{bilingual(
          'हे दृश्य सर्व प्रकरणांचे उच्च-स्तरीय विश्लेषण दर्शवते. कोणत्याही प्रकरणात लिखित कारवाई करण्यासाठी, क्षेत्रीय अधिकार्‍यांसह कार्य करा.',
          'This view shows high-level analysis of all cases. To take any written action on a case, work with field officers.',
        )}</T>
      </Card>

      {/* Key Metrics */}
      <Card>
        <H>{bilingual('मुख्य मेट्रिक्स', 'Key Metrics')}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <TileComponent n={analytics.properties} label={t('dashboard.properties', language)} onPress={() => openFiltered('All')} />
          <TileComponent n={analytics.complaintBasedCases} label={bilingual('तक्रारीवरून प्रकरणे', 'Complaint-based')} onPress={() => openFiltered('Complaint')} />
          <TileComponent n={analytics.alerts} label={bilingual('अनुपालन अनुस्मारक', 'Compliance alerts')} onPress={() => openFiltered('Expired')} />
          <TileComponent n={totalCases} label={bilingual('एकूण प्रकरणे', 'Total cases')} onPress={() => openFiltered('All')} />
        </View>
      </Card>

      {/* Notice Breakdown */}
      <Card>
        <H>{bilingual('नोटीस आकडेवारी', 'Notice Statistics')}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <TileComponent n={analytics.firstNotices} label={t('dashboard.notice1Kpi', language)} onPress={() => openFiltered('N1')} />
          <TileComponent n={analytics.secondNotices} label={t('dashboard.notice2Kpi', language)} onPress={() => openFiltered('N2')} />
          <TileComponent n={analytics.thirdNotices} label={t('dashboard.notice3Kpi', language)} onPress={() => openFiltered('N3')} />
          <TileComponent n={analytics.totalNotices} label={t('dashboard.notices', language)} onPress={() => openFiltered('AllNotices')} />
        </View>

        {analytics.totalNotices > 0 && (
          <HorizontalBars data={noticeStageData} />
        )}
        {analytics.totalNotices === 0 && (
          <T muted>{t('dashboard.noCases', language)}</T>
        )}
      </Card>

      {/* Compliance & Outcomes */}
      <Card>
        <H>{bilingual('अनुपालन व परिणाम', 'Compliance & Outcomes')}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <TileComponent n={analytics.compliant} label={t('dashboard.compliant', language)} onPress={() => openFiltered('Compliant')} />
          <TileComponent n={analytics.regularized} label={t('dashboard.regularisation', language)} onPress={() => openFiltered('Regularisation')} />
          <TileComponent n={analytics.expiredCases} label={bilingual('मुदत संपली', 'Expired')} onPress={() => openFiltered('Expired')} />
          <TileComponent n={analytics.activeCases} label={bilingual('सुरू', 'Active')} onPress={() => openFiltered('Active')} />
        </View>
      </Card>

      {/* Case Status Distribution */}
      <Card>
        <H>{t('dashboard.status', language)}</H>
        {totalCases > 0 ? (
          <DonutChart data={statusData} total={totalCases} />
        ) : (
          <T muted>{t('dashboard.noCases', language)}</T>
        )}
      </Card>

      {/* Deadline Tracking */}
      <Card>
        <H>{bilingual('मुदत अनुवर्तन', 'Deadline Tracking')}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <TileComponent n={analytics.activeCases} label={bilingual('सुरू - मुदतीत', 'Active - within deadline')} onPress={() => openFiltered('Active')} />
          <TileComponent n={analytics.expiredCases} label={bilingual('मुदत उलटली', 'Deadline exceeded')} onPress={() => openFiltered('Expired')} />
          <TileComponent n={analytics.panchnama} label={bilingual('पंचनामा टप्पा', 'Panchnama stage')} onPress={() => openFiltered('Panchnama')} />
          <TileComponent n={analytics.closedCases} label={bilingual('निकाली', 'Closed')} onPress={() => openFiltered('Closed')} />
        </View>
      </Card>

      {/* Summary Stats */}
      <Card style={{ gap: 8, backgroundColor: colors.bg }}>
        <H>{bilingual('संक्षिप्त सारांश', 'Summary')}</H>
        <View style={{ gap: 6 }}>
          <T>
            {bilingual(
              `एकूण ${analytics.properties} मालमत्ता ओळखल्या, ${totalCases} प्रकरणे नोंदवली.`,
              `Total ${analytics.properties} properties identified, ${totalCases} cases recorded.`,
            )}
          </T>
          <T>
            {bilingual(
              `${analytics.totalNotices} नोटिसा जारी; ${analytics.firstNotices} प्रथम, ${analytics.secondNotices} द्वितीय, ${analytics.thirdNotices} तृतीय.`,
              `${analytics.totalNotices} notices issued; ${analytics.firstNotices} first, ${analytics.secondNotices} second, ${analytics.thirdNotices} third.`,
            )}
          </T>
          <T>
            {bilingual(
              `अनुपालन: ${analytics.compliant} अनुपालित, ${analytics.regularized} नियमितीकरण विनंत्या.`,
              `Compliance: ${analytics.compliant} compliant, ${analytics.regularized} regularization requests.`,
            )}
          </T>
          <T>
            {bilingual(
              `${analytics.alerts} सूचना सक्रिय; ${analytics.expiredCases} प्रकरणांची मुदत संपली.`,
              `${analytics.alerts} reminders active; ${analytics.expiredCases} cases with expired deadlines.`,
            )}
          </T>
        </View>
      </Card>
    </View>
  );
}
