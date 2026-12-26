import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Case } from '../types';
import { backendConfigured } from '../backend';
import { queryClient } from '../queryClient';
import { parseApiError, getUserFriendlyErrorMessage } from '../errorHandling';

/**
 * API client for cases endpoint
 * Handles authentication and request/response formatting
 */
const casesAPI = {
  async listCases(): Promise<Case[]> {
    if (!backendConfigured) return [];
    
    try {
      const response = await fetch('/api/cases', {
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return response.json();
    } catch (error) {
      const apiError = parseApiError(error);
      console.error('Failed to fetch cases:', apiError);
      throw apiError;
    }
  },

  async getCase(id: string): Promise<Case> {
    if (!backendConfigured) {
      throw new Error('Backend not configured');
    }
    
    try {
      const response = await fetch(`/api/cases/${id}`, {
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return response.json();
    } catch (error) {
      const apiError = parseApiError(error);
      console.error(`Failed to fetch case ${id}:`, apiError);
      throw apiError;
    }
  },

  async createCase(payload: Omit<Case, 'id' | 'uniqueId'>): Promise<Case> {
    if (!backendConfigured) {
      throw new Error('Backend not configured');
    }
    
    try {
      const response = await fetch('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }
      
      return response.json();
    } catch (error) {
      const apiError = parseApiError(error);
      console.error('Failed to create case:', apiError);
      throw apiError;
    }
  },

  async updateCase(id: string, payload: Partial<Case>): Promise<Case> {
    if (!backendConfigured) {
      throw new Error('Backend not configured');
    }
    
    try {
      const response = await fetch(`/api/cases/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }
      
      return response.json();
    } catch (error) {
      const apiError = parseApiError(error);
      console.error(`Failed to update case ${id}:`, apiError);
      throw apiError;
    }
  },
};

/**
 * Query hook to fetch all cases with caching
 * Automatically refetches when connection is restored
 */
export function useCasesQuery() {
  return useQuery({
    queryKey: ['cases'],
    queryFn: casesAPI.listCases,
    enabled: backendConfigured,
  });
}

/**
 * Query hook to fetch a single case
 */
export function useCaseQuery(id: string | null) {
  return useQuery({
    queryKey: ['cases', id],
    queryFn: () => (id ? casesAPI.getCase(id) : Promise.reject('No case ID')),
    enabled: !!id && backendConfigured,
  });
}

/**
 * Mutation hook to create a new case
 * Automatically updates the cases cache
 */
export function useCreateCaseMutation() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: casesAPI.createCase,
    onSuccess: (newCase) => {
      // Add new case to cache
      queryClient.setQueryData(['cases'], (old: Case[] | undefined) => 
        old ? [...old, newCase] : [newCase]
      );
      // Invalidate to trigger refetch if needed
      queryClient.invalidateQueries({ queryKey: ['cases'] });
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error('Failed to create case:', message);
      // Error is handled by component via mutation.error
    },
  });
}

/**
 * Mutation hook to update a case
 * Automatically updates individual case cache
 */
export function useUpdateCaseMutation() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Case> }) =>
      casesAPI.updateCase(id, payload),
    onSuccess: (updatedCase) => {
      // Update individual case in cache
      queryClient.setQueryData(['cases', updatedCase.id], updatedCase);
      // Update in cases list
      queryClient.setQueryData(['cases'], (old: Case[] | undefined) =>
        old ? old.map((c) => (c.id === updatedCase.id ? updatedCase : c)) : [updatedCase]
      );
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error('Failed to update case:', message);
      // Error is handled by component via mutation.error
    },
  });
}

/**
 * Utility to manually invalidate cases cache (e.g., after background sync)
 */
export function invalidateCasesCache() {
  queryClient.invalidateQueries({ queryKey: ['cases'] });
}
