import { act, renderHook, waitFor } from '@testing-library/react-native';

import { migrate, type Db } from '@/db';
import { createTestDb } from '@/db/testing/nodeDb';
import { createSettingsRepository } from '@/features/settings';

import { usePrompterSettings } from '../usePrompterSettings';

let mockDb: Db;
jest.mock('@/db', () => {
  const actual = jest.requireActual('@/db/migrations');
  return { ...actual, useDb: () => mockDb };
});
jest.mock('expo-sqlite', () => ({}));

beforeEach(async () => {
  mockDb = createTestDb();
  await migrate(mockDb);
});

async function setup() {
  const hook = await renderHook(() => usePrompterSettings('s1', 'promptOnly'));
  await waitFor(() => expect(hook.result.current.loaded).toBe(true));
  return hook;
}

describe('usePrompterSettings', () => {
  it('starts with the promptOnly defaults and "all scripts" scope', async () => {
    const { result } = await setup();
    expect(result.current.layout.fontSize).toBe(48);
    expect(result.current.reading.speedWpm).toBe(140);
    expect(result.current.scope).toBe('all');
  });

  it('saves layout to the profile and reading globally', async () => {
    const { result } = await setup();
    await act(() => {
      result.current.updateLayout({ fontSize: 60 });
      result.current.updateReading({ speedWpm: 180 });
    });
    await act(() => result.current.flush());
    const repo = createSettingsRepository(mockDb);
    // Two quick changes to different targets must both be saved.
    expect((await repo.getReading()).speedWpm).toBe(180);
    expect((await repo.getLayout('promptOnly')).fontSize).toBe(60);
    expect((await repo.getLayout('front')).fontSize).toBe(36);
  });

  it('switches to "this script only" without touching global settings', async () => {
    const { result } = await setup();
    await act(() => result.current.setScope('script'));
    await act(() => result.current.flush());
    expect(result.current.scope).toBe('script');
    await act(() => result.current.updateLayout({ mirror: true }));
    await act(() => result.current.flush());
    const repo = createSettingsRepository(mockDb);
    expect((await repo.getScriptOverrides('s1')).layout?.promptOnly?.mirror).toBe(true);
    expect((await repo.getLayout('promptOnly')).mirror).toBe(false);
    expect(result.current.layout.mirror).toBe(true);

    await act(() => result.current.setScope('all'));
    await act(() => result.current.flush());
    expect(result.current.layout.mirror).toBe(false);
    expect(await repo.getScriptOverrides('s1')).toEqual({});
  });
});
