import { useMemo } from 'react';
import { useStore } from 'zustand';
import { createRepo } from '@/db/repo';
import { photos } from '@/library/photos';
import { itemsInScope } from '@/library/scope';
import type { Item, Scope } from '@/library/types';
import { createVistara, type State } from './create';

export const vistara = createVistara(createRepo(), photos);
export const actions = vistara.actions;
export const useVistara = <T,>(selector: (s: State) => T): T => useStore(vistara.store, selector);

const nothing = () => false;

/** True for items the user has chosen not to review. */
export function useExcluded(): (id: string) => boolean {
  const favorites = useVistara((s) => s.favorites);
  const include = useVistara((s) => s.settings.includeFavorites);
  const just = useVistara((s) => s.justFavorited);
  return useMemo(() => (include ? nothing : (id: string) => favorites.has(id) && !just.has(id)), [favorites, include, just]);
}

export function useScopedItems(scope: Scope): Item[] {
  const items = useVistara((s) => s.items);
  const selfies = useVistara((s) => s.selfies);
  const excluded = useExcluded();
  return useMemo(() => itemsInScope(items, scope, { selfies, excluded }), [items, scope, selfies, excluded]);
}
