/** Mounts every screen with a fake library, to catch crashes and wiring mistakes. */
import type { ReactElement } from 'react';

const mockParams: Record<string, string> = {};
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
jest.mock('expo-router', () => ({ get router() { return mockRouter; }, useIsFocused: () => true, useLocalSearchParams: () => mockParams }));
// Animations finish instantly, so exit callbacks run.
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: (...a: unknown[]) => void, ...a: unknown[]) => fn(...a) }));
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const { View } = require('react-native');
  const finish = (v: unknown, _c?: unknown, done?: (finished: boolean) => void) => { if (done) queueMicrotask(() => done(true)); return v; };
  const easing = () => 0;
  return {
    __esModule: true,
    default: { View },
    Easing: { out: easing, inOut: easing, quad: easing, sin: easing },
    FadeIn: { duration: () => undefined },
    cancelAnimation() {}, interpolate: () => 0,
    useAnimatedStyle: (fn: () => object) => fn(),
    useReducedMotion: () => false,
    useSharedValue: (value: unknown) => useRef({ value }).current,
    withRepeat: (v: unknown) => v, withSpring: finish, withTiming: finish,
  };
});
jest.mock('react-native-gesture-handler', () => {
  const chain: unknown = new Proxy({}, { get: () => () => chain });
  return { Gesture: { Pan: () => chain, Pinch: () => chain, LongPress: () => chain, Simultaneous: () => chain }, GestureDetector: ({ children }: { children: unknown }) => children };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 50, bottom: 30, left: 0, right: 0 }) }));
jest.mock('@shopify/flash-list', () => ({ FlashList: require('react-native').FlatList }));
jest.mock('expo-image', () => ({ Image: Object.assign(require('react-native').Image, {}) }));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('expo', () => ({ ...jest.requireActual('expo'), useEvent: (_p: unknown, _n: string, initial: unknown) => initial }));
jest.mock('expo-video', () => {
  const player = { play: jest.fn(), pause: jest.fn(), replaceAsync: jest.fn(async () => {}), playing: false, status: 'readyToPlay', addListener: () => ({ remove() {} }) };
  return { VideoView: () => null, useVideoPlayer: () => player };
});
jest.mock('expo-haptics', () => ({
  impactAsync: async () => {}, selectionAsync: async () => {}, notificationAsync: async () => {},
  ImpactFeedbackStyle: {}, NotificationFeedbackType: {},
}));
jest.mock('expo-media-library', () => ({ presentPermissionsPicker: jest.fn(), getPermissionsAsync: jest.fn(), requestPermissionsAsync: jest.fn() }));
jest.mock('@/db/repo', () => ({
  createRepo: () => ({
    load: () => ({ decisions: new Map(), log: [], days: [], deletions: [], hashes: new Map(), sizes: new Map(), settings: {} }),
    decide() {}, undo() {}, restore() {}, recordDeletion() {}, saveHash() {}, saveSize() {}, saveSetting() {}, resetProgress() {},
  }),
}));
const mockDelete = jest.fn(async (_: readonly string[]) => {});
jest.mock('@/library/photos', () => {
  const t = new Date(2026, 3, 5, 12).getTime();
  const base = { kind: 'photo', filename: 'a.heic', width: 400, height: 300, duration: 0, screenshot: false, recording: false, live: false };
  return {
    photos: {
      index: async () => ({
        items: [
          { ...base, id: 'p1', createdAt: t },
          { ...base, id: 'p2', createdAt: t - 1000 },
          { ...base, id: 'v1', kind: 'video', duration: 9000, createdAt: t - 9e6 },
        ],
        favorites: new Set(), selfies: new Set(),
      }),
      hash: async () => '1QcSHQRnh493V4dIh4eXh1h4kJUI',
      isInCloud: async () => false, fileUri: async () => 'file:///v.mov', measure: () => 5_000_000,
      delete: (ids: readonly string[]) => mockDelete(ids),
      setFavorite: async () => {},
    },
  };
});

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Bin from '@/app/bin';
import Check from '@/app/check';
import Index from '@/app/index';
import Review from '@/app/review';
import Settings from '@/app/settings';
import Similar from '@/app/similar';
import Stats from '@/app/stats';
import Summary from '@/app/summary';
import { useAccess } from '@/library/access';
import { actions } from '@/store';

