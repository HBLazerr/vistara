import { addListener } from 'expo-media-library';
import { useEffect } from 'react';
import { actions } from '@/store';
import { photos } from './photos';

/** Keeps the index matched to the photo library while the app is open. */
export function useLibrarySync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    void actions.refresh();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refreshSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void actions.refresh(), 800);
    };
    const sub = addListener((e) => {
      if (!e.hasIncrementalChanges || e.insertedAssets?.length) return refreshSoon();
      if (e.deletedAssets?.length) actions.removeLocal(e.deletedAssets);
      const updated = e.updatedAssets ?? [];
      if (updated.length > 20) return refreshSoon();
      for (const id of updated) photos.isFavorite(id).then((on) => actions.setFavoriteLocal(id, on), () => {});
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [enabled]);
}
