import { render } from '@testing-library/react-native';

import { DEFAULT_LAYOUTS, type LayoutProfile } from '@/features/settings';
import { initI18n } from '@/lib/i18n';

import { LayoutFields } from '../SettingsSheet';

jest.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: 'en-GB' }] }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), impactAsync: jest.fn() }));
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
  useTapGesture: () => ({}),
  useCompetingGestures: () => ({}),
}));

beforeAll(() => {
  initI18n();
});

async function labels(profile: LayoutProfile) {
  const view = await render(
    <LayoutFields profile={profile} layout={DEFAULT_LAYOUTS[profile]} onLayout={() => undefined} />,
  );
  return (text: string) => view.queryAllByText(text).length > 0;
}

// Settings shows only the controls that apply to the chosen layout (design brief, section 8).
it('prompt-only: mirroring, but no text-area height or background dimming', async () => {
  const has = await labels('promptOnly');
  expect(has('Mirror text (for glass rigs)')).toBe(true);
  expect(has('Text area height')).toBe(false);
  expect(has('Background dimming')).toBe(false);
});

it('front camera: text-area height and dimming, no mirroring', async () => {
  const has = await labels('front');
  expect(has('Text area height')).toBe(true);
  expect(has('Background dimming')).toBe(true);
  expect(has('Mirror text (for glass rigs)')).toBe(false);
});
