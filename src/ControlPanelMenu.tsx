import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { backendConfigured } from './backend';
import { canWrite, hasPermission, useAuthStore } from './auth';
import { bilingual, H, T } from './ui';
import { colors } from './theme';
import { Icon, IconName } from './icons';
import { useLanguageStore } from './i18n';

interface MenuEntry {
  label: string;
  href: Href;
  icon: IconName;
}

export function ControlPanelMenu() {
  useLanguageStore((s) => s.language);
  const [visible, setVisible] = useState(false);
  const router = useRouter();
  const role = useAuthStore((state) => state.role);
  const entries: MenuEntry[] = [
    { label: bilingual('डॅशबोर्ड', 'Dashboard'), href: '/(tabs)', icon: 'dashboard' },
    ...(hasPermission(role, 'canViewAlerts')
      ? [{ label: bilingual('सूचना', 'Alerts'), href: '/alerts' as Href, icon: 'alerts' as const }]
      : []),
    ...(hasPermission(role, 'canViewCases')
      ? [
          { label: bilingual('प्रकरणे', 'Cases'), href: '/cases' as Href, icon: 'cases' as const },
          { label: bilingual('अनुपालन', 'Compliance'), href: '/compliance' as Href, icon: 'compliance' as const },
        ]
      : []),
    { label: bilingual('GIS नकाशा', 'GIS map'), href: '/gis', icon: 'property' },
    ...(canWrite(role)
      ? [{ label: bilingual('स्थळ पाहणी नोंदवा', 'Record site inspection'), href: '/new' as Href, icon: 'file' as const }]
      : []),
    ...(backendConfigured && role
      ? [{ label: bilingual('ऐतिहासिक प्रकरणे', 'Historical records'), href: '/legacy' as Href, icon: 'cases' as const }]
      : []),
    ...(backendConfigured && role === 'admin'
      ? [
          { label: bilingual('वापरकर्ता भूमिका', 'Staff roles'), href: '/users' as Href, icon: 'property' as const },
          { label: bilingual('ऐतिहासिक नोंदी आयात', 'Import historical records'), href: '/legacy-import' as Href, icon: 'file' as const },
        ]
      : []),
  ];

  const navigate = (href: Href) => {
    setVisible(false);
    router.push(href);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={bilingual('नियंत्रण पटल उघडा', 'Open control panel')}
        onPress={() => setVisible(true)}
        style={styles.trigger}
      >
        <Icon name="menu" color="#fff" size={22} />
      </Pressable>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <View style={styles.overlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={bilingual('नियंत्रण पटल बंद करा', 'Close control panel')}
            onPress={() => setVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <View style={{ flex: 1 }}>
                <H>{bilingual('नियंत्रण पटल', 'Control panel')}</H>
                <T muted>{bilingual('CSMRDA अतिक्रमण व्यवस्थापन', 'CSMRDA Encroachment Management')}</T>
              </View>
              <Pressable accessibilityRole="button" onPress={() => setVisible(false)} style={styles.close}>
                <T bold>{bilingual('बंद', 'Close')}</T>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ padding: 10, gap: 4 }}>
              {entries.map((entry) => (
                <Pressable
                  key={`${entry.href}`}
                  accessibilityRole="button"
                  onPress={() => navigate(entry.href)}
                  style={styles.entry}
                >
                  <Icon name={entry.icon} color={colors.navy} size={20} />
                  <T style={{ flex: 1, color: colors.navy, fontWeight: '600' }}>{entry.label}</T>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: 42,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 5,
  },
  overlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
  },
  panel: {
    width: '82%',
    maxWidth: 320,
    height: '100%',
    backgroundColor: colors.card,
    paddingTop: 38,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  close: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  entry: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingHorizontal: 10,
  },
});
