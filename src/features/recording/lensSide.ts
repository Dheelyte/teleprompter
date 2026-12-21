import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useState } from 'react';

import type { LensSide } from './layout';

/**
 * Which screen edge the front lens is on. In "landscape left" the phone's top
 * (with the lens) is on the right; in "landscape right" it's on the left.
 * Confirm on devices (docs/qa/stage-3-recording.md).
 */
export function lensSideFor(o: ScreenOrientation.Orientation): LensSide {
  switch (o) {
    case ScreenOrientation.Orientation.LANDSCAPE_LEFT:
      return 'right';
    case ScreenOrientation.Orientation.LANDSCAPE_RIGHT:
      return 'left';
    default:
      return 'top';
  }
}

export function useLensSide(): LensSide {
  const [side, setSide] = useState<LensSide>('top');
  useEffect(() => {
    let alive = true;
    void ScreenOrientation.getOrientationAsync().then((o) => alive && setSide(lensSideFor(o)));
    const sub = ScreenOrientation.addOrientationChangeListener((e) =>
      setSide(lensSideFor(e.orientationInfo.orientation)),
    );
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return side;
}
