import React from 'react';
import { View, Pressable } from 'react-native';
import { Btn, Card, H, T, bilingual } from './ui';
import { colors } from './theme';
import { Case } from './types';
import { useRouter } from 'expo-router';
import { useLanguageStore, t } from './i18n';
import { useNow } from './store';
import { currentNotice, isExpired, operationalCases } from './rules';

interface OfficerDashboardHeaderProps {
  writable: boolean;
  role: string | null;
  email: string | null;
  language: 'mr' | 'en';
}

export function OfficerDashboardHeader({ writable, role, email, language }: OfficerDashboardHeaderProps) {
  const router = useRouter();

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ gap: 6 }}>
        <H>{bilingual('क्षेत्रीय अधिकारी कार्यपटल', 'Field Officer Operations')}</H>
        <T muted>{bilingual(
          'आपले मुख्य कर्तव्य: स्थळ पाहणी नोंदवा, कागदपत्रे तपासा आणि अनुपालनाचा पाठपुरावा करा.',
          'Your main tasks: Record site inspections, check documents, and track compliance deadlines.',
        )}</T>
      </View>

      {writable && (
        <View style={{ gap: 8 }}>
          <Btn
            label={bilingual('नवीन स्थळ पाहणी नोंदवा', 'Record new site inspection')}
            onPress={() => router.push('/new')}
          />
          <Btn
            label={bilingual('सूचनांचे आढावे घ्या', 'Review compliance alerts')}
            kind="ghost"
            onPress={() => router.push('/alerts')}
          />
        </View>
      )}

      <View style={{ gap: 6, padding: 10, borderRadius: 6, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line }}>
        <T bold style={{ color: colors.navy, fontSize: 14 }}>
          {bilingual('आपली भूमिका:', 'Your role:')} {role === 'officer' ? t('role.officer', language) : role}
        </T>
        {email && <T muted style={{ fontSize: 13 }}>{email}</T>}
        <View style={{ gap: 3, marginTop: 6 }}>
          <T muted style={{ fontSize: 12 }}>{bilingual('✓ स्थळ पाहणी नोंदवा', '✓ Record site inspections')}</T>
          <T muted style={{ fontSize: 12 }}>{bilingual('✓ नोटिसा जारी करा', '✓ Issue notices')}</T>
          <T muted style={{ fontSize: 12 }}>{bilingual('✓ अनुपालन नोंदवा', '✓ Record compliance')}</T>
          <T muted style={{ fontSize: 12 }}>{bilingual('✓ कागदपत्रे अपलोड करा', '✓ Upload documents')}</T>
          <T muted style={{ fontSize: 12 }}>{bilingual('✓ पंचनामा प्रक्रिया करा', '✓ Execute panchnama')}</T>
        </View>
      </View>
    </Card>
  );
}

/**
 * Quick action cards for common officer workflows
 */
export function OfficerQuickActions() {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language);

  return (
    <Card style={{ gap: 10 }}>
      <H>{bilingual('द्रुत क्रिया', 'Quick Actions')}</H>
      <View style={{ gap: 8 }}>
        <Pressable
          style={{
            flexDirection: 'row',
            gap: 12,
            padding: 12,
            backgroundColor: colors.line,
            borderRadius: 6,
            alignItems: 'center',
          }}
          onPress={() => router.push('/(tabs)/alerts')}
        >
          <View style={{ flex: 1 }}>
            <T bold>{bilingual('मुदत संपली', 'Expired Deadlines')}</T>
            <T muted style={{ fontSize: 12 }}>{bilingual('अनुपालन तपासा आणि कारवाई करा', 'Review and take action')}</T>
          </View>
        </Pressable>

        <Pressable
          style={{
            flexDirection: 'row',
            gap: 12,
            padding: 12,
            backgroundColor: colors.line,
            borderRadius: 6,
            alignItems: 'center',
          }}
          onPress={() => router.push('/(tabs)/cases')}
        >
          <View style={{ flex: 1 }}>
            <T bold>{bilingual('प्रकरण व्यवस्थापन', 'Case Management')}</T>
            <T muted style={{ fontSize: 12 }}>{bilingual('प्रकरणांचे अद्ययावत तपशील पहा', 'View case details and updates')}</T>
          </View>
        </Pressable>

        <Pressable
          style={{
            flexDirection: 'row',
            gap: 12,
            padding: 12,
            backgroundColor: colors.line,
            borderRadius: 6,
            alignItems: 'center',
          }}
          onPress={() => router.push('/(tabs)/compliance')}
        >
          <View style={{ flex: 1 }}>
            <T bold>{bilingual('अनुपालन अवलोकन', 'Compliance Tracking')}</T>
            <T muted style={{ fontSize: 12 }}>{bilingual('नोटीस-वार अनुपालन पहा', 'View notice-wise compliance')}</T>
          </View>
        </Pressable>
      </View>
    </Card>
  );
}

/**
 * Officer workflow status card showing pending actions
 */
export function OfficerPendingActions({ cases }: { cases: Case[] }) {
  useLanguageStore((s) => s.language);
  const now = useNow();
  const activeCases = operationalCases(cases);

  // Count pending actions accurately
  const pendingFirstNotice = activeCases.filter((c) => c.pendingFirstNotice).length;
  const pendingKhulasa = activeCases.filter((c) => c.status === 'open' && currentNotice(c)?.no === 1 && !c.khulasa).length;
  const pendingReview = activeCases.filter((c) => {
    const notice = currentNotice(c);
    return !!notice && isExpired(c, now) && !c.noticeReviews?.[notice.no];
  }).length;

  if (pendingFirstNotice === 0 && pendingKhulasa === 0 && pendingReview === 0) {
    return null;
  }

  return (
    <Card style={{ backgroundColor: '#FEF3C7', borderColor: colors.amber }}>
      <H style={{ color: colors.navy }}>{bilingual('प्रलंबित कारवाई', 'Pending Actions')}</H>
      <View style={{ gap: 6 }}>
        {pendingFirstNotice > 0 && (
          <T>{bilingual(`${pendingFirstNotice} प्रकरण नोटीस जारीसाठी तयार`, `${pendingFirstNotice} case(s) ready for notice issuance`)}</T>
        )}
        {pendingKhulasa > 0 && (
          <T>{bilingual(`${pendingKhulasa} प्रकरणांचा खुलासा प्रलंबित`, `${pendingKhulasa} case(s) awaiting khulasa`)}</T>
        )}
        {pendingReview > 0 && (
          <T>{bilingual(`${pendingReview} प्रकरणांची मुदत संपली - तपासणी आवश्यक`, `${pendingReview} case(s) expired - review needed`)}</T>
        )}
      </View>
    </Card>
  );
}
