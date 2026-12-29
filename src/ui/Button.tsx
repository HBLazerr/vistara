import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { color, radius, space, target } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

type Variant = 'primary' | 'secondary' | 'tertiary' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  hint?: string;
  style?: StyleProp<ViewStyle>;
};

const ink: Record<Variant, string> = {
  primary: color.onLight, secondary: color.text, tertiary: color.textSecondary, danger: color.error,
};

export function Button({ label, onPress, variant = 'primary', icon, disabled, loading, hint, style }: Props) {
  const tint = ink[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={({ pressed }) => [styles.base, styles[variant], pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      {/* Content stays laid out while loading so the button keeps its size. */}
      <View style={[styles.row, loading && { opacity: 0 }]}>
        {icon && <Icon name={icon} size={20} tint={tint} />}
        <Txt variant="control" style={{ color: tint, flexShrink: 1, textAlign: 'center' }}>{label}</Txt>
      </View>
      {loading && <ActivityIndicator style={StyleSheet.absoluteFill} color={tint} />}
    </Pressable>
  );
}

export function IconButton(props: {
  icon: IconName; label: string; onPress: () => void; disabled?: boolean; selected?: boolean; tint?: string; badge?: number;
}) {
  const { icon, label, onPress, disabled, selected, tint, badge } = props;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={space.xs}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected }}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Icon name={icon} tint={tint} />
      {!!badge && (
        <View style={styles.badge}>
          <Txt variant="meta" tone="onLight" maxFontSizeMultiplier={1.2}>{badge > 999 ? '999+' : badge}</Txt>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 52, paddingHorizontal: space.xl, paddingVertical: space.m, borderRadius: radius.input, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  primary: { backgroundColor: color.silver },
  secondary: { backgroundColor: color.raised },
  tertiary: { backgroundColor: 'transparent' },
  danger: { backgroundColor: color.raised },
  pressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.4 },
  icon: { minWidth: target, minHeight: target, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', top: 0, right: -2, minWidth: 20, paddingHorizontal: 5, paddingVertical: 1,
    borderRadius: radius.pill, backgroundColor: color.silver, alignItems: 'center',
  },
});
