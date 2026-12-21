import { renderHook } from '@testing-library/react-native';

import { usePrompterEngine } from '../usePrompterEngine';

jest.mock('react-native-reanimated', () => ({
  useSharedValue: (v: unknown) => {
    // One object per hook instance, like the real shared value.
    const ref = jest.requireActual<typeof import('react')>('react').useRef({
      value: v,
      get() {
        return this.value;
      },
      set(n: unknown) {
        this.value = n;
      },
    });
    return ref.current;
  },
  useFrameCallback: () => undefined,
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnUI: (fn: () => void) => fn(),
  scheduleOnRN: (fn: () => void) => fn(),
}));

// Regression (Android, 2026-12): the recorder re-renders for its timer; a new
// engine object per render made PrompterView re-anchor and snap back to the
// start of the line, so the script never scrolled while recording.
it('returns the same engine object across re-renders', async () => {
  const hook = await renderHook(({ n }: { n: number }) => usePrompterEngine(() => n), {
    initialProps: { n: 1 },
  });
  const first = hook.result.current;
  await hook.rerender({ n: 2 });
  await hook.rerender({ n: 3 });
  expect(hook.result.current).toBe(first);
});