const show = async (ui: ReactElement) => { await render(ui); };
const press = async (name: string | RegExp) => { await act(async () => { fireEvent.press(screen.getByRole('button', { name })); }); };

beforeEach(async () => {
  jest.clearAllMocks();
  actions.resetProgress();
  await actions.refresh();
  useAccess.setState({ level: 'all', canAsk: true });
  mockParams.scope = 'all';
});

test('welcome asks for access, then points to Settings once denied', async () => {
  useAccess.setState({ level: 'none', canAsk: true });
  await show(<Index />);
  expect(screen.getByRole('button', { name: 'Allow photo access' })).toBeTruthy();
  await act(async () => useAccess.setState({ canAsk: false }));
  expect(screen.getByRole('button', { name: 'Open Settings' })).toBeTruthy();
});

test('home shows what is left and opens the deck', async () => {
  await show(<Index />);
  expect(screen.getByText('photos and videos left to review')).toBeTruthy();
  expect(screen.getByLabelText('Vistara, for mom')).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Similar shots/ })).toBeTruthy();
  await press(/^Videos/);
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/review', params: { scope: 'videos' } });
});

test('the deck bins, undoes, favourites and finishes', async () => {
  await show(<Review />);
  expect(screen.getByText('3 left')).toBeTruthy();
  await act(async () => { fireEvent(screen.getByTestId('stage'), 'layout', { nativeEvent: { layout: { width: 360, height: 600 } } }); });
  expect(screen.getByLabelText(/^Photo, .*2026/)).toBeTruthy();
  await press('Bin');
  expect(screen.getByText('2 left')).toBeTruthy();
  expect(actions.binItems().map((i) => i.id)).toEqual(['p1']);
  await press('Undo');
  expect(screen.getByText('3 left')).toBeTruthy();
  await press('Favourite');
  expect(screen.getByText('3 left')).toBeTruthy(); // stays put even though favourites are hidden
  await press('Favourite');
  await press('Keep');
  await press('Keep');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy());
  await press('Keep');
  expect(screen.getByText("That's everything")).toBeTruthy();
  await press('Finish');
  expect(mockRouter.replace).toHaveBeenCalledWith('/summary');
});

test('similar shots suggests one and bins the rest, with undo', async () => {
  await show(<Similar />);
  await waitFor(() => expect(screen.getByText('2 similar shots')).toBeTruthy());
  await press('Keep 1, bin 1');
  expect(actions.binItems().map((i) => i.id)).toEqual(['p2']);
  expect(screen.getByText('No sets left')).toBeTruthy();
  await press('Undo');
  expect(screen.getByText('2 similar shots')).toBeTruthy();
});

test('the bin survives a cancelled prompt, then deletes', async () => {
  actions.decide([{ id: 'p1', status: 'bin' }, { id: 'p2', status: 'bin' }]);
  await show(<Bin />);
  mockDelete.mockRejectedValueOnce(new Error('PHPhotosErrorDomain error 3072'));
  await press('Delete 2 items');
  expect(screen.getByRole('button', { name: 'Delete 2 items' })).toBeTruthy();
  await press('Photo 1 of 2');
  await press('Delete 1 item');
  expect(mockDelete).toHaveBeenLastCalledWith(['p2']);
  expect(screen.getByText('1 item deleted')).toBeTruthy();
});

test.each([['summary', <Summary />], ['stats', <Stats />], ['settings', <Settings />], ['check', <Check />]])('%s renders', async (_, ui) => {
  await show(ui);
  expect(screen.toJSON()).toBeTruthy();
});
