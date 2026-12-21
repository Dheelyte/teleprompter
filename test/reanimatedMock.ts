/**
 * Minimal Reanimated mock for Jest. The official `react-native-reanimated/mock`
 * crashes under jest-expo's native presets in Reanimated 4.7 (it initialises the
 * native module with the JS implementation). Covers only what the app uses;
 * animations jump straight to their final value.
 */
import { createElement, forwardRef, useState, type ComponentType } from 'react';
import { FlatList, ScrollView, Text, View } from 'react-native';

type SV<T> = {
  value: T;
  get: () => T;
  set: (v: T | ((p: T) => T)) => void;
  modify: (fn: (v: T) => T) => void;
};

function makeShared<T>(initial: T): SV<T> {
  const sv: SV<T> = {
    value: initial,
    get: () => sv.value,
    set: (v) => {
      sv.value = typeof v === 'function' ? (v as (p: T) => T)(sv.value) : v;
    },
    modify: (fn) => {
      sv.value = fn(sv.value);
    },
  };
  return sv;
}

export function useSharedValue<T>(initial: T): SV<T> {
  const [sv] = useState(() => makeShared(initial));
  return sv;
}
export const useAnimatedStyle = (fn: () => object) => fn();
export const useDerivedValue = <T>(fn: () => T) => makeShared(fn());
export const useAnimatedScrollHandler = () => () => undefined;
export const useFrameCallback = () => undefined;
export const useReducedMotion = () => false;
export const withTiming = <T>(v: T, _c?: unknown, cb?: (done: boolean) => void) => {
  cb?.(true);
  return v;
};
export const withSpring = <T>(v: T) => v;
export const withRepeat = <T>(v: T) => v;
export const withSequence = <T>(...v: T[]) => v[v.length - 1];
export const withDelay = <T>(_ms: number, v: T) => v;
export const cancelAnimation = () => undefined;
const ease = () => (t: number) => t;
export const Easing = new Proxy({}, { get: () => ease });
export const interpolate = (x: number, input: number[], output: number[]) => {
  const [i0 = 0, i1 = 1] = input;
  const [o0 = 0, o1 = 1] = output;
  const t = Math.min(1, Math.max(0, (x - i0) / (i1 - i0 || 1)));
  return o0 + (o1 - o0) * t;
};

const builder = () => {
  const b: Record<string, unknown> = {};
  const self = new Proxy(b, { get: () => () => self });
  return self;
};
export const FadeInDown = builder();
export const FadeOut = builder();
export const FadeIn = builder();
export const LinearTransition = builder();

function createAnimatedComponent<P extends object>(C: ComponentType<P>) {
  return forwardRef<unknown, P & { entering?: unknown; exiting?: unknown; layout?: unknown }>(
    function Animated({ entering: _e, exiting: _x, layout: _l, ...props }, ref) {
      return createElement(C, { ...(props as P), ref });
    },
  );
}

const Animated = {
  View: createAnimatedComponent(View),
  Text: createAnimatedComponent(Text),
  ScrollView: createAnimatedComponent(ScrollView),
  FlatList: createAnimatedComponent(FlatList),
  createAnimatedComponent,
};
export { createAnimatedComponent };
export default Animated;
