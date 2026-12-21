import { useCallback } from 'react';
import {
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useSharedValue } from 'react-native-reanimated';

import { LIMITS } from '@/features/settings';

import type { PrompterEngine } from './usePrompterEngine';

/**
 * Tap: play/pause. Vertical drag: scrub (finger moves the text). Pinch: resize,
 * shown as a UI-thread scale and committed as a font size when the pinch ends.
 * All vertical, so they feel the same when the text is mirrored horizontally.
 */
export function usePrompterGestures(opts: {
  engine: PrompterEngine;
  fontSize: number;
  onTap: () => void;
  onInteract: () => void;
  onPinchEnd: (newFontSize: number) => void;
  /** After a drag, with the new offset (voice mode re-syncs its position). */
  onScrubEnd?: (offset: number) => void;
}) {
  const { engine, fontSize, onTap, onInteract, onPinchEnd, onScrubEnd } = opts;
  const scrubEnd = useCallback((offset: number) => onScrubEnd?.(offset), [onScrubEnd]);
  const state = engine.state;
  const scale = engine.pinchScale;
  const startOffset = useSharedValue(0);
  const minScale = LIMITS.fontSize.min / fontSize;
  const maxScale = LIMITS.fontSize.max / fontSize;

  const tap = useTapGesture({
    maxDuration: 300,
    onActivate: () => {
      'worklet';
      scheduleOnRN(onTap);
    },
  });

  const pan = usePanGesture({
    activeOffsetY: [-10, 10],
    maxPointers: 1,
    onActivate: () => {
      'worklet';
      startOffset.value = state.value.offset;
      state.modify((s) => {
        'worklet';
        s.dragging = true;
        s.velocity = 0;
        return s;
      });
      scheduleOnRN(onInteract);
    },
    onUpdate: (e) => {
      'worklet';
      const next = startOffset.value - e.translationY / scale.value;
      state.modify((s) => {
        'worklet';
        s.offset = Math.max(0, Math.min(s.maxOffset, next));
        return s;
      });
    },
    onFinalize: () => {
      'worklet';
      state.modify((s) => {
        'worklet';
        s.dragging = false;
        // In voice mode, stay where the user dragged to.
        s.followTarget = s.offset;
        return s;
      });
      scheduleOnRN(scrubEnd, state.value.offset);
    },
  });

  const pinch = usePinchGesture({
    onActivate: () => {
      'worklet';
      scheduleOnRN(onInteract);
    },
    onUpdate: (e) => {
      'worklet';
      scale.set(Math.max(minScale, Math.min(maxScale, e.scale)));
    },
    onDeactivate: () => {
      'worklet';
      const next = Math.round(fontSize * scale.value);
      scheduleOnRN(onPinchEnd, next);
    },
  });

  const scrubOrZoom = useSimultaneousGestures(pan, pinch);
  return useExclusiveGestures(scrubOrZoom, tap);
}
