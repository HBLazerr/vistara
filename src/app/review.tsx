import { Image } from 'expo-image';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { VideoView } from 'expo-video';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Card } from '@/features/review/Card';
import { deck, useDeck } from '@/features/review/deckState';
import type { Size } from '@/features/review/fit';
import { PlaybackBar } from '@/features/review/PlaybackBar';
import { useDeckVideo } from '@/features/review/useDeckVideo';
import { queueHead, scopeLabel } from '@/library/scope';
import { estimateBytes, formatBytes, formatDuration } from '@/library/size';
import type { Item, Status } from '@/library/types';
import { actions, useScopedItems, useVistara } from '@/store';
import { color, radius, space } from '@/theme/tokens';
import { Button, IconButton } from '@/ui/Button';
import { feedback } from '@/ui/feedback';
import { Header, Message, Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';

/** Cards kept mounted: the visible one, the one behind it, and one decoding ahead. */
const DEPTH = 3;

function describe(i: Item): string {
  const kind = i.recording ? 'Screen recording' : i.kind === 'video' ? 'Video' : i.screenshot ? 'Screenshot' : i.live ? 'Live Photo' : 'Photo';
  const date = i.createdAt ? new Date(i.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No date';
  return i.kind === 'video' ? `${kind}, ${formatDuration(i.duration)}, ${date}` : `${kind}, ${date}`;
}

export default function Review() {
  const scope = useLocalSearchParams<{ scope?: string }>().scope ?? 'all';
  const phase = useVistara((s) => s.phase);
  const scoped = useScopedItems(scope);
  const rev = useVistara((s) => s.rev);
  const decisions = useVistara((s) => s.decisions);
  const favorites = useVistara((s) => s.favorites);
  const sizes = useVistara((s) => s.sizes);
  const byId = useVistara((s) => s.byId);
  const log = useVistara((s) => s.log);
  const session = useVistara((s) => s.session);
  const { leaving, entering } = useDeck();
  const focused = useIsFocused();
  const [box, setBox] = useState<Size | null>(null);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    actions.startSession();
    deck.clear();
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` tracks the mutable decisions map
  const { head, remaining } = useMemo(() => queueHead(scoped, decisions, DEPTH), [scoped, decisions, rev]);
  const inScope = useMemo(() => {
    const ids = new Set(scoped.map((i) => i.id));
    return (id: string) => ids.has(id);
  }, [scoped]);

  const top = head[0];
  const video = useDeckVideo(top, focused);
  const canUndo = useMemo(() => actions.undoable(inScope) !== null, [inScope, log, byId]);
  const last = log[log.length - 1];
  const previous = last && last.batch >= session.firstBatch && last.assetId !== top?.id ? byId.get(last.assetId) : undefined;

  const decide = useCallback((item: Item, status: Status) => {
    deck.leave(item, status);
    actions.decide([{ id: item.id, status }]);
    feedback[status]();
  }, []);

  const undo = () => {
    const entries = actions.undoable(inScope);
    if (!entries) return;
    if (entries.length === 1) deck.enter(entries[0]!.assetId, entries[0]!.next);
    actions.undo(inScope);
    feedback.select();
  };

  const onHold = useCallback((holding: boolean) => {
    setComparing(holding);
    if (holding) feedback.select();
  }, []);

  const favorite = (id: string) => {
    feedback.select();
    actions.toggleFavorite(id).catch(() => Alert.alert("Couldn't change favourite", 'Try again in a moment.'));
  };

  const close = () => (session.kept + session.binned > 0 ? router.replace('/summary') : router.back());

  const cards = [
    ...head.map((item, depth) => ({ item, depth, leaving: null as Status | null })),
    ...leaving.filter((l) => !head.some((h) => h.id === l.item.id)).map((l) => ({ item: l.item, depth: 0, leaving: l.status as Status | null })),
  ];
  const measured = top && sizes.get(top.id);

  return (
    <Screen>
      <Header
        title={scopeLabel(scope)}
        left={<IconButton icon="xmark" label="Close review" onPress={close} />}
        right={<IconButton icon="trash" label={`Bin, ${session.binned} added this session`} badge={session.binned} onPress={() => router.push('/bin')} />}
      />
      <Txt variant="meta" tone="textSecondary" style={{ textAlign: 'center' }}>{remaining.toLocaleString()} left</Txt>

      <View style={styles.stage}>
        <View testID="stage" style={{ flex: 1 }} onLayout={(e) => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
          {box && cards.map((c) => (
            <Card
              key={c.item.id}
              item={c.item}
              box={box}
              depth={c.depth}
              leaving={c.leaving}
              enterFrom={entering?.id === c.item.id ? entering.from : null}
              label={describe(c.item)}
              onDecide={decide}
              onGone={deck.gone}
              onHold={onHold}
            >
              {c.item === top && !c.leaving && video.phase === 'ready' ? (
                <VideoView player={video.player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
              ) : null}
            </Card>
          ))}
          {!top && phase === 'ready' && (
            <Message
              title={scoped.length ? "That's everything" : 'Nothing here'}
              body={scoped.length ? 'You have been through every item in this set.' : undefined}
              action={{ label: 'Finish', onPress: close }}
            />
          )}
          {phase === 'loading' && <Message busy title="Reading your library" />}
          {comparing && (
            <View style={[StyleSheet.absoluteFill, styles.compare]} pointerEvents="none">
              {previous ? (
                <>
                  <Image source={{ uri: previous.id }} style={StyleSheet.absoluteFill} contentFit="contain" />
                  <View style={styles.compareLabel}><Txt variant="control">Previous</Txt></View>
                </>
              ) : (
                <Message title="No previous photo yet" body="Hold after your first swipe to compare with the last one." />
              )}
            </View>
          )}
        </View>
      </View>

      {top && (
        <View style={styles.controls}>
          {top.kind === 'video' && <PlaybackBar key={top.id} player={video.player} phase={video.phase} duration={top.duration} onLoad={video.load} />}
          <Txt variant="meta" tone="textSecondary" style={{ textAlign: 'center' }}>
            {describe(top)}, {measured ? formatBytes(measured) : `about ${formatBytes(estimateBytes(top))}`}
          </Txt>
          <View style={styles.buttons}>
            <Button style={styles.wide} variant="secondary" icon="trash" label="Bin" onPress={() => decide(top, 'bin')} />
            <IconButton icon="arrow.uturn.backward" label="Undo" disabled={!canUndo} onPress={undo} />
            <IconButton
              icon={favorites.has(top.id) ? 'heart.fill' : 'heart'}
              tint={favorites.has(top.id) ? color.pulse : color.text}
              selected={favorites.has(top.id)}
              label="Favourite"
              onPress={() => favorite(top.id)}
            />
            <Button style={styles.wide} icon="checkmark" label="Keep" onPress={() => decide(top, 'keep')} />
          </View>
        </View>
      )}
      {!top && canUndo && (
        <View style={styles.controls}><Button variant="tertiary" icon="arrow.uturn.backward" label="Undo last" onPress={undo} /></View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, padding: space.l, overflow: 'hidden' },
  controls: { paddingHorizontal: space.l, gap: space.m },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  wide: { flex: 1, paddingHorizontal: space.m },
  compare: { zIndex: 20, backgroundColor: color.background, borderRadius: radius.panel },
  compareLabel: {
    position: 'absolute', top: space.l, alignSelf: 'center', paddingHorizontal: space.l, paddingVertical: space.s,
    borderRadius: radius.pill, backgroundColor: color.background,
  },
});
