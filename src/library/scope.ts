import type { Item, Scope, Status } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export function monthKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y!, m! - 1, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' });
}

export function scopeLabel(scope: Scope): string {
  switch (scope) {
    case 'all': return 'Everything';
    case 'screenshots': return 'Screenshots';
    case 'videos': return 'Videos';
    case 'selfies': return 'Selfies';
    default: return monthLabel(scope);
  }
}

type ScopeContext = {
  selfies: ReadonlySet<string>;
  /** Ids to leave out, normally favourites. */
  excluded: (id: string) => boolean;
};

/** Items belonging to a scope in review order. `items` must be newest first. */
export function itemsInScope(items: readonly Item[], scope: Scope, ctx: ScopeContext): Item[] {
  const matches = (i: Item): boolean => {
    switch (scope) {
      case 'all': return true;
      case 'screenshots': return i.screenshot || i.recording;
      case 'videos': return i.kind === 'video';
      case 'selfies': return ctx.selfies.has(i.id);
      default: return i.createdAt !== null && monthKey(i.createdAt) === scope;
    }
  };
  const out = items.filter((i) => matches(i) && !ctx.excluded(i.id));
  // Longest videos first: that is where the space is.
  return scope === 'videos' ? out.sort((a, b) => b.duration - a.duration) : out;
}

/** The first `count` undecided items, plus how many are undecided overall. */
export function queueHead(scoped: readonly Item[], decisions: ReadonlyMap<string, Status>, count: number) {
  const head: Item[] = [];
  let remaining = 0;
  for (const item of scoped) {
    if (decisions.has(item.id)) continue;
    remaining++;
    if (head.length < count) head.push(item);
  }
  return { head, remaining };
}

export type Progress = { key: string; total: number; decided: number };

export function monthProgress(
  items: readonly Item[],
  decisions: ReadonlyMap<string, Status>,
  excluded: (id: string) => boolean,
): Progress[] {
  const months = new Map<string, Progress>();
  for (const i of items) {
    if (i.createdAt === null || excluded(i.id)) continue;
    const key = monthKey(i.createdAt);
    let p = months.get(key);
    if (!p) months.set(key, (p = { key, total: 0, decided: 0 }));
    p.total++;
    if (decisions.has(i.id)) p.decided++;
  }
  return [...months.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
}
