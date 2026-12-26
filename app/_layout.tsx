import { useEffect, useRef } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { useRouter, useSegments, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../src/theme';
import { BackBrandLeft, BrandHeader, MaharashtraHeaderMark } from '../src/BrandHeader';
import { account, backendConfigIncomplete, backendConfigured } from '../src/backend';
import { useAuthStore } from '../src/auth';
import { useStore } from '../src/store';
import { registerPushToken } from '../src/push';
import { refreshLocalExpiryAlerts } from '../src/notify';
import { useLanguageStore } from '../src/i18n';
import { QueryProvider } from '../src/QueryProvider';
import { ErrorBoundary } from '../src/ErrorBoundary';

export default function RootLayout() {
  const language = useLanguageStore((state) => state.language);
  const router = useRouter();
  const segments = useSegments();
  const initialized = useAuthStore((state) => state.initialized);
  const userId = useAuthStore((state) => state.userId);
  const initialize = useAuthStore((state) => state.initialize);
  const syncError = useStore((state) => state.syncError);
  const cases = useStore((state) => state.cases);
  const shownSyncError = useRef('');

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (!backendConfigured || !initialized) return;
    if (userId) void useStore.getState().loadRemoteCases();
    else useStore.getState().clearCasesForSignedOutUser();
  }, [initialized, userId]);

  useEffect(() => {
    if (!backendConfigured || !userId) return;
    void registerPushToken().then(
      () => useStore.getState().setNotificationError(null),
      (error: unknown) => useStore.getState().setNotificationError(error instanceof Error ? error.message : String(error)),
    );
  }, [userId]);

  useEffect(() => {
    if (!backendConfigured || !userId) return;
    void account.updatePrefs({ preferredLanguage: language }).catch((error: unknown) => {
      Alert.alert(
        language === 'mr' ? 'भाषा जतन झाली नाही' : 'Could not save language',
        error instanceof Error ? error.message : String(error),
      );
    });
  }, [language, userId]);

  useEffect(() => {
    if (backendConfigured || !initialized) return;
    void refreshLocalExpiryAlerts(useStore.getState().cases).catch((error: unknown) => {
      useStore.getState().setNotificationError(error instanceof Error ? error.message : String(error));
    });
  }, [cases, initialized, language]);

  useEffect(() => {
    if (!syncError) {
      shownSyncError.current = '';
      return;
    }
    if (syncError !== shownSyncError.current) {
      shownSyncError.current = syncError;
      Alert.alert(language === 'mr' ? 'सामायिक प्रकरण समक्रमित झाले नाही' : 'Shared case sync failed', syncError);
    }
  }, [language, syncError]);

  useEffect(() => {
    if ((!backendConfigured && !backendConfigIncomplete) || !initialized) return;
    const onLoginScreen = segments[0] === 'login';
    if (!userId && !onLoginScreen) router.replace('/login');
    if (userId && onLoginScreen) router.replace('/(tabs)');
  }, [initialized, router, segments, userId]);

  if (backendConfigured && !initialized) {
    return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.bg }}><ActivityIndicator color={colors.navy} /></View>;
  }

  return (
    <ErrorBoundary>
      <QueryProvider>
        <>
          <StatusBar style="light" />
          <Stack screenOptions={{
            headerStyle: { backgroundColor: colors.navy },
            headerTintColor: '#fff',
            headerTitleAlign: 'center',
            headerTitle: () => <BrandHeader />,
            headerLeft: ({ canGoBack }) => <BackBrandLeft canGoBack={canGoBack} />,
            headerRight: () => <MaharashtraHeaderMark />,
          }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ title: language === 'mr' ? 'कर्मचारी लॉगिन' : 'Staff sign-in' }} />
            <Stack.Screen name="users" options={{ title: language === 'mr' ? 'वापरकर्ता भूमिका' : 'Staff roles' }} />
            <Stack.Screen name="case/[id]" options={{ title: language === 'mr' ? 'प्रकरण तपशील' : 'Case details' }} />
            <Stack.Screen name="new" options={{ title: language === 'mr' ? 'स्थळ पाहणी' : 'Site inspection', presentation: 'modal' }} />
            <Stack.Screen name="site-visit" options={{ title: language === 'mr' ? 'स्थळ पाहणी मार्गदर्शन' : 'Site visit guidance' }} />
            <Stack.Screen name="check-documents" options={{ title: language === 'mr' ? 'कागदपत्रे तपासा' : 'Check documents' }} />
            <Stack.Screen name="legacy" options={{ title: language === 'mr' ? 'ऐतिहासिक प्रकरणे' : 'Historical records' }} />
            <Stack.Screen name="legacy-import" options={{ title: language === 'mr' ? 'ऐतिहासिक नोंदी आयात' : 'Import historical records' }} />
            <Stack.Screen name="gis" options={{ title: language === 'mr' ? 'CSMRDA GIS नकाशा' : 'CSMRDA GIS map' }} />
          </Stack>
        </>
      </QueryProvider>
    </ErrorBoundary>
  );
}
