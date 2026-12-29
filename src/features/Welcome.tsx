import { useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useAccess } from '@/library/access';
import { space } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Filaments } from '@/ui/Filaments';
import { Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';
import { Wordmark } from '@/ui/Wordmark';

export function Welcome() {
  const { canAsk, request } = useAccess();
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    setBusy(true);
    await request().finally(() => setBusy(false));
  };
  return (
    <Screen>
      <Filaments />
      <View style={{ paddingHorizontal: space.xxl, paddingTop: space.l }}>
        <Wordmark />
      </View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', padding: space.xxl, gap: space.l }}>
        <Txt variant="display" accessibilityRole="header">Keep the photos that matter</Txt>
        <Txt tone="textSecondary">
          {canAsk
            ? 'Swipe right to keep, left to bin. Nothing is deleted until you empty the bin, and your photos never leave your phone.'
            : 'Photo access is off. Turn it on in Settings under Photos, then come back here.'}
        </Txt>
        {canAsk ? (
          <Button label="Allow photo access" onPress={ask} loading={busy} />
        ) : (
          <Button label="Open Settings" onPress={() => void Linking.openSettings()} />
        )}
      </ScrollView>
    </Screen>
  );
}
