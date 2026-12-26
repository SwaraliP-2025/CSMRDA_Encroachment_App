import { QueryClient } from '@tanstack/react-query';

/**
 * TanStack Query client configuration
 * Handles caching, retries, and background sync
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Keep data fresh for 5 minutes
      staleTime: 5 * 60 * 1000,
      // Cache data for 10 minutes even if stale
      gcTime: 10 * 60 * 1000,
      // Retry failed requests 2 times with exponential backoff
      retry: 2,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      // Don't refetch on mount if data is fresh
      refetchOnMount: 'stale',
      // Refetch when window regains focus (important for field app)
      refetchOnWindowFocus: true,
      // Refetch when connection is re-established
      refetchOnReconnect: true,
    },
    mutations: {
      // Retry mutations once on failure
      retry: 1,
      retryDelay: 1000,
    },
  },
});
