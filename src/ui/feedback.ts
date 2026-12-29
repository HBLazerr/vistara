import * as Haptics from 'expo-haptics';
import { vistara } from '@/store';

const on = () => vistara.store.getState().settings.haptics;
const quiet = (p: Promise<unknown>) => void p.catch(() => {});

export const feedback = {
  keep: () => on() && quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  bin: () => on() && quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid)),
  select: () => on() && quiet(Haptics.selectionAsync()),
  success: () => on() && quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
