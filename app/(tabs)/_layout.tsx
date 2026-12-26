import React, { useEffect, useRef } from 'react';
import { Alert, View } from 'react-native';
import { Tabs } from 'expo-router';
import { colors } from '../../src/theme';
import { useNow, useStore } from '../../src/store';
import { getAlerts, operationalCases } from '../../src/rules';
import { BrandHeader, MaharashtraHeaderMark, SatyamevHeaderMark } from '../../src/BrandHeader';
import { ControlPanelMenu } from '../../src/ControlPanelMenu';
import { backendConfigured } from '../../src/backend';
import { useLanguageStore, t } from '../../src/i18n';
import { Icon } from '../../src/icons';
import { useAuthStore, hasPermission } from '../../src/auth';

export default function TabsLayout() {
  const language = useLanguageStore((s) => s.language);
  const cases = useStore((s) => s.cases);
  const role = useAuthStore((s) => s.role);
  const now = useNow();
  const expired = getAlerts(operationalCases(cases), now).filter((a) => a.kind !== 'DUE_SOON');
  const shown = useRef('');

  useEffect(() => {
    const sig = expired.map((a) => a.key).join('|');
    if (!backendConfigured && sig && sig !== shown.current) {
      shown.current = sig;
      Alert.alert(
        language === 'mr' ? `${expired.length} नोटीसची मुदत संपली` : `${expired.length} notice(s) expired`,
        expired.slice(0, 3).map((a) => `${a.outwardNo ? `${a.outwardNo} · ` : ''}${a.ownerName}\n${a.title}`).join('\n\n'),
      );
    }
  }, [expired, language]);

  // Role-based tab visibility
  const canViewAlerts = hasPermission(role, 'canViewAlerts');
  const canViewCases = hasPermission(role, 'canViewCases');

  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: colors.navy },
      headerTintColor: '#fff',
      headerTitleAlign: 'center',
      headerTitle: () => <BrandHeader />,
      headerLeft: () => <View style={{ flexDirection: 'row', alignItems: 'center' }}><ControlPanelMenu /><SatyamevHeaderMark /></View>,
      headerRight: () => <MaharashtraHeaderMark />,
      tabBarLabelStyle: { fontSize: 13 },
      tabBarActiveTintColor: colors.navy,
      tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
    }}>
      <Tabs.Screen name="index" options={{ title: t('nav.dashboard', language), tabBarLabel: t('nav.dashboard', language), tabBarIcon: ({ color, size }) => <Icon name="dashboard" color={String(color ?? colors.navy)} size={size} /> }} />
      <Tabs.Screen name="alerts" options={{ href: canViewAlerts ? undefined : null, title: t('nav.alerts', language), tabBarLabel: t('nav.alerts', language), tabBarIcon: ({ color, size }) => <Icon name="alerts" color={String(color ?? colors.navy)} size={size} />, tabBarBadge: canViewAlerts && expired.length ? expired.length : undefined }} />
      <Tabs.Screen name="cases" options={{ href: canViewCases ? undefined : null, title: t('nav.cases', language), tabBarLabel: t('nav.cases', language), tabBarIcon: ({ color, size }) => <Icon name="cases" color={String(color ?? colors.navy)} size={size} /> }} />
      <Tabs.Screen name="compliance" options={{ href: canViewCases ? undefined : null, title: t('nav.compliance', language), tabBarLabel: t('nav.compliance', language), tabBarIcon: ({ color, size }) => <Icon name="compliance" color={String(color ?? colors.navy)} size={size} /> }} />
    </Tabs>
  );
}
