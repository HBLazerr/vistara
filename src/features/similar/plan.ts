import type { Item, Status } from '@/library/types';
import { openGroup, splitByLook } from './cluster';

export type Plan = {
  /** Groups ready to show, newest first. */
  groups: Item[][];
  /** Photos to hash next, or empty when nothing more is needed yet. */
  pending: string[];
};

/**
 * Walks clusters in order until `want` groups are ready. Hashing means loading the photo,
 * possibly from iCloud, so only the next few sets are ever prepared.
 */
export function planGroups(
  clusters: readonly Item[][],
  hashes: ReadonlyMap<string, string>,
  failed: ReadonlySet<string>,
  decisions: ReadonlyMap<string, Status>,
  skipped: ReadonlySet<string>,
  want: number,
): Plan {
  const groups: Item[][] = [];
  for (const cluster of clusters) {
    if (!openGroup(cluster, decisions)) continue;
    const pending = cluster.filter((i) => !hashes.has(i.id) && !failed.has(i.id)).map((i) => i.id);
    if (pending.length) return { groups, pending };
    for (const look of splitByLook(cluster, hashes)) {
      const group = openGroup(look, decisions);
      if (group && !skipped.has(groupKey(group))) groups.push(group);
    }
    if (groups.length >= want) break;
  }
  return { groups, pending: [] };
}

export const groupKey = (group: readonly Item[]) => group.map((i) => i.id).join('|');
