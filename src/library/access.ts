import { getPermissionsAsync, requestPermissionsAsync } from 'expo-media-library';
import { create } from 'zustand';

type Access = {
  /** null until the first check finishes. */
  level: 'all' | 'limited' | 'none' | null;
  canAsk: boolean;
  check: () => Promise<void>;
  request: () => Promise<void>;
};

export const useAccess = create<Access>((set) => {
  const read = (r: Awaited<ReturnType<typeof getPermissionsAsync>>) =>
    set({ level: r.granted ? (r.accessPrivileges === 'limited' ? 'limited' : 'all') : 'none', canAsk: r.canAskAgain });
  return {
    level: null,
    canAsk: true,
    check: async () => read(await getPermissionsAsync()),
    request: async () => read(await requestPermissionsAsync()),
  };
});
