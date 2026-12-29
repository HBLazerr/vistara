import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, space } from '@/theme/tokens';
import { Button } from './Button';
import { Txt } from './Txt';

/** `sheet` skips the top inset, because sheets already start below the status bar. */
export function Screen({ children, sheet }: { children: ReactNode; sheet?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.fill, { paddingTop: sheet ? space.l : insets.top, paddingBottom: Math.max(insets.bottom, space.l) }]}>
      {children}
    </View>
  );
}

export function Header({ title, left, right }: { title: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={styles.side}>{left}</View>
      <Txt variant="control" accessibilityRole="header" numberOfLines={1} style={styles.headerTitle}>{title}</Txt>
      <View style={[styles.side, { justifyContent: 'flex-end' }]}>{right}</View>
    </View>
  );
}

export function Message(props: {
  title: string; body?: string; action?: { label: string; onPress: () => void }; busy?: boolean;
}) {
  return (
    <View style={styles.message} accessibilityLiveRegion="polite">
      {props.busy && <ActivityIndicator color={color.silver} />}
      <Txt variant="section" style={{ textAlign: 'center' }}>{props.title}</Txt>
      {props.body && <Txt tone="textSecondary" style={{ textAlign: 'center' }}>{props.body}</Txt>}
      {props.action && <Button label={props.action.label} onPress={props.action.onPress} style={{ marginTop: space.s }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.background },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: space.l },
  side: { flexDirection: 'row', width: 96, alignItems: 'center' },
  headerTitle: { flex: 1, textAlign: 'center' },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.m, padding: space.x3 },
});
