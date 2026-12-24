import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Btn, Card, H, Screen, T, bilingual } from '../src/ui';
import { colors } from '../src/theme';
import { StaffRole, useAuthStore } from '../src/auth';
import { appwriteApi, backendConfigured } from '../src/backend';
import { useLanguageStore, t } from '../src/i18n';

interface StaffAccount {
  id: string;
  email: string;
  role: StaffRole;
}

const roleOptions: StaffRole[] = ['admin', 'supervisor', 'officer', 'viewer'];

function localizedRole(role: StaffRole, language: 'mr' | 'en') {
  return role === 'admin'
    ? t('role.admin', language)
    : role === 'supervisor'
      ? t('role.supervisor', language)
      : role === 'officer'
        ? t('role.officer', language)
        : t('role.viewer', language);
}

export default function StaffRoles() {
  const language = useLanguageStore((s) => s.language);
  const role = useAuthStore((state) => state.role);
  const [accounts, setAccounts] = useState<StaffAccount[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAccounts = useCallback(async () => {
    if (!backendConfigured || role !== 'admin') return;
    setBusy(true);
    setError('');
    try {
      const data = await appwriteApi<StaffAccount[]>('staff.list');
      setAccounts(data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : String(loadError));
    } finally {
      setBusy(false);
    }
  }, [role]);

  useFocusEffect(useCallback(() => {
    void loadAccounts();
  }, [loadAccounts]));

  const setRole = async (account: StaffAccount, nextRole: StaffRole) => {
    if (!backendConfigured || nextRole === account.role) return;
    const confirmChange = async () => {
      setBusy(true);
      try {
        await appwriteApi('staff.setRole', { userId: account.id, role: nextRole });
        await loadAccounts();
      } catch (updateError) {
        Alert.alert(
          bilingual('भूमिका बदलता आली नाही', 'Could not change role'),
          updateError instanceof Error ? updateError.message : String(updateError),
        );
      } finally {
        setBusy(false);
      }
    };
    Alert.alert(
      bilingual('भूमिका बदला?', 'Change staff role?'),
      `${account.email}: ${localizedRole(account.role, language)} → ${localizedRole(nextRole, language)}`,
      [
        { text: bilingual('रद्द करा', 'Cancel'), style: 'cancel' },
        { text: bilingual('बदला', 'Change'), onPress: () => void confirmChange() },
      ],
    );
  };

  if (role !== 'admin') {
    return <Screen><Card><T>{bilingual('फक्त प्रशासक ही स्क्रीन वापरू शकतात.', 'Only admins can manage staff roles.')}</T></Card></Screen>;
  }

  return (
    <Screen>
      <Card>
        <H>{bilingual('कर्मचारी भूमिका', 'Staff roles')}</H>
        <T muted>{bilingual('Appwrite Console मधून खाती तयार करा आणि येथे भूमिका द्या.', 'Create staff accounts in the Appwrite Console; assign their CSMRDA roles here.')}</T>
        {!!error && <T style={{ color: colors.red }}>{error}</T>}
        <Btn label={busy ? bilingual('लोड होत आहे...', 'Loading...') : bilingual('यादी अद्ययावत करा', 'Refresh list')} kind="ghost" disabled={busy} onPress={() => void loadAccounts()} />
      </Card>
      {accounts.map((account) => (
        <Card key={account.id}>
          <T bold>{account.email}</T>
          <T muted>{localizedRole(account.role, language)}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {roleOptions.map((nextRole) => {
              const selected = account.role === nextRole;
              return (
                <Pressable
                  key={nextRole}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: busy }}
                  disabled={busy || selected}
                  onPress={() => setRole(account, nextRole)}
                  style={{ borderWidth: 1, borderColor: selected ? colors.navy : colors.line, backgroundColor: selected ? colors.navy : '#fff', borderRadius: 6, paddingVertical: 7, paddingHorizontal: 10, opacity: busy ? 0.5 : 1 }}
                >
                  <T style={{ color: selected ? '#fff' : colors.navy }}>
                    {localizedRole(nextRole, language)}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ))}
    </Screen>
  );
}
