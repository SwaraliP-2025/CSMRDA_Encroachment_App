import { create } from 'zustand';
import { AppwriteException } from 'react-native-appwrite';
import { account, backendConfigIncomplete, backendConfigured, backendConfigurationError } from './backend';
import { unregisterPushToken } from './push';

export type StaffRole = 'admin' | 'supervisor' | 'officer' | 'viewer';
const validRoles: StaffRole[] = ['admin', 'supervisor', 'officer', 'viewer'];

interface AuthState {
  initialized: boolean;
  userId: string | null;
  email: string | null;
  role: StaffRole | null;
  error: string | null;
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

function roleFromLabels(labels: string[]): StaffRole {
  const roles = labels.filter((label): label is StaffRole => validRoles.includes(label as StaffRole));
  if (roles.length !== 1) {
    throw new Error('This account must have exactly one CSMRDA role label. Contact an administrator.');
  }
  return roles[0];
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export const useAuthStore = create<AuthState>((set) => ({
  initialized: !backendConfigured,
  userId: null,
  email: null,
  role: null,
  error: null,

  initialize: async () => {
    if (!backendConfigured) {
      set({ initialized: true });
      return;
    }
    try {
      const user = await account.get();
      const role = roleFromLabels(user.labels);
      set({ userId: user.$id, email: user.email || null, role, initialized: true, error: null });
    } catch (error) {
      const message = error instanceof AppwriteException && error.code === 401
        ? null
        : errorMessage(error);
      set({ userId: null, email: null, role: null, initialized: true, error: message });
    }
  },

  signIn: async (email, password) => {
    if (!backendConfigured || backendConfigIncomplete) {
      throw new Error(backendConfigurationError);
    }
    try {
      await account.createEmailPasswordSession({ email: email.trim(), password });
      const user = await account.get();
      const role = roleFromLabels(user.labels);
      set({ userId: user.$id, email: user.email || null, role, error: null });
    } catch (error) {
      try {
        await account.deleteSession({ sessionId: 'current' });
      } catch {
        // The rejected session may not have been created.
      }
      const message = errorMessage(error);
      set({ userId: null, email: null, role: null, error: message });
      throw new Error(`Sign-in failed: ${message}`);
    }
  },

  signOut: async () => {
    if (!backendConfigured) return;
    await unregisterPushToken();
    await account.deleteSession({ sessionId: 'current' });
    set({ userId: null, email: null, role: null, error: null });
  },
}));

export const localDemoMode = !backendConfigured && !backendConfigIncomplete;

export function canWrite(role: StaffRole | null) {
  return localDemoMode || (backendConfigured && !backendConfigIncomplete && role === 'officer');
}
