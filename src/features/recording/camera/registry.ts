import type { CameraAdapter, CameraLibraryId } from './types';
import { visionCameraAdapter } from './visionCameraAdapter';

/** ADR 0001. The adapter interface stays so the library can be swapped without touching screens. */
export const DEFAULT_CAMERA_LIBRARY: CameraLibraryId = 'vision-camera';

const adapters: Record<CameraLibraryId, CameraAdapter> = {
  'vision-camera': visionCameraAdapter,
};

export function getCameraAdapter(id: CameraLibraryId = DEFAULT_CAMERA_LIBRARY): CameraAdapter {
  return adapters[id];
}
