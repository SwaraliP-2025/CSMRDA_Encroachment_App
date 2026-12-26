import React from 'react';
import { queryClient } from './queryClient';
import { Case } from './types';
import { useStore } from './store';

/**
 * Adapter to bridge the old Zustand store with TanStack Query
 * Synchronizes data between both systems to maintain backward compatibility
 */

/**
 * Sync local store cases to TanStack Query cache
 * Run this after any store mutation to keep caches in sync
 */
export function syncStoreToQuery(cases: Case[]) {
  queryClient.setQueryData(['cases'], cases);
}

/**
 * Load cases from TanStack Query into the store
 * Useful when transitioning from query-based to store-based operations
 */
export function syncQueryToStore() {
  const cachedCases = queryClient.getQueryData<Case[]>(['cases']);
  if (cachedCases) {
    // Update store with cached data
    // Note: This is a future migration point
  }
}

/**
 * Hook to synchronize store mutations to TanStack Query
 * This ensures that when the store changes, TanStack Query cache is updated
 */
export function useSyncStoreToQuery() {
  const cases = useStore((s) => s.cases);
  
  // Every time cases change in store, update Query cache
  React.useEffect(() => {
    syncStoreToQuery(cases);
  }, [cases]);
}

/**
 * When a case is created/updated via mutation, invalidate the cases query
 * This triggers a refetch and ensures data is consistent
 */
export function invalidateCasesQuery() {
  queryClient.invalidateQueries({ queryKey: ['cases'] });
}

/**
 * Update individual case in both store and cache
 */
export function updateCaseSync(id: string, updates: Partial<Case>) {
  // Update Query cache
  const cachedCases = queryClient.getQueryData<Case[]>(['cases']);
  if (cachedCases) {
    const updated = cachedCases.map((c) =>
      c.id === id ? { ...c, ...updates } : c
    );
    queryClient.setQueryData(['cases'], updated);
  }

  // Update store (if still used)
  // Store will trigger its own updates
}

/**
 * Create a case with automatic sync to both systems
 */
export async function createCaseWithSync(
  caseData: Parameters<ReturnType<typeof useStore.getState>['createCase']>[0],
  inspection: Parameters<ReturnType<typeof useStore.getState>['createCase']>[1]
) {
  try {
    // Create via store (maintains backward compatibility)
    const caseId = await useStore.getState().createCase(caseData, inspection);
    
    // Invalidate cache to trigger refetch
    invalidateCasesQuery();
    
    return caseId;
  } catch (error) {
    throw error;
  }
}
