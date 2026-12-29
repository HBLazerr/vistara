import type { Item, Status } from '@/library/types';
import { hashDistance } from './thumbhash';

export const MAX_GAP_MS = 60_000;
/**
 * Measured on 24 real images: reframed copies of one scene score up to 0.065, different scenes from 0.122.
 * Real bursts also contain movement, so this sits at the top of the gap.
 */
export const MAX_DISTANCE = 0.12;

const aspect = (i: Item) => i.width / Math.max(1, i.height);

/** Stage 1: photos taken close together in the same shape. Metadata only. `items` newest first. */
export function timeClusters(items: readonly Item[]): Item[][] {
  const clusters: Item[][] = [];
  let current: Item[] = [];
  const flush = () => {
    if (current.length > 1) clusters.push(current);
    current = [];
  };
  for (const i of items) {
    if (i.kind !== 'photo' || i.screenshot || i.createdAt === null) continue;
    const last = current[current.length - 1];
    if (last && (last.createdAt! - i.createdAt > MAX_GAP_MS || Math.abs(aspect(last) - aspect(i)) > 0.02)) flush();
    current.push(i);
  }
  flush();
  return clusters;
}

/** Stage 2: split a cluster by what the photos look like. Photos without a hash are left out. */
export function splitByLook(cluster: readonly Item[], hashes: ReadonlyMap<string, string>): Item[][] {
  const groups: Item[][] = [];
  for (const item of cluster) {
    const hash = hashes.get(item.id);
    if (!hash) continue;
    const home = groups.find((g) => hashDistance(hashes.get(g[g.length - 1]!.id)!, hash) <= MAX_DISTANCE);
    if (home) home.push(item);
    else groups.push([item]);
  }
  return groups.filter((g) => g.length > 1);
}

/** Drops binned photos, then keeps groups that still have a choice to make. */
export function openGroup(group: readonly Item[], decisions: ReadonlyMap<string, Status>): Item[] | null {
  const left = group.filter((i) => decisions.get(i.id) !== 'bin');
  return left.length > 1 && left.some((i) => !decisions.has(i.id)) ? left : null;
}

/** Favourite first, then resolution, then the latest shot. A suggestion only. */
export function suggestBest(group: readonly Item[], favorites: ReadonlySet<string>): Item {
  return [...group].sort(
    (a, b) =>
      Number(favorites.has(b.id)) - Number(favorites.has(a.id)) ||
      b.width * b.height - a.width * a.height ||
      (b.createdAt ?? 0) - (a.createdAt ?? 0),
  )[0]!;
}
