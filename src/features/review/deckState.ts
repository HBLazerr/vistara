import { create } from 'zustand';
import type { Item, Status } from '@/library/types';

type Leaving = { item: Item; status: Status };

/**
 * Cards on their way out, and the card coming back after an undo.
 *
 * This is an external store, not useState, on purpose: it must commit in the same
 * render as the decision itself, or a leaving card would unmount for a frame.
 */
export const useDeck = create<{ leaving: Leaving[]; entering: { id: string; from: Status } | null }>(() => ({
  leaving: [],
  entering: null,
}));

export const deck = {
  clear: () => useDeck.setState({ leaving: [], entering: null }),
  leave: (item: Item, status: Status) =>
    useDeck.setState((s) => ({ leaving: [...s.leaving.filter((l) => l.item.id !== item.id), { item, status }], entering: null })),
  gone: (id: string) => useDeck.setState((s) => ({ leaving: s.leaving.filter((l) => l.item.id !== id) })),
  enter: (id: string, from: Status) =>
    useDeck.setState((s) => ({ leaving: s.leaving.filter((l) => l.item.id !== id), entering: { id, from } })),
};
