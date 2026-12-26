import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, Field, H, Screen, T, bilingual } from '../src/ui';
import { backendConfigIncomplete, backendConfigured } from '../src/backend';
import { useAuthStore, demoCredentials, localDemoMode } from '../src/auth';
import { useLanguageStore } from '../src/i18n';
import { colors } from '../src/theme';

export default function Login() {
  const language = useLanguageStore((state) => state.language);
  const router = useRouter();
  const signIn = useAuthStore((state) => state.signIn);
  const authError = useAuthStore((state) => state.error);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      Alert.alert(bilingual('ईमेल आणि पासवर्ड आवश्यक आहेत', 'Email and password are required'));
      return;
    }
    setBusy(true);
    try {
      await signIn(email, password);
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert(
        bilingual('लॉगिन झाले नाही', 'Sign-in failed'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setBusy(false);
    }
  };

  const quickDemoLogin = async (demoEmail: string) => {
    setBusy(true);
    try {
      const demoUser = demoCredentials[demoEmail];
      if (demoUser) {
        setEmail(demoEmail);
        setPassword(demoUser.password);
        await signIn(demoEmail, demoUser.password);
        router.replace('/(tabs)');
      }
    } catch (error) {
      Alert.alert(
        bilingual('लॉगिन झाले नाही', 'Sign-in failed'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
        <Card>
          <H>{bilingual('कर्मचारी लॉगिन', 'Staff sign-in')}</H>
          {!backendConfigured ? (
            <>
              {localDemoMode ? (
                <>
                  <T style={{ marginBottom: 12, color: colors.navy, fontWeight: '600' }}>
                    {bilingual('डेमो मोड - परीक्षणासाठी किंवा उत्पादन backend वरील साक्षरांसह साइन इन करा', 'Demo Mode - for testing or sign in with production credentials')}
                  </T>
                  <T muted style={{ marginBottom: 16 }}>{language === 'mr' ? 'खाली डेमो खाते निवडा किंवा आपली साक्षरे प्रविष्ट करा.' : 'Select a demo account below or enter your credentials.'}</T>
                </>
              ) : (
                <T>{backendConfigIncomplete
                  ? bilingual('सामायिक प्रणालीशी जोडणी पूर्ण नाही. सर्व आवश्यक backend settings तपासा.', 'The shared-system configuration is incomplete. Check all required backend settings.')
                  : bilingual('नोंदींसाठी सामायिक backend सेटअप आवश्यक आहे.', 'A shared backend must be configured before records can be accessed.')}</T>
              )}

              {!!authError && <T style={{ color: '#B42318', marginBottom: 12 }}>{authError}</T>}

              <Field label={bilingual('अधिकृत ईमेल', 'Official email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
              <Field label={bilingual('पासवर्ड', 'Password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="password" />
              <Btn label={busy ? (language === 'mr' ? 'प्रवेश करत आहे...' : 'Signing in...') : bilingual('लॉगिन करा', 'Sign in')} disabled={busy} onPress={() => void submit()} />

              {localDemoMode && (
                <>
                  <View style={{ marginVertical: 16, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 16 }}>
                    <T style={{ fontWeight: '600', marginBottom: 12 }}>{bilingual('डेमो खाते (परीक्षणासाठी)', 'Demo Accounts (for testing)')}</T>
                    {Object.entries(demoCredentials).map(([email, cred]) => (
                      <Btn
                        key={email}
                        label={`${cred.name} (${email})`}
                        onPress={() => void quickDemoLogin(email)}
                        disabled={busy}
                        style={{
                          marginBottom: 8,
                          backgroundColor: colors.card,
                          borderColor: colors.navy,
                          borderWidth: 1,
                        }}
                      />
                    ))}
                    <T muted style={{ marginTop: 12, fontSize: 12 }}>
                      {language === 'mr'
                        ? 'डेमो खाते स्थानीय परीक्षणासाठी आहेत. प्रत्येक भूमिका वेगवेगळे अनुमती आणि डैशबोर्ड दृश्य दर्शवते.'
                        : 'Demo accounts are for local testing. Each role shows different permissions and dashboard views.'}
                    </T>
                  </View>
                </>
              )}

              <T muted style={{ marginTop: 16 }}>{bilingual('भूमिका', 'Roles')}: {bilingual('मुख्य प्रशासक', 'Admin')} · {bilingual('पर्यवेक्षक', 'Supervisor')} · {bilingual('क्षेत्रीय अधिकारी', 'Officer')} · {bilingual('वाचक', 'Viewer')}</T>
            </>
          ) : (
            <>
              <T muted>{language === 'mr' ? 'प्रवेश अधिकृत ईमेल आणि कार्यालयाने तयार केलेल्या खात्याद्वारेच आहे.' : 'Access requires an authorized email account provisioned by the office.'}</T>
              {!!authError && <T style={{ color: '#B42318' }}>{authError}</T>}
              <Field label={bilingual('अधिकृत ईमेल', 'Official email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
              <Field label={bilingual('पासवर्ड', 'Password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="password" />
              <Btn label={busy ? (language === 'mr' ? 'प्रवेश करत आहे...' : 'Signing in...') : bilingual('लॉगिन करा', 'Sign in')} disabled={busy} onPress={() => void submit()} />
            </>
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}
