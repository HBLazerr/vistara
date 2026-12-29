import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { currentStreak, longestStreak } from '@/features/stats/streak';
import { formatBytes } from '@/library/size';
import { useVistara } from '@/store';
import { color, space } from '@/theme/tokens';
import { IconButton } from '@/ui/Button';
import { Header, Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${label}: ${value}`}>
      <Txt tone="textSecondary" style={{ flexShrink: 1 }}>{label}</Txt>
      <Txt variant="section" style={{ fontVariant: ['tabular-nums'] }}>{value}</Txt>
    </View>
  );
}

export default function Stats() {
  const days = useVistara((s) => s.days);
  const deletions = useVistara((s) => s.deletions);
  const f = useMemo(() => {
    const keys = new Set(days.keys());
    const all = [...days.values()];
    return {
      streak: currentStreak(keys, Date.now()),
      longest: longestStreak(keys),
      reviewed: all.reduce((n, d) => n + d.reviewed, 0),
      deleted: deletions.reduce((n, d) => n + d.count, 0),
      bytes: deletions.reduce((n, d) => n + d.bytes, 0),
    };
  }, [days, deletions]);
  const dayCount = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

  return (
    <Screen>
      <Header title="Your progress" left={<IconButton icon="chevron.left" label="Back" onPress={() => router.back()} />} />
      <ScrollView contentContainerStyle={{ padding: space.xxl, gap: space.x3 }}>
        <View style={{ gap: space.s }}>
          <Txt variant="display" tone="pulse" accessibilityRole="header">{dayCount(f.streak)}</Txt>
          <Txt tone="textSecondary">
            {f.streak ? 'Current streak. Review at least one item a day to keep it going.' : 'Review one item today to start a streak.'}
          </Txt>
        </View>
        <View>
          <Figure label="Longest streak" value={dayCount(f.longest)} />
          <Figure label="Reviewed" value={f.reviewed.toLocaleString()} />
          <Figure label="Deleted" value={f.deleted.toLocaleString()} />
          <Figure label="Space, estimated" value={formatBytes(f.bytes)} />
        </View>
        <Txt variant="supporting" tone="textSecondary">
          Space is an estimate, because iOS does not share exact file sizes. It becomes available once items leave Recently Deleted.
        </Txt>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  figure: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: space.m,
    paddingVertical: space.l, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.outline,
  },
});
