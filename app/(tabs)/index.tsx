import React from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, H, LanguageToggle, Screen, T, bilingual } from '../../src/ui';
import { colors } from '../../src/theme';
import { useNow, useStore } from '../../src/store';
import { getStats, NOTICE_NAME, NOTICE_PERIOD_LABEL, operationalCases } from '../../src/rules';
import { NoticeNo } from '../../src/types';
import { backendConfigured } from '../../src/backend';
import { canWrite, localDemoMode, useAuthStore, hasPermission } from '../../src/auth';
import { registerPushToken } from '../../src/push';
import { useLanguageStore, t } from '../../src/i18n';
import { DonutChart, HorizontalBars } from '../../src/charts';
import { Icon } from '../../src/icons';
import { VILLAGES, villageDisplayName } from '../../src/villages';
import { calculateDashboardStats, getDashboardView } from '../../src/dashboardUtils';
import { SupervisionDashboard } from '../../src/SupervisionDashboard';
import { OfficerDashboardHeader, OfficerQuickActions, OfficerPendingActions } from '../../src/OfficerDashboard';

function Tile({ n, label, onPress }: { n: number; label: string; onPress?: () => void }) {
  const content = (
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
  if (!onPress) return <View style={{ width: '48%', flexGrow: 1 }}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${n}`}
      onPress={onPress}
      style={({ pressed }) => ({ width: '48%', flexGrow: 1, opacity: pressed ? 0.78 : 1 })}
    >
      {content}
    </Pressable>
  );
}

function roleLabel(role: string | null) {
  if (role === 'admin') return t('role.admin');
  if (role === 'supervisor') return t('role.supervisor');
  if (role === 'officer') return t('role.officer');
  return t('role.viewer');
}

export default function Dashboard() {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language);
  const cases = useStore((s) => s.cases);
  const syncError = useStore((s) => s.syncError);
  const notificationError = useStore((s) => s.notificationError);
  const remoteLoading = useStore((s) => s.remoteLoading);
  const legacyBackupCount = useStore((s) => s.legacyBackupCount);
  const retrySync = useStore((s) => s.retrySync);
  const now = useNow();
  const email = useAuthStore((s) => s.email);
  const role = useAuthStore((s) => s.role);
  const signOut = useAuthStore((s) => s.signOut);
  const writable = canWrite(role);
  
  // Dashboard view varies by role
  const dashboardView = getDashboardView(role);
  const dashStats = calculateDashboardStats(cases, now, role);
  
  const reportCases = operationalCases(cases);
  const stats = getStats(reportCases, now);
  const villageCounts = new Map<string, { label: string; count: number }>();
  for (const record of reportCases) {
    const key = `${record.village.trim().toLocaleLowerCase()}|${(record.taluka ?? '').trim().toLocaleLowerCase()}`;
    const village = VILLAGES.find((item) => item.nameEn === record.village || item.nameMr === record.village);
    const villageName = villageDisplayName(record.village, language);
    const talukaName = language === 'mr' ? village?.talukaMr ?? record.taluka : village?.talukaEn ?? record.taluka;
    const label = talukaName ? `${villageName} · ${talukaName}` : villageName;
    const row = villageCounts.get(key);
    villageCounts.set(key, { label, count: (row?.count ?? 0) + 1 });
  }
  const villageData = [...villageCounts.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 6)
    .map((item) => ({ label: item.label, value: item.count, color: colors.navy }));
  const statusData = [
    { label: t('dashboard.active', language), value: dashStats.activeCases, color: colors.navy },
    { label: t('dashboard.expired', language), value: dashStats.expiredCases, color: colors.red },
    { label: t('dashboard.closed', language), value: dashStats.closedCases, color: colors.blue },
    { label: t('dashboard.panchnama', language), value: dashStats.panchnama, color: colors.muted },
    { label: t('dashboard.noNotice', language), value: dashStats.noNotice, color: colors.line },
  ];
  const stageData = ([1, 2, 3] as NoticeNo[]).map((noticeNo) => ({
    label: `${NOTICE_NAME[noticeNo][language]} · ${NOTICE_PERIOD_LABEL[noticeNo][language]}`,
    value: stats.perNotice[noticeNo].issued,
    color: colors.navy,
  }));
  const expiredAlertCount = dashStats.alerts;
  const openFiltered = (filter: string) => router.push({ pathname: '/(tabs)/cases', params: { filter } });

  return (
    <Screen>
      {role === 'officer' && (
        <>
          <OfficerDashboardHeader writable={writable} role={role} email={email} language={language} />
          <OfficerPendingActions cases={cases} />
          <OfficerQuickActions />
        </>
      )}

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="dashboard" color={colors.navy} size={22} />
            <H>{t('dashboard.title', language)}</H>
          </View>
          <T muted>{bilingual(
            '1. स्थळ पाहणी नोंदवा  2. कागदपत्रे तपासा  3. अनुपालन व मुदतीसाठी सूचना पहा.',
            '1. Record a site visit  2. Check the documents  3. Review Alerts for compliance and deadlines.',
          )}</T>
          <LanguageToggle />
        </View>
        {role && <T muted>{roleLabel(role)}{email ? ` · ${email}` : ''}</T>}
        {role !== 'officer' && backendConfigured && <T muted>{t('dashboard.reviewOnly', language)}</T>}
        {role === 'officer' && backendConfigured && <T muted>{t('dashboard.fieldOnly', language)}</T>}
        {localDemoMode && <View style={{ gap: 4, padding: 10, borderRadius: 6, backgroundColor: '#F3F5F7', borderWidth: 1, borderColor: colors.line }}>
          <T bold style={{ color: colors.navy }}>{bilingual('स्थानिक डेमो मोड', 'LOCAL DEMO MODE')}</T>
          <T muted style={{ fontSize: 14 }}>{bilingual(
            'डेमो नोंदी फक्त या उपकरणावर राहतील; सर्व्हरशी समक्रमित किंवा अॅपद्वारे स्वतंत्रपणे एन्क्रिप्ट केल्या जाणार नाहीत.',
            'Demo records stay on this device; they are not synced or separately encrypted by the app.',
          )}</T>
        </View>}
        {writable && <Btn label={bilingual('स्थळ पाहणी नोंदवा', 'Record site inspection')} onPress={() => router.push('/new')} />}
        <Btn label={bilingual('GIS नकाशा उघडा', 'Open GIS portal')} kind="ghost" onPress={() => router.push('/gis')} />
        {role === 'admin' && <Btn label={bilingual('वापरकर्ता भूमिका व्यवस्थापित करा', 'Manage staff roles')} kind="ghost" onPress={() => router.push('/users')} />}
        {backendConfigured && role && <Btn label={t('legacy.title', language)} kind="ghost" onPress={() => router.push('/legacy')} />}
        {backendConfigured && role === 'admin' && <Btn label={t('legacy.import', language)} kind="ghost" onPress={() => router.push('/legacy-import')} />}
        {(backendConfigured || localDemoMode) && role && <Btn label={bilingual('साइन आउट', 'Sign out')} kind="ghost" onPress={() => {
          const confirmSignOut = () => {
            void signOut().then(
              () => {
                if (localDemoMode) router.replace('/login');
              },
              (error) => Alert.alert(bilingual('साइन आउट झाले नाही', 'Sign-out failed'), error instanceof Error ? error.message : String(error)),
            );
          };
          if (syncError) {
            Alert.alert(
              bilingual('समक्रमित न झालेल्या बदलांसह साइन आउट?', 'Sign out with unsynced changes?'),
              bilingual('स्थानिक बदल सामायिक सर्व्हरवर जतन झालेले नाहीत.', 'Some local changes are not saved to the shared server.'),
              [
                { text: bilingual('रद्द करा', 'Cancel'), style: 'cancel' },
                { text: bilingual('तरीही साइन आउट', 'Sign out anyway'), style: 'destructive', onPress: confirmSignOut },
              ],
            );
            return;
          }
          confirmSignOut();
        }} />}
      </Card>

      {backendConfigured && legacyBackupCount > 0 && <Card>
        <T muted>{bilingual(
          `${legacyBackupCount} जुन्या उपकरणीय नोंदी या उपकरणाच्या बॅकअपमध्ये ठेवल्या आहेत; त्या सामायिक प्रकरणांमध्ये आपोआप पाठवल्या नाहीत.`,
          `${legacyBackupCount} legacy device record(s) were backed up locally and were not uploaded automatically.`,
        )}</T>
      </Card>}
      {!!syncError && <Card style={{ backgroundColor: '#FDECEA', borderColor: colors.red }}>
        <T bold style={{ color: colors.red }}>{bilingual('सर्व्हरशी समक्रमण झाले नाही', 'Server sync failed')}</T>
        <T>{syncError}</T>
        <Btn label={bilingual('पुन्हा प्रयत्न करा', 'Retry sync')} onPress={() => void retrySync()} />
      </Card>}
      {!!notificationError && <Card style={{ backgroundColor: '#F3F5F7' }}>
        <T bold style={{ color: colors.navy }}>{bilingual('सर्व्हर अलर्टसाठी उपकरण नोंदणी आवश्यक', 'Device registration required for server alerts')}</T>
        <T>{notificationError}</T>
        <Btn label={bilingual('पुन्हा नोंदणी करा', 'Retry device registration')} kind="ghost" onPress={() => {
          void registerPushToken().then(
            () => useStore.getState().setNotificationError(null),
            (error: unknown) => useStore.getState().setNotificationError(error instanceof Error ? error.message : String(error)),
          );
        }} />
      </Card>}
      {remoteLoading && <Card><T>{bilingual('सामायिक प्रकरणे लोड होत आहेत...', 'Loading shared cases...')}</T></Card>}
      {expiredAlertCount > 0 && hasPermission(role, 'canViewAlerts') && (
        <Card style={{ backgroundColor: '#FDECEA', borderColor: colors.red }}>
          <T bold style={{ color: colors.red }}>{language === 'mr'
            ? `${expiredAlertCount} नोटिसांची मुदत संपली`
            : `${expiredAlertCount} notice(s) expired and need action`}</T>
          <Btn label={bilingual('सूचना पहा', 'View alerts')} onPress={() => router.push('/alerts')} />
        </Card>
      )}

      {dashboardView === 'supervisor' ? (
        <SupervisionDashboard cases={cases} now={now} role={role} />
      ) : (
        <>
          <H>{language === 'mr' ? 'मुख्य आकडेवारी' : 'Key statistics'}</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Tile n={dashStats.properties} label={t('dashboard.properties', language)} onPress={() => openFiltered('All')} />
            <Tile n={dashStats.complaintCases} label={bilingual('तक्रारीवरून सुरू प्रकरणे', 'Complaint-based cases')} onPress={() => openFiltered('Complaint')} />
            <Tile n={dashStats.totalNotices} label={t('dashboard.notices', language)} onPress={() => openFiltered('AllNotices')} />
            <Tile n={dashStats.notice1Count} label={t('dashboard.notice1Kpi', language)} onPress={() => openFiltered('N1')} />
            <Tile n={dashStats.notice2Count} label={t('dashboard.notice2Kpi', language)} onPress={() => openFiltered('N2')} />
            <Tile n={dashStats.notice3Count} label={t('dashboard.notice3Kpi', language)} onPress={() => openFiltered('N3')} />
            <Tile n={dashStats.compliant} label={t('dashboard.compliant', language)} onPress={() => openFiltered('Compliant')} />
            <Tile n={dashStats.pending} label={t('dashboard.pending', language)} onPress={() => openFiltered('Pending')} />
            <Tile n={dashStats.regularisation} label={t('dashboard.regularisation', language)} onPress={() => openFiltered('Regularisation')} />
          </View>

          <Card>
            <H>{t('dashboard.status', language)}</H>
            {reportCases.length
              ? <DonutChart data={statusData} total={reportCases.length} />
              : <T muted>{t('dashboard.noCases', language)}</T>}
          </Card>

          <Card>
            <H>{t('dashboard.noticeStage', language)}</H>
            {dashStats.totalNotices
              ? <HorizontalBars data={stageData} />
              : <T muted>{t('dashboard.noCases', language)}</T>}
          </Card>

          <Card>
            <H>{t('dashboard.village', language)}</H>
            {villageData.length
              ? <HorizontalBars data={villageData} />
              : <T muted>{t('dashboard.noVillageData', language)}</T>}
          </Card>
        </>
      )}
    </Screen>
  );
}
