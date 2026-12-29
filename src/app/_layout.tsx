import { Caveat_500Medium } from '@expo-google-fonts/caveat/500Medium';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useAccess } from '@/library/access';
import { useLibrarySync } from '@/library/useLibrarySync';
import { color } from '@/theme/tokens';

export default function Layout() {
  const [fontsReady, fontError] = useFonts({
    SpaceGrotesk_500Medium, SpaceGrotesk_600SemiBold, Inter_400Regular, Inter_600SemiBold, IBMPlexMono_400Regular, Caveat_500Medium,
  });
  const level = useAccess((s) => s.level);
  const check = useAccess((s) => s.check);

  useEffect(() => {
    void check();
    // Access can be changed in the Settings app while we are in the background.
    const sub = AppState.addEventListener('change', (state) => state === 'active' && void check());
    return () => sub.remove();
  }, [check]);

  useLibrarySync(level === 'all' || level === 'limited');

  // If the fonts fail, carry on with the system font.
  if ((!fontsReady && !fontError) || level === null) return <View style={{ flex: 1, backgroundColor: color.background }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: color.background }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.background } }}>
        <Stack.Screen name="index" />
        {/* Swiping right means "keep" here, so the back swipe is off. The close button replaces it. */}
        <Stack.Screen name="review" options={{ gestureEnabled: false }} />
        <Stack.Screen name="similar" />
        <Stack.Screen name="stats" />
        <Stack.Screen name="summary" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="bin" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="check" options={{ presentation: 'modal' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
