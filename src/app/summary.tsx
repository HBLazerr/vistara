import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { currentStreak } from '@/features/stats/streak';
import { formatBytes } from '@/library/size';
import { actions, useVistara } from '@/store';
import { motion, space } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Filaments } from '@/ui/Filaments';
import { Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';

export default function Summary() {
  const session = useVistara((s) => s.session);
  const days = useVistara((s) => s.days);
  const items = useVistara((s) => s.items);
  const rev = useVistara((s) => s.rev);
  const reduced = useReducedMotion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` tracks the mutable decisions map
  const waiting = useMemo(() => actions.binItems().length, [items, rev]);
  const streak = currentStreak(new Set(days.keys()), Date.now());
  const total = session.kept + session.binned;

  return (
    <Screen>
      <Filaments />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', padding: space.xxl, gap: space.x3 }}>
        <Animated.View entering={reduced ? undefined : FadeIn.duration(motion.reveal)} style={{ gap: space.m }}>
          <Txt variant="display" accessibilityRole="header">{total.toLocaleString()} reviewed</Txt>
          <Txt tone="textSecondary">
            You kept {session.kept.toLocaleString()} and binned {session.binned.toLocaleString()}
            {session.bytes > 0 ? `, about ${formatBytes(session.bytes)}` : ''}.
          </Txt>
          {streak > 0 && <Txt tone="pulse">{streak === 1 ? 'First day of a new streak' : `${streak} days in a row`}</Txt>}
        </Animated.View>
        <View style={{ gap: space.s }}>
          {waiting > 0 && <Button label={`Open bin (${waiting.toLocaleString()})`} onPress={() => router.push('/bin')} />}
          <Button variant={waiting > 0 ? 'secondary' : 'primary'} label="Back to home" onPress={() => router.dismissTo('/')} />
        </View>
      </ScrollView>
    </Screen>
  );
}
