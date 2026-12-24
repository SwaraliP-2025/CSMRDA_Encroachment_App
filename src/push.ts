import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { appwriteApi, backendConfigured } from './backend';

const PUSH_TOKEN_KEY = 'csmrda_expo_push_token';

export async function registerPushToken() {
  if (Platform.OS === 'web') return;
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    throw new Error('Push notifications are supported only on iOS and Android.');
  }
  if (!backendConfigured) throw new Error('Appwrite staff notification service is not configured.');

  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim();
  if (!projectId) throw new Error('Set EXPO_PUBLIC_EAS_PROJECT_ID before enabling push notifications.');

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Case expiry alerts',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Notification permission was not granted on this device.');
  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  await appwriteApi('push.register', { token: token.data, platform: Platform.OS });
  await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token.data);
}

export async function unregisterPushToken() {
  if (Platform.OS === 'web' || !backendConfigured) return;
  const token = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
  if (!token) return;
  await appwriteApi('push.unregister', { token });
  await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
}
