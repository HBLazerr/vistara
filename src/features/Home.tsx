import { FlashList } from '@shopify/flash-list';
import { presentPermissionsPicker } from 'expo-media-library';
import { router, useIsFocused } from 'expo-router';
import { useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { currentStreak } from '@/features/stats/streak';
import { timeClusters } from '@/features/similar/cluster';
import { useAccess } from '@/library/access';
import { itemsInScope, monthLabel, monthProgress } from '@/library/scope';
import type { Item, Scope } from '@/library/types';
import { actions, useExcluded, useVistara, vistara } from '@/store';
import { color, space } from '@/theme/tokens';
import { Button, IconButton } from '@/ui/Button';
import type { IconName } from '@/ui/Icon';
import { LinkRow } from '@/ui/Row';
import { Message, Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';
import { Wordmark } from '@/ui/Wordmark';

const CATEGORIES: { scope: Scope; title: string; icon: IconName }[] = [
  { scope: 'screenshots', title: 'Screenshots', icon: 'rectangle.dashed' },
  { scope: 'videos', title: 'Videos', icon: 'video' },
  { scope: 'selfies', title: 'Selfies', icon: 'person.crop.square' },
];

/** Home stays mounted under the deck. Holding `rev` still while hidden keeps swiping cheap. */
function useVisibleRev() {
  const rev = useVistara((s) => s.rev);
  const focused = useIsFocused();
  const held = useRef(rev);
  if (focused) held.current = rev;
  return held.current;
}

const review = (scope: Scope) => router.push({ pathname: '/review', params: { scope } });

export function Home() {
  const phase = useVistara((s) => s.phase);
  const error = useVistara((s) => s.error);
  const items = useVistara((s) => s.items);
  const selfies = useVistara((s) => s.selfies);
  const days = useVistara((s) => s.days);
  const excluded = useExcluded();
  const rev = useVisibleRev();
  const level = useAccess((s) => s.level);

  const clusters = useMemo(() => timeClusters(items), [items]);
  const scoped = useMemo(
    () => CATEGORIES.map((c) => ({ ...c, items: itemsInScope(items, c.scope, { selfies, excluded }) })),
    [items, selfies, excluded],
  );
  const data = useMemo(() => {
    const { decisions } = vistara.store.getState();
    const undecided = (list: readonly Item[]) => list.reduce((n, i) => n + (decisions.has(i.id) ? 0 : 1), 0);
    const months = monthProgress(items, decisions, excluded);
    return {
      months,
      left: items.reduce((n, i) => n + (decisions.has(i.id) || excluded(i.id) ? 0 : 1), 0),
      binned: actions.binItems().length,
      categories: scoped.map((c) => ({ ...c, total: c.items.length, left: undecided(c.items) })).filter((c) => c.total > 0),
      sets: clusters.filter((c) => c.some((i) => !decisions.has(i.id))).length,
    };
    // `rev` stands in for the decisions map, which is mutated in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, scoped, clusters, excluded, rev]);

  if (phase === 'error')
    return (
      <Screen>
        <Message title="Couldn't read your library" body={error ?? undefined} action={{ label: 'Try again', onPress: () => void actions.refresh() }} />
      </Screen>
    );
  if (phase !== 'ready')
    return <Screen><Message busy title="Reading your library" body="Large libraries can take a few seconds." /></Screen>;

  const streak = currentStreak(new Set(days.keys()), Date.now());
  const header = (
    <View style={{ gap: space.x3 }}>
      <View style={{ gap: space.l, paddingTop: space.xxl }}>
        <Txt variant="display" accessibilityRole="header" style={{ fontVariant: ['tabular-nums'] }}>
          {items.length === 0 ? 'No photos here' : data.left ? data.left.toLocaleString() : 'All reviewed'}
        </Txt>
        <Txt tone="textSecondary" style={{ marginTop: -space.s }}>
          {items.length === 0
            ? level === 'limited' ? 'You have not shared any photos with this app yet.' : 'Your library is empty.'
            : data.left ? 'photos and videos left to review' : 'New photos will show up here.'}
        </Txt>
        {data.left > 0 && (
          <Button label={days.size ? 'Continue reviewing' : 'Start reviewing'} onPress={() => review('all')} />
        )}
        {level === 'limited' && (
          <Button variant="secondary" label="Choose more photos" hint="Only the photos you shared are shown"
            onPress={() => void presentPermissionsPicker().then(() => actions.refresh()).catch(() => {})} />
        )}
      </View>
      <View>
        {data.categories.map((c) => (
          <LinkRow key={c.scope} title={c.title} icon={c.icon} progress={1 - c.left / c.total}
            detail={c.left ? `${c.left.toLocaleString()} left` : 'Done'} onPress={() => review(c.scope)} />
        ))}
        {data.sets > 0 && (
          <LinkRow title="Similar shots" icon="square.on.square" detail={`Up to ${data.sets.toLocaleString()} sets`} onPress={() => router.push('/similar')} />
        )}
        <LinkRow title="Your progress" icon="flame" detail={streak ? `${streak} day streak` : 'No streak yet'} onPress={() => router.push('/stats')} />
      </View>
      {data.months.length > 0 && <Txt variant="section" accessibilityRole="header">Months</Txt>}
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <Wordmark />
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <IconButton icon="trash" label={`Bin, ${data.binned} items`} badge={data.binned} onPress={() => router.push('/bin')} />
          <IconButton icon="gearshape" label="Settings" onPress={() => router.push('/settings')} />
        </View>
      </View>
      <FlashList
        data={data.months}
        keyExtractor={(m) => m.key}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: space.xxl, paddingBottom: space.x5 }}
        renderItem={({ item: m }) => (
          <LinkRow title={monthLabel(m.key)} progress={m.decided / m.total}
            detail={m.decided === m.total ? 'Done' : `${m.decided.toLocaleString()} / ${m.total.toLocaleString()}`}
            onPress={() => review(m.key)} />
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52,
    paddingLeft: space.xxl, paddingRight: space.l, backgroundColor: color.background,
  },
});
