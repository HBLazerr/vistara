import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { color, space } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

export function ProgressBar({ value }: { value: number }) {
  return (
    <View style={styles.track} accessibilityElementsHidden>
      <View style={[styles.bar, { width: `${Math.min(1, Math.max(0, value)) * 100}%` }]} />
    </View>
  );
}

export function LinkRow(props: {
  title: string; detail?: string; icon?: IconName; progress?: number; onPress: () => void; children?: ReactNode; destructive?: boolean;
}) {
  const done = props.progress !== undefined && props.progress >= 1;
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={[props.title, props.detail].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      {props.icon && <Icon name={props.icon} tint={color.atmospheric} />}
      <View style={{ flex: 1, gap: space.xs }}>
        <View style={styles.line}>
          <Txt style={{ flexShrink: 1 }} tone={props.destructive ? 'error' : 'text'}>{props.title}</Txt>
          {props.detail && <Txt variant="meta" tone="textSecondary">{props.detail}</Txt>}
        </View>
        {props.progress !== undefined && !done && <ProgressBar value={props.progress} />}
      </View>
      <Icon name={done ? 'checkmark' : 'chevron.right'} size={14} tint={done ? color.success : color.atmospheric} />
    </Pressable>
  );
}

export function SwitchRow(props: { title: string; body?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Txt>{props.title}</Txt>
        {props.body && <Txt variant="supporting" tone="textSecondary">{props.body}</Txt>}
      </View>
      <Switch
        value={props.value}
        onValueChange={props.onChange}
        accessibilityLabel={props.title}
        trackColor={{ true: color.atmospheric, false: color.raised }}
        thumbColor={color.silver}
        ios_backgroundColor={color.raised}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: space.l, minHeight: 56, paddingVertical: space.m,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.outline,
  },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.m },
  track: { height: 2, borderRadius: 1, backgroundColor: color.raised, overflow: 'hidden' },
  bar: { height: 2, backgroundColor: color.pulse },
});
