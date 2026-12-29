import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { color } from '@/theme/tokens';

export type IconName = Extract<SymbolViewProps['name'], string>;

export function Icon({ name, size = 22, tint = color.text }: { name: IconName; size?: number; tint?: string }) {
  return (
    <SymbolView
      name={name}
      size={size}
      tintColor={tint}
      weight="medium"
      resizeMode="scaleAspectFit"
      style={{ width: size, height: size }}
      accessibilityElementsHidden
    />
  );
}
