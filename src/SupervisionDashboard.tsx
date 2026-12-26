import React, { useMemo } from 'react';
import { View, ScrollView } from 'react-native';
import { Card, H, T, bilingual } from './ui';
import { colors } from './theme';
import { Case } from './types';
import { getSupervisionAnalytics, calculateDashboardStats } from './dashboardUtils';
import { StaffRole } from './auth';
import { useLanguageStore, t } from './i18n';
import { DonutChart, HorizontalBars } from './charts';
import { NOTICE_NAME, NOTICE_PERIOD_LABEL } from './rules';
import { NoticeNo } from './types';

interface Tile {
  n: number;
  label: string;
}

function TileComponent({ n, label }: Tile) {
  return (
    <View style={{
      width: '48%',
      flexGrow: 1,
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
      <T bold style={{ fontSize: 23 }}>{n}</T>
      <T muted style={{ fontSize: 14 }}>{label}</T>
    </View>
  );
}

interface SupervisionDashboardProps {
  cases: Case[];
  now: number;
  role: StaffRole | null;
}

export function SupervisionDashboard({ cases, now, role }: SupervisionDashboardProps) {
  const language = useLanguageStore((s) => s.language);
  const analytics = useMemo(() => getSupervisionAnalytics(cases, now), [cases, now]);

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
    <ScrollView contentContainerStyle={{ gap: 12, padding: 12 }}>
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
          <TileComponent n={analytics.properties} label={t('dashboard.properties', language)} />
          <TileComponent n={analytics.complaintBasedCases} label={bilingual('तक्रारीवरून प्रकरणे', 'Complaint-based')} />
          <TileComponent n={analytics.alerts} label={bilingual('अनुपालन अनुस्मारक', 'Compliance alerts')} />
          <TileComponent n={totalCases} label={bilingual('एकूण प्रकरणे', 'Total cases')} />
        </View>
      </Card>

      {/* Notice Breakdown */}
      <Card>
        <H>{bilingual('नोटीस आकडेवारी', 'Notice Statistics')}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <TileComponent n={analytics.firstNotices} label={t('dashboard.notice1Kpi', language)} />
          <TileComponent n={analytics.secondNotices} label={t('dashboard.notice2Kpi', language)} />
          <TileComponent n={analytics.thirdNotices} label={t('dashboard.notice3Kpi', language)} />
          <TileComponent n={analytics.totalNotices} label={t('dashboard.notices', language)} />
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
          <TileComponent n={analytics.compliant} label={t('dashboard.compliant', language)} />
          <TileComponent n={analytics.regularized} label={t('dashboard.regularisation', language)} />
          <TileComponent n={analytics.expiredCases} label={bilingual('मुदत संपली', 'Expired')} />
          <TileComponent n={analytics.activeCases} label={bilingual('सुरू', 'Active')} />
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
          <TileComponent n={analytics.activeCases} label={bilingual('सुरू - अपेक्षा में', 'Active - within deadline')} />
          <TileComponent n={analytics.expiredCases} label={bilingual('मुदत लंघली', 'Deadline exceeded')} />
          <TileComponent n={analytics.panchnama} label={bilingual('पंचनामा चरण', 'Panchnama stage')} />
          <TileComponent n={analytics.closedCases} label={bilingual('बंद', 'Closed')} />
        </View>
      </Card>

      {/* Summary Stats */}
      <Card style={{ gap: 8, backgroundColor: colors.bg }}>
        <H>{bilingual('संक्षिप्त सारांश', 'Summary')}</H>
        <View style={{ gap: 6 }}>
          <T>
            {bilingual(
              `एकूण ${analytics.properties} मालमत्ता ओळखलेल्या, ${totalCases} प्रकरणे दर्ज.`,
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
              `अनुपालन: ${analytics.compliant} अनुपालित, ${analytics.regularized} नियमितीकरण अनुरोध.`,
              `Compliance: ${analytics.compliant} compliant, ${analytics.regularized} regularization requests.`,
            )}
          </T>
          <T>
            {bilingual(
              `${analytics.alerts} अनुस्मारक सक्रिय; ${analytics.expiredCases} प्रकरणांची मुदत संपली.`,
              `${analytics.alerts} reminders active; ${analytics.expiredCases} cases with expired deadlines.`,
            )}
          </T>
        </View>
      </Card>
    </ScrollView>
  );
}
