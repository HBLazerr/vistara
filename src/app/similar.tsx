import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { suggestBest, timeClusters } from '@/features/similar/cluster';
import { groupKey, planGroups } from '@/features/similar/plan';
import { photos } from '@/library/photos';
import type { Item } from '@/library/types';
import { actions, useVistara, vistara } from '@/store';
import { color, radius, space } from '@/theme/tokens';
import { Button, IconButton } from '@/ui/Button';
import { feedback } from '@/ui/feedback';
import { Icon } from '@/ui/Icon';
import { Header, Message, Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';

const LOOKAHEAD = 3;
const PARALLEL = 2;

export default function Similar() {
  const items = useVistara((s) => s.items);
  const phase = useVistara((s) => s.phase);
  const hashes = useVistara((s) => s.hashes);
  const decisions = useVistara((s) => s.decisions);
  const log = useVistara((s) => s.log);
  const rev = useVistara((s) => s.rev);
  const focused = useIsFocused();
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [myBatch, setMyBatch] = useState<number | null>(null);

  const clusters = useMemo(() => timeClusters(items), [items]);
  const plan = useMemo(
    () => planGroups(clusters, hashes, failed, decisions, skipped, LOOKAHEAD),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` tracks the mutable maps
    [clusters, hashes, failed, decisions, skipped, rev],
  );

  const pendingKey = plan.pending.slice(0, PARALLEL).join('|');
  useEffect(() => {
    if (!pendingKey || !focused) return;
    let live = true;
    const ids = pendingKey.split('|');
    void Promise.allSettled(ids.map((id) => photos.hash(id))).then((results) => {
      const bad: string[] = [];
      results.forEach((r, n) => {
        if (r.status === 'fulfilled' && r.value) actions.saveHash(ids[n]!, r.value);
        else bad.push(ids[n]!);
      });
      if (live && bad.length) setFailed((f) => new Set([...f, ...bad]));
    });
    return () => {
      live = false;
    };
  }, [pendingKey, focused]);

  const group = plan.groups[0];
  const canUndo = myBatch !== null && log[log.length - 1]?.batch === myBatch;

  const apply = (keep: ReadonlySet<string>) => {
    if (!group) return;
    actions.decide(group.map((i) => ({ id: i.id, status: keep.has(i.id) ? 'keep' : 'bin' })));
    const entries = actions.undoable(() => true);
    setMyBatch(entries?.[0]?.batch ?? null);
    feedback.bin();
  };

  return (
    <Screen>
      <Header
        title="Similar shots"
        left={<IconButton icon="chevron.left" label="Back" onPress={() => router.back()} />}
        right={
          <IconButton
            icon="arrow.uturn.backward"
            label="Undo"
            disabled={!canUndo}
            onPress={() => {
              actions.undo();
              setMyBatch(null);
              feedback.select();
            }}
          />
        }
      />
      {group ? (
        <Picker key={groupKey(group)} group={group} onApply={apply} onSkip={() => setSkipped((s) => new Set(s).add(groupKey(group)))} />
      ) : plan.pending.length || phase === 'loading' ? (
        <Message busy title="Comparing photos" body="Photos stored only in iCloud take longer." />
      ) : (
        <Message
          title="No sets left"
          body={failed.size ? `${failed.size} photos could not be compared, possibly because they are in iCloud and you are offline.` : 'Bursts and repeated shots will show up here.'}
          action={failed.size ? { label: 'Try again', onPress: () => setFailed(new Set()) } : { label: 'Back', onPress: () => router.back() }}
        />
      )}
    </Screen>
  );
}

function Picker({ group, onApply, onSkip }: { group: Item[]; onApply: (keep: ReadonlySet<string>) => void; onSkip: () => void }) {
  const favorites = useVistara((s) => s.favorites);
  const [best] = useState(() => suggestBest(group, favorites).id);
  // Anything already kept or favourited starts selected, so it is never binned by default.
  const [keep, setKeep] = useState<ReadonlySet<string>>(() => {
    const { decisions } = vistara.store.getState();
    return new Set([best, ...group.filter((i) => favorites.has(i.id) || decisions.get(i.id) === 'keep').map((i) => i.id)]);
  });
  const [zoomed, setZoomed] = useState<string | null>(null);
  const binned = group.length - keep.size;

  const toggle = (id: string) => {
    feedback.select();
    setKeep((k) => {
      const next = new Set(k);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };
  const date = group[0]!.createdAt;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.intro}>
        <Txt variant="section" accessibilityRole="header">{group.length} similar shots</Txt>
        <Txt variant="supporting" tone="textSecondary">
          {date ? `${new Date(date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}. ` : ''}
          Tap to choose what to keep. Hold to look closer.
        </Txt>
      </View>
      <View style={{ flex: 1 }}>
        <FlashList
          data={group}
          numColumns={2}
          extraData={keep}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: space.m }}
          renderItem={({ item }) => {
            const on = keep.has(item.id);
            return (
              <Pressable
                onPress={() => toggle(item.id)}
                onLongPress={() => setZoomed(item.id)}
                onPressOut={() => setZoomed(null)}
                delayLongPress={220}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${item.id === best ? 'Suggested. ' : ''}Shot ${group.indexOf(item) + 1} of ${group.length}`}
                style={styles.cell}
              >
                <View style={[styles.tile, { aspectRatio: item.width / Math.max(1, item.height), borderColor: on ? color.silver : 'transparent' }]}>
                  <Image source={{ uri: item.id }} style={[StyleSheet.absoluteFill, !on && { opacity: 0.45 }]} contentFit="cover" recyclingKey={item.id} />
                </View>
                <View style={styles.tag}>
                  <Icon name={on ? 'checkmark.circle.fill' : 'trash'} size={16} tint={on ? color.success : color.error} />
                  <Txt variant="supporting">{on ? 'Keep' : 'Bin'}</Txt>
                  {item.id === best && <Txt variant="supporting" tone="textSecondary">Suggested</Txt>}
                </View>
              </Pressable>
            );
          }}
        />
        {zoomed && (
          <View style={styles.zoom} pointerEvents="none">
            <Image source={{ uri: zoomed }} style={StyleSheet.absoluteFill} contentFit="contain" />
          </View>
        )}
      </View>
      <View style={styles.footer}>
        <Button
          label={binned === 0 ? `Keep all ${group.length}` : keep.size === 0 ? `Bin all ${group.length}` : `Keep ${keep.size}, bin ${binned}`}
          onPress={() => onApply(keep)}
        />
        <Button variant="tertiary" label="Skip for now" onPress={onSkip} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { paddingHorizontal: space.l, paddingBottom: space.l, gap: space.xs },
  cell: { flex: 1, padding: space.xs },
  tile: { width: '100%', borderRadius: radius.input, overflow: 'hidden', borderWidth: 2, backgroundColor: color.surface },
  tag: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s, padding: space.s },
  zoom: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: color.background },
  footer: { paddingHorizontal: space.l, paddingTop: space.m, gap: space.xs },
});
