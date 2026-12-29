import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { photos, type LibraryIndex } from '@/library/photos';
import { formatBytes } from '@/library/size';
import { space } from '@/theme/tokens';
import { Button, IconButton } from '@/ui/Button';
import { Header, Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';

/** Development only: tests the parts that depend on Expo Go and a real photo library. Read-only. */
export default function Check() {
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setLines([]);
    const step = async <T,>(name: string, fn: () => Promise<[string, T]>): Promise<T | undefined> => {
      const t = Date.now();
      try {
        const [text, value] = await fn();
        setLines((l) => [...l, `OK    ${name}: ${text} (${Date.now() - t} ms)`]);
        return value;
      } catch (e) {
        setLines((l) => [...l, `FAIL  ${name}: ${e instanceof Error ? e.message : String(e)}`]);
        return undefined;
      }
    };
    const index = await step<LibraryIndex>('Index', async () => {
      const i = await photos.index();
      const n = (f: (x: (typeof i.items)[number]) => boolean) => i.items.filter(f).length;
      return [`${i.items.length} items, ${n((x) => x.kind === 'video')} videos, ${n((x) => x.screenshot)} screenshots, ${i.selfies.size} selfies, ${i.favorites.size} favourites`, i];
    });
    const photo = index?.items.find((i) => i.kind === 'photo');
    if (photo) await step('Compare hash', async () => [await photos.hash(photo.id), null]);
    const video = index?.items.find((i) => i.kind === 'video');
    if (video) {
      const cloud = await step('Video in iCloud', async () => {
        const c = await photos.isInCloud(video.id);
        return [String(c), c];
      });
      if (cloud === false)
        await step('Video file size', async () => {
          const bytes = photos.measure(await photos.fileUri(video.id));
          return [bytes ? formatBytes(bytes) : 'not readable, estimates will be used', null];
        });
    }
    setBusy(false);
  };

  return (
    <Screen sheet>
      <Header title="Phone check" left={<IconButton icon="xmark" label="Close" onPress={() => router.back()} />} />
      <ScrollView contentContainerStyle={{ padding: space.xxl, gap: space.m }}>
        <Txt tone="textSecondary">Tests library access on this phone. Nothing is changed or deleted.</Txt>
        <Button label="Run check" loading={busy} onPress={run} />
        {lines.map((l) => <Txt key={l} variant="meta" selectable>{l}</Txt>)}
      </ScrollView>
    </Screen>
  );
}
