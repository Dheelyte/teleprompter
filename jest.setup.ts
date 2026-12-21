// Shared Jest setup. Native modules are mocked per test where needed.
// Reanimated and Worklets need their native part (see test/reanimatedMock.ts).
// jest.mock factories are hoisted above imports, so they must use require().
/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('react-native-worklets', () => require('./test/workletsMock'));
jest.mock('react-native-reanimated', () => require('./test/reanimatedMock'));
/* eslint-enable @typescript-eslint/no-require-imports */

export {};
