import { useQuery } from '@tanstack/react-query';

/**
 * Hook to get overall sync status
 * Shows if any queries are currently fetching data from the server
 */
export function useSyncStatus() {
  // This is a simple example - in a real app, you'd want to track
  // multiple queries and aggregate their status
  
  return useQuery({
    queryKey: ['syncStatus'],
    queryFn: () => ({
      isSyncing: false,
      lastSyncTime: Date.now(),
      nextSyncTime: Date.now() + 5 * 60 * 1000,
    }),
    enabled: false, // We update this manually
  });
}

/**
 * Hook to get connection status
 */
export function useConnectionStatus() {
  return {
    isOnline: typeof navigator !== 'undefined' && navigator.onLine,
    isSlowConnection: typeof navigator !== 'undefined' && 'connection' in navigator,
  };
}
