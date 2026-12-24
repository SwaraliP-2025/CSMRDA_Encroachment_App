import { useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, Field, H, Screen, T, bilingual } from '../src/ui';
import { backendConfigIncomplete, backendConfigured } from '../src/backend';
import { useAuthStore } from '../src/auth';
import { useLanguageStore } from '../src/i18n';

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

  return (
    <Screen>
      <Card>
        <H>{bilingual('कर्मचारी लॉगिन', 'Staff sign-in')}</H>
        {!backendConfigured ? (
          <T>{backendConfigIncomplete
            ? bilingual('सामायिक प्रणालीशी जोडणी पूर्ण नाही. सर्व आवश्यक backend settings तपासा.', 'The shared-system configuration is incomplete. Check all required backend settings.')
            : bilingual('नोंदींसाठी सामायिक backend सेटअप आवश्यक आहे.', 'A shared backend must be configured before records can be accessed.')}</T>
        ) : (
          <>
            <T muted>{language === 'mr' ? 'प्रवेश अधिकृत ईमेल आणि कार्यालयाने तयार केलेल्या खात्याद्वारेच आहे.' : 'Access requires an authorized email account provisioned by the office.'}</T>
            {!!authError && <T style={{ color: '#B42318' }}>{authError}</T>}
            <Field label={bilingual('अधिकृत ईमेल', 'Official email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <Field label={bilingual('पासवर्ड', 'Password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="password" />
            <Btn label={busy ? (language === 'mr' ? 'प्रवेश करत आहे...' : 'Signing in...') : bilingual('लॉगिन करा', 'Sign in')} disabled={busy} onPress={() => void submit()} />
            <T muted>{bilingual('भूमिका', 'Roles')}: {bilingual('मुख्य प्रशासक', 'Main administrator')} · {bilingual('पर्यवेक्षक', 'Supervisor')} · {bilingual('क्षेत्रीय अधिकारी', 'Field officer')} · {bilingual('वाचक', 'Read-only viewer')}</T>
          </>
        )}
      </Card>
    </Screen>
  );
}
