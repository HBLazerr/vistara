import { useEvent } from 'expo';
import type { VideoPlayer } from 'expo-video';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { formatDuration } from '@/library/size';
import { actions, useVistara } from '@/store';
import { color, space, target } from '@/theme/tokens';
import { Button, IconButton } from '@/ui/Button';
import { Txt } from '@/ui/Txt';
import type { VideoPhase } from './useDeckVideo';

export function PlaybackBar({ player, phase, duration, onLoad }: {
  player: VideoPlayer; phase: VideoPhase; duration: number; onLoad: () => void;
}) {
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const time = useEvent(player, 'timeUpdate')?.currentTime ?? 0;
  const muted = useVistara((s) => s.settings.muted);
  const [width, setWidth] = useState(1);
  const [scrub, setScrub] = useState<number | null>(null);

  if (phase === 'cloud')
    return <View style={styles.bar}><Button style={{ flex: 1 }} variant="secondary" icon="icloud.and.arrow.down" label="Load from iCloud to play" onPress={onLoad} /></View>;
  if (phase !== 'ready')
    return (
      <View style={styles.bar}>
        <Txt variant="meta" tone="textSecondary" style={styles.note}>
          {phase === 'error' ? 'This video could not be played' : 'Loading video'}
        </Txt>
      </View>
    );

  const seconds = duration / 1000;
  const at = scrub ?? (phase === 'ready' ? time / Math.max(0.1, seconds) : 0);
  const seek = (fraction: number) => {
    const f = Math.min(1, Math.max(0, fraction));
    player.currentTime = f * seconds;
    return f;
  };
  const gesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((e) => setScrub(seek(e.x / width)))
    .onUpdate((e) => setScrub(seek(e.x / width)))
    .onFinalize(() => setScrub(null));

  return (
    <View style={styles.bar}>
      <IconButton icon={isPlaying ? 'pause.fill' : 'play.fill'} label={isPlaying ? 'Pause' : 'Play'} onPress={() => (isPlaying ? player.pause() : player.play())} />
      <GestureDetector gesture={gesture}>
        <View
          style={styles.touch}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Position"
          accessibilityValue={{ text: `${formatDuration(at * duration)} of ${formatDuration(duration)}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => player.seekBy(e.nativeEvent.actionName === 'increment' ? 5 : -5)}
        >
          <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(1, at) * 100}%` }]} /></View>
        </View>
      </GestureDetector>
      <Txt variant="meta" tone="textSecondary">{formatDuration(at * duration)} / {formatDuration(duration)}</Txt>
      <IconButton icon={muted ? 'speaker.slash' : 'speaker.wave.2'} label={muted ? 'Unmute' : 'Mute'} onPress={() => actions.setSetting('muted', !muted)} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 52 },
  note: { flex: 1, textAlign: 'center' },
  touch: { flex: 1, height: target, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: color.outlineStrong, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: color.silver },
});
