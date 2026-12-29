import { createStore } from 'zustand/vanilla';
import type { Day, Deletion, LogEntry, Repo } from '@/db/repo';
import { dayKey } from '@/features/stats/streak';
import type { Photos } from '@/library/photos';
import { sumBytes } from '@/library/size';
import type { Item, Status } from '@/library/types';

export type Settings = { haptics: boolean; autoplay: boolean; muted: boolean; includeFavorites: boolean };
const DEFAULTS: Settings = { haptics: true, autoplay: true, muted: true, includeFavorites: false };

export type Session = { firstBatch: number; kept: number; binned: number; bytes: number };
export type DeleteResult = { ok: true; count: number; bytes: number } | { ok: false; cancelled: boolean; message: string };

export type State = {
  phase: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  items: Item[];
  byId: Map<string, Item>;
  favorites: Set<string>;
  selfies: Set<string>;
  /**
   * Large and changed on every swipe, so these are mutated in place.
   * `rev` changes whenever they do: depend on it, not on the map.
   */
  decisions: Map<string, Status>;
  hashes: Map<string, string>;
  sizes: Map<string, number>;
  rev: number;
  log: LogEntry[];
  days: Map<string, Day>;
  deletions: Deletion[];
  settings: Settings;
  session: Session;
  /** Favourited while reviewing: stays in the queue even if favourites are hidden. */
  justFavorited: Set<string>;
};

