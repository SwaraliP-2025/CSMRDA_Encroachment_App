import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { BackendCase } from '../apiClient';
import { postgresApiConfigured } from '../apiClient';
import { useCasesQuery } from './useCases';

/**
 * Hook that combines TanStack Query with automatic background sync.
 * Handles:
 * - Initial fetch from backend
 * - Periodic background refresh
 * - Refetch on window focus / online (web) or app resume (mobile)
 * - Automatic retry on connection restore
 */
export function useCasesWithSync() {
  const queryClient = useQueryClient();
  const casesQuery = useCasesQuery();

  // Set up automatic refetch when connection is restored (web) or app returns to foreground (native)
  useEffect(() => {
    if (!postgresApiConfigured) return;

    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const handleOnline = () => {
        queryClient.invalidateQueries({ queryKey: ['cases'] });
      };
      window.addEventListener('online', handleOnline);
      return () => {
        window.removeEventListener('online', handleOnline);
      };
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        queryClient.invalidateQueries({ queryKey: ['cases'] });
      }
    });
    return () => {
      subscription.remove();
    };
  }, [queryClient]);

  // Set up periodic sync (every 5 minutes when in foreground)
  useEffect(() => {
    if (!postgresApiConfigured) return;

    const syncInterval = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
    }, 5 * 60 * 1000); // 5 minutes

    return () => clearInterval(syncInterval);
  }, [queryClient]);

  return casesQuery;
}

/**
 * Hook to get cached cases without refetching
 * Useful when you need data but don't want network requests
 */
export function useCasesCached(): BackendCase[] {
  const queryClient = useQueryClient();
  const cached = queryClient.getQueryData<BackendCase[]>(['cases']);
  return cached || [];
}

/**
 * Utility to manually trigger a sync
 */
export function useSyncCases() {
  const queryClient = useQueryClient();
  
  return async () => {
    console.log('Manual sync triggered');
    return queryClient.invalidateQueries({ queryKey: ['cases'] });
  };
}
