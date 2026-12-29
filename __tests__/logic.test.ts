import { fit, release } from '@/features/review/fit';
import { groupKey, planGroups } from '@/features/similar/plan';
import { currentStreak, dayKey, longestStreak } from '@/features/stats/streak';
import { openGroup, splitByLook, suggestBest, timeClusters } from '@/features/similar/cluster';
import { base64ToBytes, hashDistance } from '@/features/similar/thumbhash';
import { itemsInScope, monthKey, monthProgress, queueHead } from '@/library/scope';
import { estimateBytes, formatBytes, formatDuration } from '@/library/size';
import type { Item, Status } from '@/library/types';

const item = (id: string, over: Partial<Item> = {}): Item => ({
  id, kind: 'photo', filename: 'IMG.HEIC', width: 4032, height: 3024, duration: 0, createdAt: 0,
  screenshot: false, recording: false, live: false, ...over,
});
const none = () => false;

describe('streaks', () => {
  const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
  test('uses local midnight', () => {
    expect(dayKey(at(2026, 3, 1, 23, 59))).toBe('2026-03-01');
    expect(dayKey(at(2026, 3, 2, 0, 0))).toBe('2026-03-02');
  });
  test('survives until the end of the next day', () => {
    const days = new Set(['2026-02-27', '2026-02-28', '2026-03-01']);
    expect(currentStreak(days, at(2026, 3, 1))).toBe(3);
    expect(currentStreak(days, at(2026, 3, 2, 23, 59))).toBe(3);
    expect(currentStreak(days, at(2026, 3, 3, 0, 1))).toBe(0);
  });
  test('counts every day of a year, clock changes included', () => {
    const days = new Set<string>();
    for (let i = 0; i < 365; i++) days.add(dayKey(new Date(2026, 0, 1 + i, 0, 5).getTime()));
    expect(days.size).toBe(365);
    expect(currentStreak(days, at(2026, 12, 31, 0, 1))).toBe(365);
    expect(longestStreak(days)).toBe(365);
  });
  test('longest ignores gaps', () => {
    expect(longestStreak(new Set(['2026-01-01', '2026-01-03', '2026-01-04']))).toBe(2);
    expect(longestStreak(new Set())).toBe(0);
  });
});

describe('scopes', () => {
  const jan = new Date(2026, 0, 31, 23, 59).getTime();
  const feb = new Date(2026, 1, 1, 0, 0).getTime();
  const items = [
    item('v1', { kind: 'video', duration: 5, createdAt: feb }),
    item('v2', { kind: 'video', duration: 50, createdAt: feb, recording: true }),
    item('s', { screenshot: true, createdAt: jan }),
    item('u', { createdAt: null }),
  ];
  const ids = (scope: string, excluded = none as (id: string) => boolean) =>
    itemsInScope(items, scope, { selfies: new Set(['u']), excluded }).map((i) => i.id);
  test('filters and orders', () => {
    expect(ids('all')).toEqual(['v1', 'v2', 's', 'u']);
    expect(ids('videos')).toEqual(['v2', 'v1']);
    expect(ids('screenshots')).toEqual(['v2', 's']);
    expect(ids('selfies')).toEqual(['u']);
    expect(ids('2026-01')).toEqual(['s']);
    expect(ids('all', (id) => id === 's')).toEqual(['v1', 'v2', 'u']);
    expect(items[0]!.id).toBe('v1'); // sorting must not reorder the source
  });
  test('queue and month progress', () => {
    const d = new Map<string, Status>([['v1', 'keep']]);
    const q = queueHead(items, d, 2);
    expect(q.head.map((i) => i.id)).toEqual(['v2', 's']);
    expect(q.remaining).toBe(3);
    expect(monthProgress(items, d, none)).toEqual([
      { key: monthKey(feb), total: 2, decided: 1 },
      { key: monthKey(jan), total: 1, decided: 0 },
    ]);
  });
});

describe('sizes', () => {
  test('are plausible for iPhone files', () => {
    expect(estimateBytes(item('a'))).toBeGreaterThan(1e6);
    expect(estimateBytes(item('a'))).toBeLessThan(4e6);
    const min4k = estimateBytes(item('v', { kind: 'video', width: 3840, height: 2160, duration: 60_000 }));
    expect(min4k).toBeGreaterThan(120e6);
    expect(min4k).toBeLessThan(220e6);
  });
  test('format', () => {
    expect([0, 10, 1.5e6, 2.34e9].map(formatBytes)).toEqual(['0 KB', '1 KB', '2 MB', '2.3 GB']);
    expect([0, 61_000, 3_661_000].map(formatDuration)).toEqual(['0:00', '1:01', '1:01:01']);
  });
});

