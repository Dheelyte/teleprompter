import { expoCameraAdapter } from './expoCameraAdapter';
import type { CameraAdapter, CameraLibraryId } from './types';
import { visionCameraAdapter } from './visionCameraAdapter';

/** Provisional choice: ADR 0001. Both stay available to the Lab until Stage 4. */
export const DEFAULT_CAMERA_LIBRARY: CameraLibraryId = 'vision-camera';

const adapters: Record<CameraLibraryId, CameraAdapter> = {
  'vision-camera': visionCameraAdapter,
  'expo-camera': expoCameraAdapter,
};

export function getCameraAdapter(id: CameraLibraryId = DEFAULT_CAMERA_LIBRARY): CameraAdapter {
  return adapters[id];
}
