import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { formatBytes, formatDuration, sumBytes } from '@/library/size';
import { actions, useVistara } from '@/store';
import type { DeleteResult } from '@/store/create';
import { color, radius, space } from '@/theme/tokens';
import { Button, IconButton } from '@/ui/Button';
import { feedback } from '@/ui/feedback';
import { Header, Message, Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';

const plural = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'item' : 'items'}`;

export default function Bin() {
  const items = useVistara((s) => s.items);
  const sizes = useVistara((s) => s.sizes);
  const rev = useVistara((s) => s.rev);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Extract<DeleteResult, { ok: true }> | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` tracks the mutable decisions map
  const binned = useMemo(() => actions.binItems(), [items, rev]);

  const empty = async () => {
    setBusy(true);
    const result = await actions.emptyBin();
    setBusy(false);
    if (result.ok) {
      setDone(result);
      feedback.success();
    } else if (!result.cancelled) {
      Alert.alert('Nothing was deleted', `Your bin is unchanged. ${result.message}`);
    }
  };

  return (
    <Screen sheet>
      <Header title="Bin" left={<IconButton icon="xmark" label="Close" onPress={() => router.back()} />} />
      {binned.length === 0 ? (
        done ? (
          <Message
            title={`${plural(done.count)} deleted`}
            body={`They stay in Recently Deleted in Photos for up to 30 days. About ${formatBytes(done.bytes)} comes back once they are gone from there.`}
            action={{ label: 'Done', onPress: () => router.back() }}
          />
        ) : (
          <Message title="The bin is empty" body="Photos you swipe left wait here until you delete them." />
        )
      ) : (
        <>
          <Txt variant="supporting" tone="textSecondary" style={styles.hint}>Tap anything you want to keep after all.</Txt>
          <FlashList
            data={binned}
            numColumns={3}
            keyExtractor={(i) => i.id}
            contentContainerStyle={{ paddingHorizontal: space.m }}
            renderItem={({ item, index }) => (
              <Pressable
                disabled={busy}
                onPress={() => {
                  actions.restore([item.id]);
                  feedback.select();
                }}
                accessibilityRole="button"
                accessibilityLabel={`${item.kind === 'video' ? 'Video' : 'Photo'} ${index + 1} of ${binned.length}`}
                accessibilityHint="Takes it out of the bin and keeps it"
                style={({ pressed }) => [styles.cell, pressed && { opacity: 0.5 }]}
              >
                <Image source={{ uri: item.id }} style={styles.thumb} contentFit="cover" recyclingKey={item.id} />
                {item.kind === 'video' && (
                  <View style={styles.length}><Txt variant="meta" maxFontSizeMultiplier={1.3}>{formatDuration(item.duration)}</Txt></View>
                )}
              </Pressable>
            )}
          />
          <View style={styles.footer}>
            <Txt variant="supporting" tone="textSecondary">
              About {formatBytes(sumBytes(binned, sizes))}. If you use iCloud Photos, these are also removed from your other devices.
            </Txt>
            <Button variant="danger" icon="trash" label={`Delete ${plural(binned.length)}`} loading={busy} onPress={empty} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { textAlign: 'center', paddingBottom: space.m },
  cell: { flex: 1, padding: 2 },
  thumb: { width: '100%', aspectRatio: 1, borderRadius: radius.small, backgroundColor: color.surface },
  length: { position: 'absolute', right: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.small, backgroundColor: color.background },
  footer: { padding: space.l, paddingBottom: 0, gap: space.m },
});
