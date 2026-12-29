import { useVideoPlayer } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import { photos } from '@/library/photos';
import type { Item } from '@/library/types';
import { actions, useVistara } from '@/store';
import { loadLibraryVideo } from './loadVideo';

export type VideoPhase = 'none' | 'loading' | 'cloud' | 'ready' | 'error';

/** One player for the whole deck. Only the top card ever loads a file. */
export function useDeckVideo(item: Item | undefined, focused: boolean) {
  const muted = useVistara((s) => s.settings.muted);
  const autoplay = useVistara((s) => s.settings.autoplay);
  const player = useVideoPlayer(null, (p) => {
    p.loop = true;
    p.muted = muted;
    p.timeUpdateEventInterval = 0.25;
  });
  const [state, setState] = useState<{ id?: string; phase: VideoPhase }>({ phase: 'none' });
  const [download, setDownload] = useState<string>();
  const id = item?.kind === 'video' ? item.id : undefined;
  const allowDownload = download === id;

  useEffect(() => {
    if (!id || !focused) return;
    const abort = new AbortController();
    const { signal } = abort;
    const set = (phase: VideoPhase) => {
      if (!signal.aborted) setState({ id, phase });
    };
    // A short wait, so flicking past a video does not load it.
    const timer = setTimeout(async () => {
      set('loading');
      try {
        if (!allowDownload && (await photos.isInCloud(id))) return set('cloud');
        if (signal.aborted) return;
        const how = await loadLibraryVideo(player, id, photos.fileUri, signal);
        if (signal.aborted) return;
        set('ready');
        if (autoplay) player.play();
        // Skipped for exported copies, whose size is not the original's.
        if (how === 'direct') {
          const bytes = photos.measure(await photos.fileUri(id));
          if (bytes) actions.saveSize(id, bytes);
        }
      } catch {
        // Losing the size measurement must not hide a video that is playing.
        setState((s) => (signal.aborted || (s.id === id && s.phase === 'ready') ? s : { id, phase: 'error' }));
      }
    }, 180);
    return () => {
      abort.abort();
      clearTimeout(timer);
      try {
        player.pause();
      } catch {
        // The player is released before this runs when the screen closes.
      }
    };
  }, [id, focused, allowDownload, autoplay, player]);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  const load = useCallback(() => setDownload(id), [id]);
  // Ignore state left over from the previous card.
  const phase: VideoPhase = !id ? 'none' : state.id === id ? state.phase : 'loading';
  return { player, phase, load };
}
