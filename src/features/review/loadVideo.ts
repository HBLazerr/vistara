import type { VideoPlayer } from 'expo-video';

type Player = Pick<VideoPlayer, 'addListener' | 'replaceAsync' | 'status'>;

/**
 * Resolves once the source can really play. `replaceAsync` alone is not enough:
 * it also resolves for files that iOS then refuses to open.
 */
export function loadUntilReady(player: Player, uri: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const settle = (error?: Error) => {
      sub.remove();
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve();
    };
    const abort = () => settle(new Error('cancelled'));
    const sub = player.addListener('statusChange', ({ status, error }) => {
      if (status === 'readyToPlay') settle();
      else if (status === 'error') settle(new Error(error?.message ?? 'This video could not be loaded'));
    });
    signal.addEventListener('abort', abort);
    player.replaceAsync({ uri }).then(
      () => {
        if (player.status === 'readyToPlay') settle();
        else if (player.status === 'error') settle(new Error('This video could not be loaded'));
      },
      (e) => settle(e instanceof Error ? e : new Error(String(e))),
    );
  });
}

/**
 * Plays from the library id, because expo-video asks iOS for access to it. A plain
 * file path from the library is refused. Slow-motion videos have no single file, so
 * those fall back to `exportFile`, which writes a copy the app is allowed to open.
 */
export async function loadLibraryVideo(
  player: Player, id: string, exportFile: (id: string) => Promise<string>, signal: AbortSignal,
): Promise<'direct' | 'exported'> {
  try {
    await loadUntilReady(player, id, signal);
    return 'direct';
  } catch (e) {
    if (signal.aborted) throw e;
  }
  const uri = await exportFile(id);
  if (signal.aborted) throw new Error('cancelled');
  await loadUntilReady(player, uri, signal);
  return 'exported';
}
