import { presentPermissionsPicker } from 'expo-media-library';
import { router } from 'expo-router';
import { Alert, ScrollView } from 'react-native';
import { useAccess } from '@/library/access';
import { actions, useVistara } from '@/store';
import { space } from '@/theme/tokens';
import { IconButton } from '@/ui/Button';
import { LinkRow, SwitchRow } from '@/ui/Row';
import { Header, Screen } from '@/ui/Screen';

export default function Settings() {
  const s = useVistara((v) => v.settings);
  const level = useAccess((a) => a.level);
  const reset = () =>
    Alert.alert(
      'Reset progress?',
      'Every photo goes back to unreviewed and the bin is emptied without deleting anything. Totals and streaks stay.',
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Reset', style: 'destructive', onPress: actions.resetProgress }],
    );
  return (
    <Screen sheet>
      <Header title="Settings" left={<IconButton icon="xmark" label="Close" onPress={() => router.back()} />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xxl }}>
        <SwitchRow title="Haptics" value={s.haptics} onChange={(v) => actions.setSetting('haptics', v)} />
        <SwitchRow title="Play videos automatically" value={s.autoplay} onChange={(v) => actions.setSetting('autoplay', v)} />
        <SwitchRow title="Mute videos" value={s.muted} onChange={(v) => actions.setSetting('muted', v)} />
        <SwitchRow title="Review favourites" body="Off keeps photos you have hearted out of the queue" value={s.includeFavorites}
          onChange={(v) => actions.setSetting('includeFavorites', v)} />
        {level === 'limited' && (
          <LinkRow title="Choose more photos" onPress={() => void presentPermissionsPicker().then(() => actions.refresh()).catch(() => {})} />
        )}
        {__DEV__ && <LinkRow title="Phone check" onPress={() => router.push('/check')} />}
        <LinkRow title="Reset progress" destructive onPress={reset} />
      </ScrollView>
    </Screen>
  );
}
