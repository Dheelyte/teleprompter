import { act, fireEvent, render } from '@testing-library/react-native';

import { Snackbar } from '../Snackbar';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const message = { id: 1, text: 'Switched to Auto.' };

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

// Regression (Android, 2026-12): the recorder passed an inline onDismiss and
// re-rendered every 500 ms, which restarted the timer forever.
it('dismisses after its duration even if the parent re-renders with a new onDismiss', async () => {
  const dismissed = jest.fn();
  const view = await render(<Snackbar message={message} onDismiss={() => dismissed()} />);
  for (let i = 0; i < 20; i++) {
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    await view.rerender(<Snackbar message={message} onDismiss={() => dismissed()} />);
  }
  expect(dismissed).toHaveBeenCalledTimes(1);
});

it('can be closed with its dismiss button', async () => {
  const dismissed = jest.fn();
  const view = await render(<Snackbar message={message} onDismiss={dismissed} />);
  await fireEvent.press(view.getByTestId('snackbar-dismiss'));
  expect(dismissed).toHaveBeenCalled();
});
