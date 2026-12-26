import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BackendCase,
  CreateBackendCaseInput,
  UpdateBackendCaseInput,
  postgresApiConfigured,
  postgresCasesApi,
} from '../apiClient';
import { queryClient } from '../queryClient';
import { parseApiError } from '../errorHandling';

/**
 * TanStack Query hooks for the Next.js + Prisma + PostgreSQL backend API.
 * Uses `src/apiClient.ts` (configurable EXPO_PUBLIC_API_BASE_URL + Bearer token
 * auth with rotating refresh tokens) instead of relative cookie fetches.
 */
const casesAPI = {
  async listCases(): Promise<BackendCase[]> {
    if (!postgresApiConfigured) return [];
    try {
      return await postgresCasesApi.list();
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async getCase(id: string): Promise<BackendCase> {
    try {
      return await postgresCasesApi.getById(id);
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async createCase(payload: CreateBackendCaseInput): Promise<BackendCase> {
    try {
      return await postgresCasesApi.create(payload);
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async updateCase(id: string, payload: UpdateBackendCaseInput): Promise<BackendCase> {
    try {
      return await postgresCasesApi.update(id, payload);
    } catch (error) {
      throw parseApiError(error);
    }
  },
};

/**
 * Query hook to fetch all cases from the PostgreSQL backend API.
 */
export function useCasesQuery() {
  return useQuery({
    queryKey: ['cases'],
    queryFn: casesAPI.listCases,
    enabled: postgresApiConfigured,
  });
}

/**
 * Query hook to fetch a single case by ID.
 */
export function useCaseQuery(id: string | null) {
  return useQuery({
    queryKey: ['cases', id],
    queryFn: () => (id ? casesAPI.getCase(id) : Promise.reject(new Error('No case ID'))),
    enabled: !!id && postgresApiConfigured,
  });
}

/**
 * Mutation hook to create a new case.
 */
export function useCreateCaseMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: casesAPI.createCase,
    onSuccess: (newCase) => {
      qc.setQueryData<BackendCase[]>(['cases'], (old) => (old ? [newCase, ...old] : [newCase]));
      qc.invalidateQueries({ queryKey: ['cases'] });
    },
  });
}

/**
 * Mutation hook to update an open case owned by the signed-in site visitor.
 */
export function useUpdateCaseMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateBackendCaseInput }) =>
      casesAPI.updateCase(id, payload),
    onSuccess: (updatedCase) => {
      qc.setQueryData(['cases', updatedCase.id], updatedCase);
      qc.setQueryData<BackendCase[]>(['cases'], (old) =>
        old ? old.map((c) => (c.id === updatedCase.id ? updatedCase : c)) : [updatedCase],
      );
    },
  });
}

/**
 * Utility to manually invalidate cases cache (e.g., after background sync).
 */
export function invalidateCasesCache() {
  queryClient.invalidateQueries({ queryKey: ['cases'] });
}
