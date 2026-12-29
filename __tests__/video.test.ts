import { loadLibraryVideo } from '@/features/review/loadVideo';

/** Behaves like expo-video: replaceAsync resolves even when the file is then refused. */
function fakePlayer(playable: (uri: string) => boolean | null) {
  let listener: ((e: any) => void) | null = null;
  const loaded: string[] = [];
  return {
    loaded,
    listening: () => listener !== null,
    status: 'idle' as string,
    addListener(_: string, fn: any) { listener = fn; return { remove: () => { listener = null; } }; },
    async replaceAsync({ uri }: { uri: string }) {
      loaded.push(uri);
      this.status = 'loading';
      const ok = playable(uri);
      if (ok === null) return; // never finishes
      setTimeout(() => {
        this.status = ok ? 'readyToPlay' : 'error';
        listener?.({ status: this.status, error: ok ? undefined : { message: 'no permission' } });
      }, 1);
    },
  };
}
const load = (p: ReturnType<typeof fakePlayer>, signal = new AbortController().signal) =>
  loadLibraryVideo(p as any, 'ph://1', async () => 'file:///tmp/slowmo.mov', signal);

test('plays from the library id without touching the file path', async () => {
  const p = fakePlayer((u) => u.startsWith('ph://'));
  expect(await load(p)).toBe('direct');
  expect(p.loaded).toEqual(['ph://1']);
  expect(p.listening()).toBe(false);
});

test('slow motion falls back to an exported copy', async () => {
  const p = fakePlayer((u) => u.startsWith('file://'));
  expect(await load(p)).toBe('exported');
});

test('a refused file is an error, not "ready"', async () => {
  await expect(load(fakePlayer(() => false))).rejects.toThrow('no permission');
});

test('swiping away stops loading and skips the fallback', async () => {
  const p = fakePlayer(() => null);
  const abort = new AbortController();
  const pending = load(p, abort.signal);
  abort.abort();
  await expect(pending).rejects.toThrow('cancelled');
  expect(p.loaded).toEqual(['ph://1']);
  expect(p.listening()).toBe(false);
});
