/** Runs the real SQL against Node's built-in SQLite, with a fake photo library. */
import type { Item } from '@/library/types';

const mockDbs = new Map<string, any>();
jest.mock('expo-sqlite', () => ({
  openDatabaseSync(name: string) {
    const { DatabaseSync } = require('node:sqlite');
    if (!mockDbs.has(name)) mockDbs.set(name, new DatabaseSync(':memory:'));
    const db = mockDbs.get(name);
    return {
      execSync: (sql: string) => db.exec(sql),
      runSync: (sql: string, ...p: any[]) => db.prepare(sql).run(...p),
      getAllSync: (sql: string, ...p: any[]) => db.prepare(sql).all(...p),
      withTransactionSync(fn: () => void) {
        db.exec('BEGIN');
        try { fn(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
      },
    };
  },
}));

import { createRepo } from '@/db/repo';
import { monthProgress } from '@/library/scope';
import { createVistara } from '@/store/create';

const item = (id: string): Item => ({
  id, kind: 'photo', filename: 'a.heic', width: 1000, height: 1000, duration: 0, createdAt: 1,
  screenshot: false, recording: false, live: false,
});
const DAY = 86_400_000;
let n = 0;

async function setup(name = `t${n++}`, ids = ['a', 'b', 'c', 'd']) {
  const clock = { t: new Date(2026, 5, 10, 12).getTime() };
  const photos = {
    index: jest.fn(async () => ({ items: ids.map(item), favorites: new Set<string>(), selfies: new Set<string>() })),
    delete: jest.fn(async (_: readonly string[]) => {}),
    setFavorite: jest.fn(async () => {}),
  };
  const app = createVistara(createRepo(name), photos as any, () => clock.t);
  await app.actions.refresh();
  return { ...app, photos, clock, name, get: app.store.getState };
}
const one = (id: string, status: 'keep' | 'bin') => [{ id, status }];

test('progress, bin and undo survive a restart', async () => {
  const first = await setup();
  first.actions.decide(one('a', 'keep'));
  first.actions.decide(one('b', 'bin'));
  const again = await setup(first.name);
  expect([...again.get().decisions]).toEqual([['a', 'keep'], ['b', 'bin']]);
  expect(again.actions.binItems().map((i) => i.id)).toEqual(['b']);
  again.actions.undo();
  expect(again.get().decisions.has('b')).toBe(false);
  expect(again.get().session).toMatchObject({ kept: 0, binned: 0, bytes: 0 });
  const third = await setup(first.name);
  expect([...third.get().decisions]).toEqual([['a', 'keep']]);
  expect([...third.get().days.values()]).toEqual([{ day: '2026-06-10', reviewed: 1, binned: 0 }]);
});

test('a group undoes as one action and restores earlier choices', async () => {
  const { actions, get } = await setup();
  actions.decide(one('a', 'keep'));
  actions.decide([{ id: 'a', status: 'bin' }, { id: 'b', status: 'keep' }, { id: 'c', status: 'bin' }]);
  expect(get().session).toMatchObject({ kept: 2, binned: 2 });
  expect(actions.undo()).toHaveLength(3);
  expect([...get().decisions]).toEqual([['a', 'keep']]);
  expect(get().session).toMatchObject({ kept: 1, binned: 0, bytes: 0 });
  actions.undo();
  expect(get().days.size).toBe(0);
  expect(actions.undo()).toBeNull();
});

test('undo stays within the view that asked for it', async () => {
  const { actions, get } = await setup();
  actions.decide(one('a', 'bin'));
  expect(actions.undo((id) => id === 'b')).toBeNull();
  expect(get().decisions.get('a')).toBe('bin');
});

test('undo after midnight corrects the day the choice was made', async () => {
  const { actions, get, clock } = await setup();
  actions.decide(one('a', 'bin'));
  clock.t += DAY;
  actions.decide(one('b', 'keep'));
  actions.undo();
  actions.undo();
  expect(get().days.size).toBe(0);
});

test('cancelling the iOS prompt changes nothing', async () => {
  const { actions, get, photos, name } = await setup();
  actions.decide([{ id: 'a', status: 'bin' }, { id: 'b', status: 'bin' }]);
  photos.delete.mockRejectedValueOnce(new Error('(PHPhotosErrorDomain error 3072.)'));
  expect(await actions.emptyBin()).toMatchObject({ ok: false, cancelled: true });
  expect(actions.binItems()).toHaveLength(2);
  expect(get().items).toHaveLength(4);
  expect(get().deletions).toHaveLength(0);
  expect((await setup(name)).actions.binItems()).toHaveLength(2);

  photos.delete.mockRejectedValueOnce(new Error('disk on fire'));
  expect(await actions.emptyBin()).toMatchObject({ ok: false, cancelled: false, message: 'disk on fire' });
});

test('emptying the bin deletes once and only then counts', async () => {
  const { actions, get, photos, name } = await setup();
  actions.decide([{ id: 'a', status: 'bin' }, { id: 'b', status: 'keep' }, { id: 'c', status: 'bin' }]);
  const result = await actions.emptyBin();
  expect(result).toMatchObject({ ok: true, count: 2 });
  expect(photos.delete.mock.calls).toEqual([[['a', 'c']]]);
  expect(get().items.map((i) => i.id)).toEqual(['b', 'd']);
  expect(get().deletions).toMatchObject([{ count: 2 }]);
  expect([...(await setup(name, ['b', 'd'])).get().decisions]).toEqual([['b', 'keep']]);
});

test('something binned while the iOS prompt is open is not lost', async () => {
  const { actions, photos } = await setup();
  actions.decide(one('a', 'bin'));
  photos.delete.mockImplementationOnce(async () => actions.decide(one('b', 'bin')));
  await actions.emptyBin();
  expect(actions.binItems().map((i) => i.id)).toEqual(['b']);
});

test('restored items are kept and leave the undo history', async () => {
  const { actions, get } = await setup();
  actions.decide(one('a', 'bin'));
  actions.restore(['a']);
  expect(get().decisions.get('a')).toBe('keep');
  expect(actions.undo()).toBeNull();
});

test('a failed favourite is rolled back', async () => {
  const { actions, get, photos } = await setup();
  photos.setFavorite.mockRejectedValueOnce(new Error('no'));
  await expect(actions.toggleFavorite('a')).rejects.toThrow('no');
  expect(get().favorites.has('a')).toBe(false);
});

test('settings and reset persist; totals survive a reset', async () => {
  const { actions, name } = await setup();
  actions.setSetting('muted', false);
  actions.decide(one('a', 'keep'));
  actions.resetProgress();
  const again = await setup(name);
  expect(again.get().settings).toMatchObject({ muted: false, haptics: true });
  expect(again.get().decisions.size).toBe(0);
  expect(again.get().days.size).toBe(1);
});

test('a finished month is still finished after a restart, and reopens only for new photos', async () => {
  const first = await setup();
  first.actions.decide([{ id: 'a', status: 'keep' }, { id: 'b', status: 'keep' }, { id: 'c', status: 'bin' }, { id: 'd', status: 'keep' }]);
  const month = (app: typeof first) => monthProgress(app.get().items, app.get().decisions, () => false)[0];
  expect(month(await setup(first.name))).toMatchObject({ total: 4, decided: 4 });
  expect(month(await setup(first.name, ['a', 'b', 'c', 'd', 'new']))).toMatchObject({ total: 5, decided: 4 });
});
