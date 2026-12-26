import { create } from 'zustand';
import { AppwriteException } from 'react-native-appwrite';
import { account, backendConfigIncomplete, backendConfigured, backendConfigurationError } from './backend';
import { unregisterPushToken } from './push';

export type StaffRole = 'admin' | 'supervisor' | 'officer' | 'viewer';
const validRoles: StaffRole[] = ['admin', 'supervisor', 'officer', 'viewer'];

/** Permission matrix for role-based access control */
export const rolePermissions: Record<StaffRole, {
  canViewCases: boolean;
  canCreateCase: boolean;
  canIssueNotices: boolean;
  canRecordCompliance: boolean;
  canRecordSiteVisit: boolean;
  canUploadDocuments: boolean;
  canStartPanchnama: boolean;
  canViewAnalytics: boolean;
  canManageUsers: boolean;
  canViewAlerts: boolean;
}> = {
  admin: {
    canViewCases: true, canCreateCase: false, canIssueNotices: false, canRecordCompliance: false,
    canRecordSiteVisit: false, canUploadDocuments: false, canStartPanchnama: false,
    canViewAnalytics: true, canManageUsers: true, canViewAlerts: false,
  },
  supervisor: {
    canViewCases: true, canCreateCase: false, canIssueNotices: false, canRecordCompliance: false,
    canRecordSiteVisit: false, canUploadDocuments: false, canStartPanchnama: false,
    canViewAnalytics: true, canManageUsers: false, canViewAlerts: true,
  },
  officer: {
    canViewCases: true, canCreateCase: true, canIssueNotices: true, canRecordCompliance: true,
    canRecordSiteVisit: true, canUploadDocuments: true, canStartPanchnama: true,
    canViewAnalytics: false, canManageUsers: false, canViewAlerts: true,
  },
  viewer: {
    canViewCases: true, canCreateCase: false, canIssueNotices: false, canRecordCompliance: false,
    canRecordSiteVisit: false, canUploadDocuments: false, canStartPanchnama: false,
    canViewAnalytics: false, canManageUsers: false, canViewAlerts: false,
  },
};

/** Demo credentials for testing without backend */
export const demoCredentials: Record<string, { password: string; role: StaffRole; name: string }> = {
  'officer@demo.com': {
    password: 'Officer@123',
    role: 'officer',
    name: 'Field Officer Demo',
  },
  'supervisor@demo.com': {
    password: 'Supervisor@123',
    role: 'supervisor',
    name: 'Supervisor Demo',
  },
  'admin@demo.com': {
    password: 'Admin@123',
    role: 'admin',
    name: 'Admin Demo',
  },
  'viewer@demo.com': {
    password: 'Viewer@123',
    role: 'viewer',
    name: 'Read-Only Viewer Demo',
  },
};

interface AuthState {
  initialized: boolean;
  userId: string | null;
  email: string | null;
  role: StaffRole | null;
  error: string | null;
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  demoSignIn?: (email: string) => Promise<void>;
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
      // Demo mode: check demo credentials
      if (localDemoMode) {
        const demoUser = demoCredentials[email.toLowerCase().trim()];
        if (!demoUser || demoUser.password !== password) {
          throw new Error('Invalid demo credentials. Check email and password.');
        }
        set({
          userId: `demo-${demoUser.role}`,
          email: email.toLowerCase().trim(),
          role: demoUser.role,
          error: null,
        });
        return;
      }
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
    if (backendConfigured) {
      await unregisterPushToken();
      await account.deleteSession({ sessionId: 'current' });
    }
    set({ userId: null, email: null, role: null, error: null });
  },

  demoSignIn: async (email: string) => {
    const demoUser = demoCredentials[email.toLowerCase().trim()];
    if (!demoUser) {
      throw new Error('Invalid demo email.');
    }
    set({
      userId: `demo-${demoUser.role}`,
      email: email.toLowerCase().trim(),
      role: demoUser.role,
      error: null,
    });
  },
}));

export const localDemoMode = !backendConfigured && !backendConfigIncomplete;

export function canWrite(role: StaffRole | null) {
  return localDemoMode || (backendConfigured && !backendConfigIncomplete && role === 'officer');
}

/** Check if user has specific permission */
export function hasPermission(role: StaffRole | null, permission: keyof typeof rolePermissions[StaffRole]) {
  if (!role) return false;
  return rolePermissions[role][permission];
}

/** Get all actions allowed for a role */
export function getPermissionsForRole(role: StaffRole | null) {
  if (!role) return rolePermissions.viewer;
  return rolePermissions[role];
}