export function createVistara(repo: Repo, photos: Photos, now: () => number = Date.now) {
  const saved = repo.load();
  const settings = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) {
    if (saved.settings[key] !== undefined) settings[key] = saved.settings[key] === '1';
  }

  let nextBatch = saved.log.reduce((n, e) => Math.max(n, e.batch), 0) + 1;
  const newSession = (): Session => ({ firstBatch: nextBatch, kept: 0, binned: 0, bytes: 0 });

  const store = createStore<State>(() => ({
    phase: 'idle',
    error: null,
    items: [],
    byId: new Map(),
    favorites: new Set(),
    selfies: new Set(),
    decisions: saved.decisions,
    hashes: saved.hashes,
    sizes: saved.sizes,
    rev: 0,
    log: saved.log,
    days: new Map(saved.days.map((d) => [d.day, d])),
    deletions: saved.deletions,
    settings,
    session: newSession(),
    justFavorited: new Set(),
  }));
  const { getState: get, setState: set } = store;
  let refreshing: Promise<void> | null = null;

  const setItems = (items: Item[]) => set({ items, byId: new Map(items.map((i) => [i.id, i])) });

  const bumpDay = (at: number, reviewed: number, binned: number): Day => {
    const key = dayKey(at);
    const d = get().days.get(key) ?? { day: key, reviewed: 0, binned: 0 };
    return { day: key, reviewed: Math.max(0, d.reviewed + reviewed), binned: Math.max(0, d.binned + binned) };
  };
  const withDay = (day: Day) => {
    const days = new Map(get().days);
    if (day.reviewed > 0) days.set(day.day, day);
    else days.delete(day.day);
    return days;
  };
  const bytesOf = (ids: string[]) => {
    const s = get();
    return sumBytes(ids.flatMap((id) => s.byId.get(id) ?? []), s.sizes);
  };

  /** What `sign` × these entries does to the session and day counters. */
  const count = (entries: readonly LogEntry[], sign: 1 | -1) => {
    const isBin = (e: LogEntry) => e.next === 'bin' && e.prev !== 'bin';
    const first = entries.filter((e) => e.prev === null).length;
    const binned = entries.filter(isBin);
    const session = get().session;
    return {
      day: bumpDay(entries[0]!.at, sign * first, sign * binned.length),
      session: {
        ...session,
        kept: session.kept + sign * entries.filter((e) => e.next === 'keep' && e.prev === null).length,
        binned: session.binned + sign * binned.length,
        bytes: session.bytes + sign * bytesOf(binned.map((e) => e.assetId)),
      },
    };
  };

  const actions = {
    refresh(): Promise<void> {
      refreshing ??= (async () => {
        if (get().phase !== 'ready') set({ phase: 'loading', error: null });
        try {
          const index = await photos.index();
          setItems(index.items);
          set({ favorites: index.favorites, selfies: index.selfies, phase: 'ready', error: null });
        } catch (e) {
          // Keep showing what we have if a background refresh fails.
          if (get().phase !== 'ready') set({ phase: 'error', error: e instanceof Error ? e.message : String(e) });
        } finally {
          refreshing = null;
        }
      })();
      return refreshing;
    },

    removeLocal(ids: readonly string[]) {
      const gone = new Set(ids);
      if (get().items.some((i) => gone.has(i.id))) setItems(get().items.filter((i) => !gone.has(i.id)));
    },

    setFavoriteLocal(id: string, on: boolean) {
      if (get().favorites.has(id) === on) return;
      const favorites = new Set(get().favorites);
      if (on) favorites.add(id);
      else favorites.delete(id);
      set({ favorites });
    },

    /** Records one user action. Several choices made together undo together. */
    decide(choices: readonly { id: string; status: Status }[]) {
      const s = get();
      const at = now();
      const entries = choices
        .filter((c) => s.decisions.get(c.id) !== c.status)
        .map((c): LogEntry => ({ batch: nextBatch, assetId: c.id, prev: s.decisions.get(c.id) ?? null, next: c.status, at }));
      if (!entries.length) return;
      nextBatch++;
      const { day, session } = count(entries, 1);
      repo.decide(entries, day);
      for (const e of entries) s.decisions.set(e.assetId, e.next);
      set({ rev: s.rev + 1, log: [...s.log, ...entries].slice(-500), days: withDay(day), session });
    },

    /** The last action, if everything it touched is still here and visible to the caller. */
    undoable(inView: (id: string) => boolean): LogEntry[] | null {
      const { log, byId } = get();
      const last = log[log.length - 1];
      if (!last) return null;
      const entries = log.filter((e) => e.batch === last.batch);
      return entries.every((e) => byId.has(e.assetId) && inView(e.assetId)) ? entries : null;
    },

    undo(inView: (id: string) => boolean = () => true): LogEntry[] | null {
      const entries = actions.undoable(inView);
      if (!entries) return null;
      const s = get();
      const { day, session } = count(entries, -1);
      repo.undo(entries, day);
      for (const e of entries) {
        if (e.prev === null) s.decisions.delete(e.assetId);
        else s.decisions.set(e.assetId, e.prev);
      }
      // Undoing something from before this session must not push its counters below zero.
      const before = entries[0]!.batch < s.session.firstBatch;
      set({
        rev: s.rev + 1,
        log: s.log.filter((e) => e.batch !== entries[0]!.batch),
        days: withDay(day),
        session: before ? s.session : session,
      });
      return entries;
    },

    /** Out of the bin and kept, so it does not come straight back into the queue. */
    restore(ids: readonly string[]) {
      if (!ids.length) return;
      const s = get();
      repo.restore(ids, now());
      const back = new Set(ids);
      for (const id of ids) s.decisions.set(id, 'keep');
      set({ rev: s.rev + 1, log: s.log.filter((e) => !back.has(e.assetId)) });
    },

    binItems(): Item[] {
      const { items, decisions } = get();
      return items.filter((i) => decisions.get(i.id) === 'bin');
    },

    /** Nothing is changed or counted until iOS reports that the deletion happened. */
    async emptyBin(): Promise<DeleteResult> {
      const ids = actions.binItems().map((i) => i.id);
      if (!ids.length) return { ok: true, count: 0, bytes: 0 };
      const deletion: Deletion = { at: now(), count: ids.length, bytes: bytesOf(ids) };
      try {
        await photos.delete(ids);
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        // PHPhotosError.userCancelled
        return { ok: false, cancelled: message.includes('3072'), message };
      }
      repo.recordDeletion(ids, deletion);
      const s = get();
      const gone = new Set(ids);
      for (const id of ids) {
        s.decisions.delete(id);
        s.hashes.delete(id);
        s.sizes.delete(id);
      }
      actions.removeLocal(ids);
      set({ rev: s.rev + 1, log: s.log.filter((e) => !gone.has(e.assetId)), deletions: [...s.deletions, deletion] });
      return { ok: true, count: deletion.count, bytes: deletion.bytes };
    },

    async toggleFavorite(id: string) {
      const on = !get().favorites.has(id);
      set({ justFavorited: new Set(get().justFavorited).add(id) });
      actions.setFavoriteLocal(id, on);
      try {
        await photos.setFavorite(id, on);
      } catch (e) {
        actions.setFavoriteLocal(id, !on);
        throw e;
      }
    },

    startSession: () => set({ session: newSession(), justFavorited: new Set() }),

    saveHash(id: string, hash: string) {
      repo.saveHash(id, hash);
      get().hashes.set(id, hash);
      set({ rev: get().rev + 1 });
    },
    saveSize(id: string, bytes: number) {
      if (get().sizes.get(id) === bytes) return;
      repo.saveSize(id, bytes);
      get().sizes.set(id, bytes);
      set({ rev: get().rev + 1 });
    },
    setSetting(key: keyof Settings, value: boolean) {
      repo.saveSetting(key, value ? '1' : '0');
      set({ settings: { ...get().settings, [key]: value } });
    },
    resetProgress() {
      repo.resetProgress();
      get().decisions.clear();
      set({ rev: get().rev + 1, log: [], session: newSession() });
    },
  };

  return { store, actions };
}
