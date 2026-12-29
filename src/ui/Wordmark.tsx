import { StyleSheet, View } from 'react-native';
import { font, space } from '@/theme/tokens';
import { Txt } from './Txt';

export function Wordmark() {
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="Vistara, for mom">
      <Txt style={styles.name} maxFontSizeMultiplier={1.3}>Vistara</Txt>
      <Txt tone="pulse" style={styles.note} maxFontSizeMultiplier={1.3}>for mom</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', gap: space.s, flexShrink: 1 },
  name: { fontFamily: font.title, fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  note: { fontFamily: font.script, fontSize: 19, lineHeight: 24 },
});
