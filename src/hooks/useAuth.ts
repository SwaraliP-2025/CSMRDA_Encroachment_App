import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../auth';

/**
 * Mutation hook for sign-in
 * Updates auth store and invalidates user data on success
 */
export function useSignInMutation() {
  const queryClient = useQueryClient();
  const signIn = useAuthStore((state) => state.signIn);

  return useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      await signIn(email, password);
    },
    onSuccess: () => {
      // Invalidate all queries when user signs in
      // Fresh data will be refetched
      queryClient.invalidateQueries();
    },
    onError: (error) => {
      console.error('Sign-in failed:', error);
    },
  });
}

/**
 * Mutation hook for sign-out
 * Clears all cached data
 */
export function useSignOutMutation() {
  const queryClient = useQueryClient();
  const signOut = useAuthStore((state) => state.signOut);

  return useMutation({
    mutationFn: async () => {
      await signOut();
    },
    onSuccess: () => {
      // Clear all cached data when user signs out
      queryClient.clear();
    },
    onError: (error) => {
      console.error('Sign-out failed:', error);
    },
  });
}
