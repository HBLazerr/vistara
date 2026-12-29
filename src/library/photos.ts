import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { Album, Asset, AssetField, MediaSubtype, MediaType, Query } from 'expo-media-library';
import type { AssetMetadata } from 'expo-media-library';
import type { Item } from './types';

export type LibraryIndex = { items: Item[]; favorites: Set<string>; selfies: Set<string> };

export function toItem(m: AssetMetadata): Item | null {
  if (m.mediaType !== MediaType.IMAGE && m.mediaType !== MediaType.VIDEO) return null;
  const has = (s: MediaSubtype) => m.mediaSubtypes?.includes(s) ?? false;
  return {
    id: m.id,
    kind: m.mediaType === MediaType.VIDEO ? 'video' : 'photo',
    filename: m.filename ?? '',
    width: m.width ?? 0,
    height: m.height ?? 0,
    duration: m.duration ?? 0,
    createdAt: m.creationTime,
    screenshot: has(MediaSubtype.SCREENSHOT),
    recording: has(MediaSubtype.SCREEN_RECORDING),
    live: has(MediaSubtype.LIVE_PHOTO),
  };
}

/** iOS translates smart album titles and exposes no language-neutral type for this one. */
const SELFIE_TITLES = new Set([
  'selfies', 'selfie', 'autofotos', 'selfis', 'autoritratti', "selfie's", 'selfieer', 'selfier', 'selfiet',
  '自拍', '自拍照', 'セルフィー', '셀피', '셀카', 'селфи', 'селфі', 'özçekimler', 'selfies e autorretratos',
]);

async function selfieIds(): Promise<Set<string>> {
  try {
    for (const album of await Album.getSmartAlbums()) {
      const title = (await album.getTitle()).toLowerCase();
      if (SELFIE_TITLES.has(title)) return new Set((await new Query().album(album).exeForMetadata()).map((m) => m.id));
    }
  } catch {
    // Smart albums need full access. Without them the Selfies row is simply hidden.
  }
  return new Set();
}

export const photos = {
  async index(): Promise<LibraryIndex> {
    const [meta, selfies] = await Promise.all([
      new Query().orderBy({ key: AssetField.CREATION_TIME, ascending: false }).exeForMetadata(),
      selfieIds(),
    ]);
    const items: Item[] = [];
    const favorites = new Set<string>();
    for (const m of meta) {
      const item = toItem(m);
      if (!item) continue;
      items.push(item);
      if (m.isFavorite) favorites.add(m.id);
    }
    return { items, favorites, selfies };
  },
  /** One iOS prompt for the whole batch. Rejects if the user cancels. */
  delete: (ids: readonly string[]) => Asset.delete(ids.map((id) => new Asset(id))),
  setFavorite: (id: string, on: boolean) => new Asset(id).setFavorite(on),
  isFavorite: (id: string) => new Asset(id).getFavorite(),
  isInCloud: (id: string) => new Asset(id).getIsInCloud(),
  /** Downloads from iCloud first when needed. */
  fileUri: (id: string) => new Asset(id).getUri(),
  measure(uri: string): number | null {
    try {
      return new File(uri.split('#')[0]!).size || null;
    } catch {
      return null;
    }
  },
  async hash(id: string): Promise<string> {
    const image = await Image.loadAsync({ uri: id }, { maxWidth: 100, maxHeight: 100 });
    try {
      return await Image.generateThumbhashAsync(image);
    } finally {
      image.release();
    }
  },
};

export type Photos = typeof photos;
