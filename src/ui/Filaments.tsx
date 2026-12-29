import { useIsFocused } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { color } from '@/theme/tokens';

/** Repeatable pseudo-random numbers, so the drawing never changes between renders. */
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Fine silver threads for the Welcome and Summary screens. Drawn once; only the layer moves. */
export function Filaments() {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reduced || !focused) return;
    drift.value = withRepeat(withTiming(1, { duration: 24_000, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(drift);
  }, [reduced, focused, drift]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: drift.value * -18 }, { rotateZ: `${drift.value * 2.5}deg` }],
  }));

  const art = useMemo(() => {
    const r = seeded(41);
    const cx = width * 0.72;
    const cy = height * 0.27;
    const threads = Array.from({ length: 16 }, (_, i) => {
      const spread = (i / 15 - 0.5) * height * 0.62;
      const bend = 60 + r() * 120;
      return {
        d: `M ${-40} ${cy + spread * 1.2} C ${width * 0.25} ${cy + spread * 0.5 - bend}, ${cx - 90} ${cy + spread * 0.12 + bend * 0.4}, ${cx} ${cy + spread * 0.08} S ${width * 0.95} ${cy - spread * 0.5}, ${width + 60} ${cy - spread * 0.9}`,
        opacity: 0.1 + r() * 0.28,
      };
    });
    const nodes = Array.from({ length: 22 }, () => {
      const a = r() * Math.PI * 2;
      const d = 14 + r() ** 1.6 * width * 0.5;
      return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.7, r: 0.7 + r() * 1.7, opacity: 0.3 + r() * 0.6 };
    });
    return { threads, nodes };
  }, [width, height]);

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={width} height={height}>
        {art.threads.map((t, i) => <Path key={i} d={t.d} stroke={color.silver} strokeWidth={0.7} opacity={t.opacity} fill="none" />)}
        {art.nodes.map((n, i) => <Circle key={i} cx={n.x} cy={n.y} r={n.r} fill={color.pulse} opacity={n.opacity} />)}
      </Svg>
    </Animated.View>
  );
}
