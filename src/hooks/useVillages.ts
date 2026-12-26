import { useQuery } from '@tanstack/react-query';
import { VILLAGES, VillageEntry } from '../villages';

export type Village = VillageEntry;

/**
 * Query hook for villages - cached locally
 * Villages are static, so they're cached permanently
 */
export function useVillagesQuery() {
  return useQuery({
    queryKey: ['villages'],
    queryFn: async () => VILLAGES,
    staleTime: Infinity, // Villages never go stale (static data)
    gcTime: Infinity, // Keep in cache forever
  });
}

/**
 * Find a village by name (English or Marathi)
 */
export function useVillageByName(name: string | undefined) {
  return useQuery({
    queryKey: ['villages', name],
    queryFn: async () => {
      if (!name) return null;
      return VILLAGES.find((v) => v.nameEn === name || v.nameMr === name) || null;
    },
    enabled: !!name,
    staleTime: Infinity,
  });
}

/**
 * Get all talukas (administrative divisions)
 */
export function useTalukas() {
  return useQuery({
    queryKey: ['talukas'],
    queryFn: async () => {
      const talukas = new Set<string>();
      VILLAGES.forEach((v) => {
        if (v.talukaEn) talukas.add(v.talukaEn);
      });
      return Array.from(talukas).sort();
    },
    staleTime: Infinity,
  });
}

/**
 * Get villages for a specific taluka
 */
export function useVillagesByTaluka(talukaEn: string | undefined) {
  return useQuery({
    queryKey: ['villages', 'taluka', talukaEn],
    queryFn: async () => {
      if (!talukaEn) return [];
      return VILLAGES.filter((v) => v.talukaEn === talukaEn);
    },
    enabled: !!talukaEn,
    staleTime: Infinity,
  });
}
