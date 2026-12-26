import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Case } from '../types';
import { backendConfigured } from '../backend';
import { useCasesQuery } from './useCases';

/**
 * Hook that combines TanStack Query with automatic background sync
 * Handles:
 * - Initial fetch from backend
 * - Periodic background refresh
 * - Refetch on window focus (web) or app resume (mobile)
 * - Automatic retry on connection restore
 */
export function useCasesWithSync() {
  const queryClient = useQueryClient();
  const casesQuery = useCasesQuery();

  // Set up automatic refetch when connection is restored
  useEffect(() => {
    const handleOnline = () => {
      console.log('Connection restored, syncing cases...');
      queryClient.invalidateQueries({ queryKey: ['cases'] });
    };

    const handleOffline = () => {
      console.log('Connection lost, using cached cases...');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [queryClient]);

  // Set up periodic sync (every 5 minutes when in foreground)
  useEffect(() => {
    if (!backendConfigured) return;

    const syncInterval = setInterval(() => {
      console.log('Background sync: checking for case updates...');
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
export function useCasesCached() {
  const queryClient = useQueryClient();
  const cached = queryClient.getQueryData<Case[]>(['cases']);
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
