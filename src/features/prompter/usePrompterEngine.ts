import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { createScrollState, pxPerSecond, stepScroll, type ScrollState } from './scrollEngine';

export type PrompterEngine = {
  state: SharedValue<ScrollState>;
  /** Current pinch scale (visual only, until the gesture ends). */
  pinchScale: SharedValue<number>;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  setOffset: (offset: number) => void;
  /** Voice mode on/off: follow a target offset instead of scrolling at a speed. */
  setFollowing: (on: boolean) => void;
  /** Voice mode: the offset that puts the line being read on the guide line. */
  followTo: (offset: number) => void;
  /** Recomputes px/s from the measured layout. */
  configure: (opts: {
    contentHeight: number;
    totalWords: number;
    wpm: number;
    maxOffset: number;
  }) => void;
};

/**
 * Owns the UI-thread scroll state and the frame callback that advances it.
 * JS only sends commands; it never drives the position per frame.
 */
export function usePrompterEngine(
  onEnd?: () => void,
  onPlayingChange?: (playing: boolean) => void,
): PrompterEngine {
  const state = useSharedValue<ScrollState>(createScrollState());
  const pinchScale = useSharedValue(1);
  const onEndRef = useRef(onEnd);
  const onPlayingRef = useRef(onPlayingChange);
  useEffect(() => {
    onEndRef.current = onEnd;
    onPlayingRef.current = onPlayingChange;
  });

  const notifyEnd = useCallback(() => {
    onPlayingRef.current?.(false);
    onEndRef.current?.();
  }, []);

  const lastEnded = useSharedValue(false);

  useFrameCallback((info) => {
    'worklet';
    const dt = info.timeSincePreviousFrame ?? 0;
    state.modify((s) => {
      'worklet';
      return stepScroll(s, dt);
    }, true);
    const ended = state.value.ended;
    if (ended && !lastEnded.value) {
      state.modify((s) => {
        'worklet';
        s.playing = false;
        return s;
      });
      scheduleOnRN(notifyEnd);
    }
    lastEnded.value = ended;
  });

  const setPlaying = useCallback(
    (playing: boolean) => {
      scheduleOnUI(() => {
        'worklet';
        state.modify((s) => {
          'worklet';
          if (playing && s.offset >= s.maxOffset) s.offset = 0;
          s.playing = playing;
          s.ended = false;
          return s;
        });
      });
      onPlayingRef.current?.(playing);
    },
    [state],
  );

  const toggle = useCallback(() => {
    setPlaying(!state.get().playing);
  }, [setPlaying, state]);

  const setOffset = useCallback(
    (offset: number) => {
      scheduleOnUI(() => {
        'worklet';
        state.modify((s) => {
          'worklet';
          s.offset = Math.max(0, Math.min(s.maxOffset, offset));
          return s;
        });
      });
    },
    [state],
  );

  const setFollowing = useCallback(
    (on: boolean) => {
      scheduleOnUI(() => {
        'worklet';
        state.modify((s) => {
          'worklet';
          s.following = on;
          s.followTarget = s.offset;
          s.playing = false;
          s.velocity = 0;
          return s;
        });
      });
    },
    [state],
  );

  const followTo = useCallback(
    (offset: number) => {
      scheduleOnUI(() => {
        'worklet';
        state.modify((s) => {
          'worklet';
          s.followTarget = offset;
          return s;
        });
      });
    },
    [state],
  );

  const configure = useCallback(
    ({
      contentHeight,
      totalWords,
      wpm,
      maxOffset,
    }: {
      contentHeight: number;
      totalWords: number;
      wpm: number;
      maxOffset: number;
    }) => {
      const speed = pxPerSecond(contentHeight, totalWords, wpm);
      scheduleOnUI(() => {
        'worklet';
        state.modify((s) => {
          'worklet';
          s.speed = speed;
          s.maxOffset = Math.max(0, maxOffset);
          if (s.offset > s.maxOffset) s.offset = s.maxOffset;
          return s;
        });
      });
    },
    [state],
  );

  // Stable identity: consumers use the engine in effect dependencies, and a new
  // object per render made the prompter re-anchor (snap back) on every re-render.
  return useMemo(
    () => ({
      state,
      pinchScale,
      play: () => setPlaying(true),
      pause: () => setPlaying(false),
      toggle,
      setOffset,
      setFollowing,
      followTo,
      configure,
    }),
    [state, pinchScale, setPlaying, toggle, setOffset, setFollowing, followTo, configure],
  );
}