describe('similar shots', () => {
  const A = '1QcSHQRnh493V4dIh4eXh1h4kJUI';
  const B = '3PcNNYSFeXh/d3eld0iHZoZgVwh2';
  test('base64', () => expect(base64ToBytes('AQID/w==')).toEqual([1, 2, 3, 255]));
  test('distance', () => {
    expect(hashDistance(A, A)).toBe(0);
    expect(hashDistance(A, B)).toBe(hashDistance(B, A));
    expect(hashDistance(A, B)).toBeGreaterThan(0.14);
    expect(hashDistance(A, '')).toBe(Infinity);
  });
  test('clusters by time and shape, ignoring screenshots, videos and undated', () => {
    const t = (id: string, s: number, over = {}) => item(id, { createdAt: s * 1000, ...over });
    const got = timeClusters([
      t('a', 1000), t('b', 940), t('shot', 939, { screenshot: true }), t('c', 879), t('d', 878),
      t('tall', 877, { width: 3024, height: 4032 }), item('x', { createdAt: null }),
    ]);
    expect(got.map((g) => g.map((i) => i.id))).toEqual([['a', 'b'], ['c', 'd']]);
  });
  test('splits interleaved subjects and leaves out unhashed photos', () => {
    const c = ['a1', 'b1', 'a2', 'nohash', 'b2', 'a3'].map((id) => item(id));
    const h = new Map([['a1', A], ['a2', A], ['a3', A], ['b1', B], ['b2', B]]);
    expect(splitByLook(c, h).map((g) => g.map((i) => i.id))).toEqual([['a1', 'a2', 'a3'], ['b1', 'b2']]);
  });
  test('open groups and suggestion', () => {
    const g = [item('a', { createdAt: 3 }), item('b', { createdAt: 2, width: 8000 }), item('c', { createdAt: 1 })];
    expect(openGroup(g, new Map([['a', 'bin']]))!.map((i) => i.id)).toEqual(['b', 'c']);
    expect(openGroup(g, new Map([['a', 'bin'], ['b', 'bin']]))).toBeNull();
    expect(openGroup(g, new Map(g.map((i) => [i.id, 'keep'] as const)))).toBeNull();
    expect(suggestBest(g, new Set()).id).toBe('b');
    expect(suggestBest(g, new Set(['c'])).id).toBe('c');
  });
});

describe('preparing similar sets', () => {
  const A = '1QcSHQRnh493V4dIh4eXh1h4kJUI';
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => item(id)) as [Item, Item, Item, Item];
  const clusters = [[a, b], [c, d]];
  const nobody = new Set<string>();
  const plan = (hashed: string[], decisions: [string, Status][] = [], opts: { failed?: string[]; skipped?: string[]; want?: number } = {}) => {
    const p = planGroups(clusters, new Map(hashed.map((id) => [id, A])), opts.failed ? new Set(opts.failed) : nobody, new Map(decisions), new Set(opts.skipped), opts.want ?? 3);
    return { groups: p.groups.map(groupKey), pending: p.pending };
  };
  test('hashes one cluster at a time and only as far ahead as needed', () => {
    expect(plan([])).toEqual({ groups: [], pending: ['a', 'b'] });
    expect(plan(['a', 'b'])).toEqual({ groups: ['a|b'], pending: ['c', 'd'] });
    expect(plan(['a', 'b'], [], { want: 1 })).toEqual({ groups: ['a|b'], pending: [] });
  });
  test('finished, skipped and unreadable photos never block the next set', () => {
    expect(plan([], [['a', 'keep'], ['b', 'bin']]).pending).toEqual(['c', 'd']);
    expect(plan(['a', 'b', 'c', 'd'], [], { skipped: ['a|b'] }).groups).toEqual(['c|d']);
    expect(plan(['a', 'c', 'd'], [], { failed: ['b'] })).toEqual({ groups: ['c|d'], pending: [] });
  });
});

describe('swipes', () => {
  test('distance, flicks and cancelled swipes', () => {
    expect(release(200, 0, 390)).toBe('keep');
    expect(release(-200, 0, 390)).toBe('bin');
    expect(release(60, 0, 390)).toBeNull();
    expect(release(40, 1500, 390)).toBe('keep');
    expect(release(150, -2000, 390)).toBeNull();
    expect(release(4, 5000, 390)).toBeNull();
  });
  test('fit keeps proportions', () => {
    expect(fit({ width: 4000, height: 3000 }, { width: 400, height: 800 })).toEqual({ width: 400, height: 300 });
    expect(fit({ width: 0, height: 0 }, { width: 10, height: 20 })).toEqual({ width: 10, height: 20 });
  });
});
