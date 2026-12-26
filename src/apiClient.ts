import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ApiError } from './errorHandling';

/**
 * Typed REST client prepared for the self-hosted Next.js + Prisma + PostgreSQL
 * backend under `backend/`.
 *
 * Keeps access tokens in memory and stores rotating refresh tokens in the
 * platform secure store (Android Keystore / iOS Keychain) as required by
 * `backend/README.md`. On web, refresh tokens stay in memory only.
 */

const REFRESH_TOKEN_KEY = 'csmrda_pg_refresh_token';
const rawBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, '') ?? '';

function isAllowedApiUrl(value: string): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    if (url.username || url.password) return false;
    if (url.protocol === 'https:') return true;
    // Allow plain HTTP only for local development targets.
    if (__DEV__ && url.protocol === 'http:') {
      return ['localhost', '127.0.0.1', '10.0.2.2'].includes(url.hostname);
    }
    return false;
  } catch {
    return false;
  }
}

export const postgresApiBaseUrl = isAllowedApiUrl(rawBaseUrl) ? rawBaseUrl : '';
export const postgresApiConfigured = Boolean(postgresApiBaseUrl);
export const postgresApiConfigError = rawBaseUrl && !postgresApiBaseUrl
  ? 'EXPO_PUBLIC_API_BASE_URL must use HTTPS (HTTP is only allowed for localhost/10.0.2.2 in development).'
  : 'PostgreSQL API backend is not configured (set EXPO_PUBLIC_API_BASE_URL).';

// --- Backend DTO types (mirror backend/prisma/schema.prisma & backend/src/lib/schemas.ts) ---

export type BackendUserRole = 'SITE_VISITOR' | 'ADMIN';
export type BackendCaseStatus = 'OPEN' | 'CLOSED';

export interface BackendUserSummary {
  id: string;
  email: string;
  name: string;
  role: BackendUserRole;
}

export interface BackendUser extends BackendUserSummary {
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BackendTokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: string;
  user: BackendUserSummary;
}

export interface BackendVillageRef {
  id: string;
  name: string;
  taluka: string | null;
  district: string | null;
}

export interface BackendCase {
  id: string;
  referenceNumber: string | null;
  title: string;
  description: string | null;
  locationDescription: string | null;
  surveyNumber: string | null;
  plotNumber: string | null;
  latitude: number | null;
  longitude: number | null;
  status: BackendCaseStatus;
  villageId: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  village: BackendVillageRef;
  createdBy: { id: string; name: string };
}

export interface CreateBackendCaseInput {
  title: string;
  description?: string | null;
  locationDescription?: string | null;
  surveyNumber?: string | null;
  plotNumber?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  villageId: string;
}

export type UpdateBackendCaseInput = Partial<CreateBackendCaseInput>;

export interface CreateBackendUserInput {
  name: string;
  email: string;
  phone?: string | null;
  password: string;
  role: BackendUserRole;
}

export interface UpdateBackendUserInput {
  name?: string;
  phone?: string | null;
  password?: string;
  role?: BackendUserRole;
  isActive?: boolean;
}

export interface BackendDashboardSummary {
  generatedAt: string;
  totalCases: number;
  casesByStatus: Record<string, number>;
  totalNotices: number;
  noticesByNumber: { 1: number; 2: number; 3: number };
  first_notice_count: number;
}

// --- Token lifecycle (in-memory access token + SecureStore rotating refresh token) ---

let accessToken: string | null = null;
let accessTokenExpiresAt = 0;
let memoryRefreshToken: string | null = null;
let refreshInFlight: Promise<BackendTokenResponse | null> | null = null;

async function storeRefreshToken(token: string | null): Promise<void> {
  memoryRefreshToken = token;
  if (Platform.OS === 'web') return;
  if (token) {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
  } else {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  }
}

async function readRefreshToken(): Promise<string | null> {
  if (memoryRefreshToken) return memoryRefreshToken;
  if (Platform.OS === 'web') return null;
  const stored = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  memoryRefreshToken = stored;
  return stored;
}

function applyTokenResponse(tokens: BackendTokenResponse): void {
  accessToken = tokens.accessToken;
  // Refresh 30 seconds early to avoid race conditions with expiry.
  accessTokenExpiresAt = Date.now() + Math.max(0, tokens.expiresIn - 30) * 1000;
}

