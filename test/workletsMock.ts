/** Worklets run synchronously on the JS thread in tests. */
export const scheduleOnRN = <A extends unknown[]>(fn: (...a: A) => void, ...args: A) => fn(...args);
export const scheduleOnUI = <A extends unknown[]>(fn: (...a: A) => void, ...args: A) => fn(...args);
export const runOnJS =
  <A extends unknown[]>(fn: (...a: A) => void) =>
  (...args: A) =>
    fn(...args);
export const runOnUI = runOnJS;
