import { Image } from 'expo-image';
import { memo, useEffect, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Item, Status } from '@/library/types';
import { color, motion, radius, space } from '@/theme/tokens';
import { Icon } from '@/ui/Icon';
import { Txt } from '@/ui/Txt';
import { fit, release, type Size } from './fit';

const SETTLE = { damping: 26, stiffness: 260, mass: 0.9 };

type Props = {
  item: Item;
  box: Size;
  /** 0 is the top card. Deeper cards are mounted early so their photo is already decoded. */
  depth: number;
  leaving: Status | null;
  /** Side to slide in from after an undo. */
  enterFrom: Status | null;
  label: string;
  onDecide: (item: Item, status: Status) => void;
  onGone: (id: string) => void;
  onHold: (holding: boolean) => void;
  children?: ReactNode;
};

const side = (s: Status) => {
  'worklet';
  return s === 'keep' ? 1 : -1;
};

export const Card = memo(function Card({ item, box, depth, leaving, enterFrom, label, onDecide, onGone, onHold, children }: Props) {
  const reduced = useReducedMotion();
  const away = box.width * 1.35;
  const active = depth === 0 && !leaving;

  const x = useSharedValue(enterFrom ? side(enterFrom) * away : 0);
  const flung = useSharedValue(false);
  const depthSV = useSharedValue(depth);
  const zoom = useSharedValue(1);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const holding = useSharedValue(false);

  const flyOut = (to: Status, velocity: number) => {
    'worklet';
    const speed = Math.min(1, Math.abs(velocity) / 2500);
    x.value = withTiming(
      side(to) * away,
      { duration: motion.entrance - speed * 90, easing: Easing.out(Easing.quad) },
      (finished) => {
        if (finished) scheduleOnRN(onGone, item.id);
      },
    );
  };

  useEffect(() => {
    depthSV.value = withTiming(depth, { duration: motion.control });
  }, [depth, depthSV]);

  useEffect(() => {
    if (leaving) {
      // A swipe has already started its own exit. Buttons start it here.
      if (!flung.value) {
        flung.value = true;
        flyOut(leaving, 0);
      }
    } else {
      flung.value = false;
      if (x.value !== 0) x.value = withSpring(0, SETTLE);
    }
    // Runs only when this card's fate changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  const swipe = Gesture.Pan()
    .enabled(active)
    .maxPointers(1)
    .activeOffsetX([-10, 10])
    .onUpdate((e) => {
      if (flung.value || holding.value || zoom.value > 1) return;
      x.value = e.translationX;
    })
    .onEnd((e) => {
      if (flung.value || holding.value) return;
      const to = release(x.value, e.velocityX, box.width);
      if (!to) {
        x.value = withSpring(0, { ...SETTLE, velocity: e.velocityX });
        return;
      }
      flung.value = true;
      flyOut(to, e.velocityX);
      scheduleOnRN(onDecide, item, to);
    });

  const movePhoto = Gesture.Pan()
    .enabled(active)
    .minPointers(2)
    .onUpdate((e) => {
      panX.value = e.translationX;
      panY.value = e.translationY;
    })
    .onFinalize(() => {
      panX.value = withSpring(0, SETTLE);
      panY.value = withSpring(0, SETTLE);
    });

  const pinch = Gesture.Pinch()
    .enabled(active)
    .onUpdate((e) => {
      zoom.value = Math.min(6, Math.max(1, e.scale));
    })
    .onFinalize(() => {
      zoom.value = withSpring(1, SETTLE);
    });

  const hold = Gesture.LongPress()
    .enabled(active)
    .minDuration(220)
    .maxDistance(10)
    .onStart(() => {
      if (zoom.value > 1) return;
      holding.value = true;
      scheduleOnRN(onHold, true);
    })
    .onFinalize(() => {
      if (!holding.value) return;
      holding.value = false;
      scheduleOnRN(onHold, false);
    });

  const cardStyle = useAnimatedStyle(() => {
    const d = depthSV.value;
    return {
      opacity: interpolate(d, [0, 1, 2], [1, 0.45, 0]),
      transform: [
        { translateX: x.value },
        { rotateZ: reduced ? '0deg' : `${interpolate(x.value, [-away, 0, away], [-9, 0, 9])}deg` },
        { scale: 1 - d * 0.05 },
      ],
    };
  });
  const photoStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: panX.value }, { translateY: panY.value }, { scale: zoom.value }],
  }));
  const keepStyle = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [20, box.width * 0.25], [0, 1], 'clamp') }));
  const binStyle = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [-box.width * 0.25, -20], [1, 0], 'clamp') }));

  const size = fit(item, box);
  return (
    <GestureDetector gesture={Gesture.Simultaneous(swipe, movePhoto, pinch, hold)}>
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.card, { zIndex: leaving ? 10 : 5 - depth }, cardStyle]}
        pointerEvents={active ? 'auto' : 'none'}
        accessible={active}
        accessibilityElementsHidden={!active}
        accessibilityRole="image"
        accessibilityLabel={label}
        accessibilityHint="Swipe up or down to choose an action"
        accessibilityActions={[{ name: 'keep', label: 'Keep' }, { name: 'bin', label: 'Bin' }]}
        onAccessibilityAction={(e) => onDecide(item, e.nativeEvent.actionName as Status)}
      >
        <Animated.View style={[size, styles.photo, photoStyle]}>
          <Image source={{ uri: item.id }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
          {children}
        </Animated.View>
        <Animated.View style={[styles.badge, { left: space.l }, keepStyle]}>
          <Icon name="checkmark" size={18} tint={color.success} />
          <Txt variant="control">Keep</Txt>
        </Animated.View>
        <Animated.View style={[styles.badge, { right: space.l }, binStyle]}>
          <Icon name="trash" size={18} tint={color.error} />
          <Txt variant="control">Bin</Txt>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  card: { alignItems: 'center', justifyContent: 'center' },
  photo: { borderRadius: radius.panel, overflow: 'hidden', backgroundColor: color.surface },
  badge: {
    position: 'absolute', top: space.l, flexDirection: 'row', alignItems: 'center', gap: space.s,
    paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: radius.pill, backgroundColor: color.background,
  },
});
