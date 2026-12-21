import {
  canFlip,
  INITIAL_STATE,
  isScrolling,
  recordingReducer as r,
  type RecEvent,
  type RecState,
} from '../machine';

const ready: RecState = { name: 'ready', camera: 'front', cameraReady: true };
const run = (s: RecState, ...events: RecEvent[]) => events.reduce(r, s);

describe('recording state machine', () => {
  describe('opening and permissions', () => {
    it('idle → ready on OPEN', () => {
      expect(r(INITIAL_STATE, { type: 'OPEN', camera: 'back' })).toEqual({
        name: 'ready',
        camera: 'back',
        cameraReady: false,
      });
    });
    it('→ permissions when something is missing, → ready when granted', () => {
      const p = r(INITIAL_STATE, {
        type: 'PERMISSIONS_MISSING',
        missing: ['camera'],
        denied: false,
      });
      expect(p).toEqual({ name: 'permissions', missing: ['camera'], denied: false });
      expect(r(p, { type: 'PERMISSIONS_GRANTED' })).toMatchObject({ name: 'ready' });
    });
    it('records a refusal as denied', () => {
      expect(
        r(ready, { type: 'PERMISSIONS_MISSING', missing: ['microphone'], denied: true }),
      ).toEqual({
        name: 'permissions',
        missing: ['microphone'],
        denied: true,
      });
    });
    it('never asks for permissions mid-recording', () => {
      const rec: RecState = { name: 'recording', camera: 'front', startedAt: 1 };
      expect(r(rec, { type: 'PERMISSIONS_MISSING', missing: ['camera'], denied: true })).toBe(rec);
    });
    it('ignores PERMISSIONS_GRANTED elsewhere', () => {
      expect(r(ready, { type: 'PERMISSIONS_GRANTED' })).toBe(ready);
    });
  });

  describe('ready', () => {
    it('marks the camera ready', () => {
      expect(r({ ...ready, cameraReady: false }, { type: 'CAMERA_READY' })).toEqual(ready);
      expect(r(INITIAL_STATE, { type: 'CAMERA_READY' })).toBe(INITIAL_STATE);
    });
    it('flips the camera only when ready', () => {
      expect(r(ready, { type: 'FLIP' })).toEqual({
        name: 'ready',
        camera: 'back',
        cameraReady: false,
      });
      expect(canFlip(ready)).toBe(true);
      const cd: RecState = { name: 'countdown', camera: 'front', remaining: 3 };
      expect(r(cd, { type: 'FLIP' })).toBe(cd);
      expect(canFlip(cd)).toBe(false);
      const rec: RecState = { name: 'recording', camera: 'front', startedAt: null };
      expect(r(rec, { type: 'FLIP' })).toBe(rec);
    });
    it('does not start before the camera is ready', () => {
      const notReady: RecState = { ...ready, cameraReady: false };
      expect(r(notReady, { type: 'START', countdownSec: 3 })).toBe(notReady);
    });
  });

  describe('countdown', () => {
    it('counts down then records', () => {
      const s = run(ready, { type: 'START', countdownSec: 3 });
      expect(s).toEqual({ name: 'countdown', camera: 'front', remaining: 3 });
      expect(run(s, { type: 'TICK' })).toMatchObject({ remaining: 2 });
      expect(run(s, { type: 'TICK' }, { type: 'TICK' }, { type: 'TICK' })).toEqual({
        name: 'recording',
        camera: 'front',
        startedAt: null,
      });
    });
    it('skips the countdown when it is off', () => {
      expect(r(ready, { type: 'START', countdownSec: 0 })).toMatchObject({ name: 'recording' });
    });
    it('can be cancelled (and STOP cancels it too)', () => {
      const s = r(ready, { type: 'START', countdownSec: 5 });
      expect(r(s, { type: 'CANCEL_COUNTDOWN' })).toEqual(ready);
      expect(r(s, { type: 'STOP', reason: 'user' })).toEqual(ready);
    });
    it('ignores TICK and CANCEL outside a countdown', () => {
      expect(r(ready, { type: 'TICK' })).toBe(ready);
      expect(r(ready, { type: 'CANCEL_COUNTDOWN' })).toBe(ready);
    });
  });

  describe('recording', () => {
    const rec: RecState = { name: 'recording', camera: 'back', startedAt: null };
    it('starts scrolling only when the camera reports it started', () => {
      expect(isScrolling(rec)).toBe(false);
      const started = r(rec, { type: 'RECORDING_STARTED', at: 1000 });
      expect(started).toEqual({ name: 'recording', camera: 'back', startedAt: 1000 });
      expect(isScrolling(started)).toBe(true);
      // A duplicate start event keeps the first time.
      expect(r(started, { type: 'RECORDING_STARTED', at: 2000 })).toBe(started);
    });
    it('stop → stopping → review with duration', () => {
      const s = run(rec, { type: 'RECORDING_STARTED', at: 1000 }, { type: 'STOP', reason: 'user' });
      expect(s).toEqual({ name: 'stopping', camera: 'back', reason: 'user', startedAt: 1000 });
      expect(r(s, { type: 'RECORDING_FINISHED', fileUri: 'file:///a.mp4', at: 61_000 })).toEqual({
        name: 'review',
        camera: 'back',
        fileUri: 'file:///a.mp4',
        durationMs: 60_000,
        reason: 'user',
      });
    });
    it('keeps the reason for interruptions and auto stop', () => {
      for (const reason of ['interrupted', 'auto_end', 'storage_full'] as const) {
        const s = run(rec, { type: 'RECORDING_STARTED', at: 0 }, { type: 'STOP', reason });
        expect(r(s, { type: 'RECORDING_FINISHED', fileUri: 'f', at: 10 })).toMatchObject({
          name: 'review',
          reason,
        });
      }
    });
    it('handles the recorder finishing by itself (size limit)', () => {
      const s = r(rec, { type: 'RECORDING_STARTED', at: 0 });
      expect(r(s, { type: 'RECORDING_FINISHED', fileUri: 'f', at: 5 })).toMatchObject({
        name: 'review',
        reason: 'max_size',
      });
    });
    it('uses the finish time when no start event arrived', () => {
      const s = r(rec, { type: 'STOP', reason: 'user' });
      expect(r(s, { type: 'RECORDING_FINISHED', fileUri: 'f', at: 5 })).toMatchObject({
        durationMs: 0,
      });
    });
    it('ignores STOP and RECORDING_FINISHED when not recording', () => {
      expect(r(ready, { type: 'STOP', reason: 'user' })).toBe(ready);
      expect(r(ready, { type: 'RECORDING_FINISHED', fileUri: 'f', at: 1 })).toBe(ready);
    });
    it('cannot be closed mid-recording', () => {
      expect(r(rec, { type: 'CLOSE' })).toBe(rec);
    });
  });

  describe('errors', () => {
    it('recording failure → error (retryable when another app had the camera)', () => {
      const rec: RecState = { name: 'recording', camera: 'front', startedAt: 1 };
      expect(r(rec, { type: 'RECORDING_FAILED', code: 'camera_in_use' })).toEqual({
        name: 'error',
        camera: 'front',
        code: 'camera_in_use',
        retryable: true,
      });
      expect(r(rec, { type: 'RECORDING_FAILED', code: 'recording_failed' })).toMatchObject({
        retryable: false,
      });
      expect(r(ready, { type: 'RECORDING_FAILED', code: 'unknown' })).toBe(ready);
    });
    it('camera errors while ready or counting down → error; ignored mid-recording', () => {
      expect(r(ready, { type: 'CAMERA_ERROR', code: 'camera_in_use' })).toMatchObject({
        name: 'error',
        retryable: true,
      });
      const cd: RecState = { name: 'countdown', camera: 'back', remaining: 2 };
      expect(r(cd, { type: 'CAMERA_ERROR', code: 'camera_unavailable' })).toMatchObject({
        name: 'error',
        camera: 'back',
      });
      const rec: RecState = { name: 'recording', camera: 'front', startedAt: 1 };
      expect(r(rec, { type: 'CAMERA_ERROR', code: 'camera_in_use' })).toBe(rec);
      expect(r(INITIAL_STATE, { type: 'CAMERA_ERROR', code: 'unknown' })).toBe(INITIAL_STATE);
    });
    it('no storage before starting → error', () => {
      expect(r(ready, { type: 'NO_STORAGE' })).toMatchObject({ name: 'error', code: 'no_storage' });
      const rec: RecState = { name: 'recording', camera: 'front', startedAt: 1 };
      expect(r(rec, { type: 'NO_STORAGE' })).toBe(rec);
    });
    it('retry goes back to ready', () => {
      const e: RecState = { name: 'error', camera: 'back', code: 'camera_in_use', retryable: true };
      expect(r(e, { type: 'RETRY' })).toEqual({
        name: 'ready',
        camera: 'back',
        cameraReady: false,
      });
      expect(r(ready, { type: 'RETRY' })).toBe(ready);
    });
  });

  describe('review', () => {
    const review: RecState = {
      name: 'review',
      camera: 'back',
      fileUri: 'f',
      durationMs: 1,
      reason: 'user',
    };
    it('re-record returns to ready with the same camera', () => {
      expect(r(review, { type: 'RERECORD' })).toEqual({
        name: 'ready',
        camera: 'back',
        cameraReady: false,
      });
      expect(r(ready, { type: 'RERECORD' })).toBe(ready);
    });
    it('close resets', () => {
      expect(r(review, { type: 'CLOSE' })).toEqual(INITIAL_STATE);
    });
    it('ignores OPEN when not idle', () => {
      expect(r(review, { type: 'OPEN', camera: 'front' })).toBe(review);
    });
  });
});