export async function clearApiTokens(): Promise<void> {
  accessToken = null;
  accessTokenExpiresAt = 0;
  await storeRefreshToken(null);
}

function ensureConfigured(): string {
  if (!postgresApiBaseUrl) {
    throw new ApiError(0, null, postgresApiConfigError);
  }
  return postgresApiBaseUrl;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json() as { error?: string; message?: string };
    return body.error || body.message || response.statusText || `HTTP ${response.status}`;
  } catch {
    return response.statusText || `HTTP ${response.status}`;
  }
}

/**
 * Single-flight refresh lock prevents concurrent 401 responses from sending
 * the same rotating refresh token twice (which would revoke the token family).
 */
export async function refreshMobileSession(): Promise<BackendTokenResponse | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = await readRefreshToken();
    if (!refreshToken) return null;

    const baseUrl = ensureConfigured();
    const response = await fetch(`${baseUrl}/api/auth/mobile/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        await clearApiTokens();
        return null;
      }
      throw new ApiError(response.status, response, await readErrorMessage(response));
    }

    const tokens = await response.json() as BackendTokenResponse;
    applyTokenResponse(tokens);
    await storeRefreshToken(tokens.refreshToken);
    return tokens;
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  options: { auth?: boolean; retryOn401?: boolean } = {},
): Promise<T> {
  const baseUrl = ensureConfigured();
  const useAuth = options.auth !== false;
  const retryOn401 = options.retryOn401 !== false;

  if (useAuth && (!accessToken || Date.now() >= accessTokenExpiresAt)) {
    await refreshMobileSession();
  }

  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (useAuth && accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });

  if (response.status === 401 && useAuth && retryOn401) {
    const refreshed = await refreshMobileSession();
    if (refreshed) {
      return apiRequest<T>(path, init, { auth: useAuth, retryOn401: false });
    }
  }

  if (!response.ok) {
    const message = await readErrorMessage(response);
    throw new ApiError(response.status, response, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

// --- Public API surface ---

export const postgresAuthApi = {
  async login(email: string, password: string): Promise<BackendTokenResponse> {
    const tokens = await apiRequest<BackendTokenResponse>(
      '/api/auth/mobile/login',
      {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      },
      { auth: false, retryOn401: false },
    );
    applyTokenResponse(tokens);
    await storeRefreshToken(tokens.refreshToken);
    return tokens;
  },

  refresh: refreshMobileSession,

  async logout(): Promise<void> {
    const refreshToken = await readRefreshToken();
    try {
      if (refreshToken && postgresApiBaseUrl) {
        await fetch(`${postgresApiBaseUrl}/api/auth/mobile/logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
      }
    } finally {
      await clearApiTokens();
    }
  },
};

export const postgresCasesApi = {
  async list(): Promise<BackendCase[]> {
    const data = await apiRequest<{ cases: BackendCase[] }>('/api/cases');
    return data.cases;
  },

  async getById(caseId: string): Promise<BackendCase> {
    const data = await apiRequest<{ case: BackendCase }>(`/api/cases/${encodeURIComponent(caseId)}`);
    return data.case;
  },

  async create(input: CreateBackendCaseInput): Promise<BackendCase> {
    const data = await apiRequest<{ case: BackendCase }>('/api/cases', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return data.case;
  },

  async update(caseId: string, input: UpdateBackendCaseInput): Promise<BackendCase> {
    const data = await apiRequest<{ case: BackendCase }>(`/api/cases/${encodeURIComponent(caseId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return data.case;
  },
};

export const postgresAdminApi = {
  async listUsers(): Promise<BackendUser[]> {
    const data = await apiRequest<{ users: BackendUser[] }>('/api/admin/users');
    return data.users;
  },

  async createUser(input: CreateBackendUserInput): Promise<BackendUser> {
    const data = await apiRequest<{ user: BackendUser }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return data.user;
  },

  async updateUser(userId: string, input: UpdateBackendUserInput): Promise<BackendUser> {
    const data = await apiRequest<{ user: BackendUser }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return data.user;
  },

  async getDashboardSummary(): Promise<BackendDashboardSummary> {
    return apiRequest<BackendDashboardSummary>('/api/admin/dashboard/summary');
  },
};
