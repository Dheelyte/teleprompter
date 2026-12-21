/**
 * Recording flow state machine: idle → permissions → ready → countdown →
 * recording → stopping → review, plus error. Pure and typed; every transition
 * is reported as a breadcrumb with state names only.
 */
import type { CameraErrorCode, CameraFacing } from './camera/types';

export type Permission = 'camera' | 'microphone';
export type StopReason = 'user' | 'auto_end' | 'interrupted' | 'storage_full' | 'max_size';

export type RecState =
  | { name: 'idle' }
  | { name: 'permissions'; missing: Permission[]; denied: boolean }
  | { name: 'ready'; camera: CameraFacing; cameraReady: boolean }
  | { name: 'countdown'; camera: CameraFacing; remaining: number }
  | { name: 'recording'; camera: CameraFacing; startedAt: number | null }
  | { name: 'stopping'; camera: CameraFacing; reason: StopReason; startedAt: number | null }
  | {
      name: 'review';
      camera: CameraFacing;
      fileUri: string;
      durationMs: number;
      reason: StopReason;
    }
  | {
      name: 'error';
      camera: CameraFacing;
      code: CameraErrorCode | 'no_storage';
      retryable: boolean;
    };

export type RecEvent =
  | { type: 'OPEN'; camera: CameraFacing }
  | { type: 'PERMISSIONS_MISSING'; missing: Permission[]; denied: boolean }
  | { type: 'PERMISSIONS_GRANTED' }
  | { type: 'CAMERA_READY' }
  | { type: 'FLIP' }
  | { type: 'START'; countdownSec: number }
  | { type: 'TICK' }
  | { type: 'CANCEL_COUNTDOWN' }
  | { type: 'RECORDING_STARTED'; at: number }
  | { type: 'STOP'; reason: StopReason }
  | { type: 'RECORDING_FINISHED'; fileUri: string; at: number }
  | { type: 'RECORDING_FAILED'; code: CameraErrorCode }
  | { type: 'CAMERA_ERROR'; code: CameraErrorCode }
  | { type: 'NO_STORAGE' }
  | { type: 'RETRY' }
  | { type: 'RERECORD' }
  | { type: 'CLOSE' };

export const INITIAL_STATE: RecState = { name: 'idle' };

function cameraOf(s: RecState): CameraFacing {
  return s.name === 'idle' || s.name === 'permissions' ? 'front' : s.camera;
}

/** Errors the user can retry (e.g. another app had the camera). */
export function isRetryable(code: CameraErrorCode | 'no_storage'): boolean {
  return (
    code === 'camera_in_use' ||
    code === 'camera_unavailable' ||
    code === 'interrupted' ||
    code === 'unknown'
  );
}

export function recordingReducer(state: RecState, event: RecEvent): RecState {
  switch (event.type) {
    case 'OPEN':
      return state.name === 'idle'
        ? { name: 'ready', camera: event.camera, cameraReady: false }
        : state;

    case 'PERMISSIONS_MISSING':
      // Never interrupt a recording or a finished take to ask again.
      if (state.name === 'recording' || state.name === 'stopping' || state.name === 'review')
        return state;
      return { name: 'permissions', missing: event.missing, denied: event.denied };

    case 'PERMISSIONS_GRANTED':
      return state.name === 'permissions' || state.name === 'idle'
        ? { name: 'ready', camera: cameraOf(state), cameraReady: false }
        : state;

    case 'CAMERA_READY':
      return state.name === 'ready' ? { ...state, cameraReady: true } : state;

    case 'FLIP':
      // Flipping is disabled once a countdown or recording starts.
      return state.name === 'ready'
        ? { name: 'ready', camera: state.camera === 'front' ? 'back' : 'front', cameraReady: false }
        : state;

    case 'START':
      if (state.name !== 'ready' || !state.cameraReady) return state;
      return event.countdownSec > 0
        ? { name: 'countdown', camera: state.camera, remaining: event.countdownSec }
        : { name: 'recording', camera: state.camera, startedAt: null };

    case 'TICK':
      if (state.name !== 'countdown') return state;
      return state.remaining > 1
        ? { ...state, remaining: state.remaining - 1 }
        : { name: 'recording', camera: state.camera, startedAt: null };

    case 'CANCEL_COUNTDOWN':
      return state.name === 'countdown'
        ? { name: 'ready', camera: state.camera, cameraReady: true }
        : state;

    case 'RECORDING_STARTED':
      return state.name === 'recording' && state.startedAt === null
        ? { ...state, startedAt: event.at }
        : state;

    case 'STOP':
      if (state.name === 'countdown')
        return { name: 'ready', camera: state.camera, cameraReady: true };
      return state.name === 'recording'
        ? {
            name: 'stopping',
            camera: state.camera,
            reason: event.reason,
            startedAt: state.startedAt,
          }
        : state;

    case 'RECORDING_FINISHED': {
      if (state.name !== 'recording' && state.name !== 'stopping') return state;
      const startedAt = state.startedAt ?? event.at;
      return {
        name: 'review',
        camera: state.camera,
        fileUri: event.fileUri,
        durationMs: Math.max(0, event.at - startedAt),
        reason: state.name === 'stopping' ? state.reason : 'max_size',
      };
    }

    case 'RECORDING_FAILED':
      if (state.name !== 'recording' && state.name !== 'stopping') return state;
      return {
        name: 'error',
        camera: state.camera,
        code: event.code,
        retryable: isRetryable(event.code),
      };

    case 'CAMERA_ERROR':
      // While recording, the recorder's own callback decides (it may still deliver a file).
      if (state.name === 'recording' || state.name === 'stopping' || state.name === 'review')
        return state;
      if (state.name === 'idle' || state.name === 'permissions') return state;
      return {
        name: 'error',
        camera: state.camera,
        code: event.code,
        retryable: isRetryable(event.code),
      };

    case 'NO_STORAGE':
      return state.name === 'ready' || state.name === 'countdown'
        ? { name: 'error', camera: state.camera, code: 'no_storage', retryable: true }
        : state;

    case 'RETRY':
      return state.name === 'error'
        ? { name: 'ready', camera: state.camera, cameraReady: false }
        : state;

    case 'RERECORD':
      return state.name === 'review'
        ? { name: 'ready', camera: state.camera, cameraReady: false }
        : state;

    case 'CLOSE':
      return state.name === 'recording' || state.name === 'stopping' ? state : INITIAL_STATE;
  }
}

/** The states in which the script should be scrolling. */
export function isScrolling(s: RecState): boolean {
  return s.name === 'recording' && s.startedAt !== null;
}

export function canFlip(s: RecState): boolean {
  return s.name === 'ready';
}
