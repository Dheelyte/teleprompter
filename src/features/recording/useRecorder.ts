import * as Battery from 'expo-battery';
import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as ScreenOrientation from 'expo-screen-orientation';
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { AppState } from 'react-native';

import { useDb } from '@/db';
import { analytics, durationBucket } from '@/lib/analytics';
import { crashReporting } from '@/lib/crashReporting';
import { logger } from '@/lib/logger';

import {
  maxFileSizeBytes,
  recorderWarnings,
  remainingRecordingMs,
  type RecorderWarning,
} from './budget';
import type { CameraAdapter, CameraFacing, CameraHandle, VideoQuality } from './camera/types';
import { expoFileOps, takesCacheDir } from './expoFileOps';
import { finalizeTake } from './files';
import {
  INITIAL_STATE,
  recordingReducer,
  type Permission,
  type RecState,
  type StopReason,
} from './machine';
import { createRecordingsRepository } from './repository';

const POLL_MS = 5000;
export const AUTO_STOP_DELAY_MS = 2000;

type Options = {
  adapter: CameraAdapter;
  cameraRef: RefObject<CameraHandle | null>;
  scriptId: string;
  initialCamera: CameraFacing;
  quality: VideoQuality;
  fps: 30 | 60;
  countdownSec: number;
};

export function useRecorder(opts: Options) {
  const { adapter, cameraRef, scriptId, quality, fps } = opts;
  const db = useDb();
  const repo = useMemo(() => createRecordingsRepository(db), [db]);
  const [state, dispatch] = useReducer(recordingReducer, INITIAL_STATE);
  const [freeBytes, setFreeBytes] = useState<number | null>(null);
  const [battery, setBattery] = useState<{ level: number | null; charging: boolean }>({
    level: null,
    charging: false,
  });
  const prevName = useRef<RecState['name']>(state.name);
  const take = useRef<{ id: string; camera: CameraFacing; startedAt: number | null } | null>(null);
  const autoStopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Breadcrumb for every transition: state names only.
  useEffect(() => {
    if (prevName.current !== state.name) {
      logger.info('rec_transition', { from: prevName.current, to: state.name });
      prevName.current = state.name;
    }
  }, [state.name]);

  const checkPermissions = useCallback(async () => {
    const p = await adapter.permissions.get();
    const missing: Permission[] = [];
    if (p.camera !== 'granted') missing.push('camera');
    if (p.microphone !== 'granted') missing.push('microphone');
    if (missing.length === 0) dispatch({ type: 'PERMISSIONS_GRANTED' });
    else {
      const denied =
        (p.camera === 'denied' && missing.includes('camera')) ||
        (p.microphone === 'denied' && missing.includes('microphone'));
      dispatch({ type: 'PERMISSIONS_MISSING', missing, denied });
    }
  }, [adapter]);

  // Open: check permissions first; the explanation screen comes before any system prompt.
  useEffect(() => {
    analytics.track({ name: 'recorder_opened' });
    dispatch({ type: 'OPEN', camera: opts.initialCamera });
    void checkPermissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on open
  }, []);

  const requestPermissions = useCallback(async () => {
    const p = await adapter.permissions.get();
    if (p.camera !== 'granted') await adapter.permissions.requestCamera();
    if (p.microphone !== 'granted') await adapter.permissions.requestMicrophone();
    await checkPermissions();
  }, [adapter, checkPermissions]);

  // Storage and battery, polled while the recorder is open.
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const free = Paths.availableDiskSpace;
        const [level, bState] = await Promise.all([
          Battery.getBatteryLevelAsync(),
          Battery.getBatteryStateAsync(),
        ]);
        if (!alive) return;
        setFreeBytes(free);
        setBattery({
          level,
          charging:
            bState === Battery.BatteryState.CHARGING || bState === Battery.BatteryState.FULL,
        });
      } catch {
        logger.debug('recorder_poll_failed');
      }
    };
    void poll();
    const id = setInterval(() => void poll(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const warnings: RecorderWarning[] = recorderWarnings({
    freeBytes,
    batteryLevel: battery.level,
    charging: battery.charging,
    quality,
    fps,
  });
  const remainingMs = freeBytes === null ? null : remainingRecordingMs(freeBytes, quality, fps);

  // Stop when storage runs out mid-recording.
  useEffect(() => {
    if (state.name === 'recording' && remainingMs !== null && remainingMs < 5000) {
      dispatch({ type: 'STOP', reason: 'storage_full' });
    }
  }, [state.name, remainingMs]);

  // Countdown: one haptic tick per second; cancellable.
  const remaining = state.name === 'countdown' ? state.remaining : null;
  useEffect(() => {
    if (remaining === null) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    const t = setTimeout(() => dispatch({ type: 'TICK' }), 1000);
    return () => clearTimeout(t);
  }, [remaining]);

  // Entering `recording`: lock orientation and start the camera.
  const isRecording = state.name === 'recording';
  const recCamera = state.name === 'recording' ? state.camera : null;
  useEffect(() => {
    if (!isRecording || !recCamera || take.current) return;
    const handle = cameraRef.current;
    if (!handle) {
      dispatch({ type: 'RECORDING_FAILED', code: 'camera_unavailable' });
      return;
    }
    const id = Crypto.randomUUID();
    take.current = { id, camera: recCamera, startedAt: null };
    void ScreenOrientation.getOrientationLockAsync()
      .then(() => ScreenOrientation.getOrientationAsync())
      .then((o) => ScreenOrientation.lockAsync(toLock(o)))
      .catch(() => logger.debug('orientation_lock_failed'));
    const dir = takesCacheDir();
    if (!dir.exists) dir.create({ intermediates: true });
    const path = new File(dir, `${id}.mp4`).uri.replace(/^file:\/\//, '');
    analytics.track({ name: 'recording_started', camera: recCamera });
    void handle.startRecording(
      {
        filePath: path,
        maxFileSizeBytes: freeBytes === null ? undefined : maxFileSizeBytes(freeBytes),
      },
      {
        onStarted: () => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
          const at = Date.now();
          if (take.current) take.current.startedAt = at;
          dispatch({ type: 'RECORDING_STARTED', at });
        },
        onFinished: (uri) => {
          const at = Date.now();
          const current = take.current;
          take.current = null;
          void ScreenOrientation.unlockAsync().catch(() => undefined);
          if (!current) return;
          void finalizeTake(expoFileOps, repo, {
            id: current.id,
            tempUri: uri,
            scriptId,
            durationMs: current.startedAt === null ? 0 : Math.max(0, at - current.startedAt),
            camera: current.camera,
            createdAt: at,
          })
            .then((rec) =>
              dispatch({ type: 'RECORDING_FINISHED', fileUri: rec.fileUri ?? uri, at }),
            )
            .catch((e: unknown) => {
              // The file is kept and adopted on the next launch (files.ts).
              logger.error('take_finalize_failed');
              crashReporting.captureException(e);
              dispatch({ type: 'RECORDING_FINISHED', fileUri: uri, at });
            });
        },
        onError: (e) => {
          take.current = null;
          void ScreenOrientation.unlockAsync().catch(() => undefined);
          analytics.track({ name: 'recording_failed', code: e.code });
          logger.error('recording_failed', { code: e.code });
          dispatch({ type: 'RECORDING_FAILED', code: e.code });
        },
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- start once per entry into `recording`
  }, [isRecording, recCamera]);

  // Entering `stopping`: ask the camera to finish the file.
  const isStopping = state.name === 'stopping';
  useEffect(() => {
    if (!isStopping) return;
    void cameraRef.current?.stopRecording().catch(() => logger.warn('stop_failed'));
  }, [isStopping, cameraRef]);

  const reviewDuration = state.name === 'review' ? state.durationMs : null;
  useEffect(() => {
    if (reviewDuration === null) return;
    analytics.track({
      name: 'recording_completed',
      durationBucket: durationBucket(reviewDuration),
    });
  }, [reviewDuration]);

  // App to background or a call: stop and keep what was recorded.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') return;
      dispatch({ type: 'CANCEL_COUNTDOWN' });
      dispatch({ type: 'STOP', reason: 'interrupted' });
    });
    return () => sub.remove();
  }, []);

  useEffect(
    () => () => {
      if (autoStopTimer.current) clearTimeout(autoStopTimer.current);
      void ScreenOrientation.unlockAsync().catch(() => undefined);
    },
    [],
  );

  const stop = useCallback((reason: StopReason = 'user') => {
    if (reason === 'user')
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    dispatch({ type: 'STOP', reason });
  }, []);

  /** Called when the script reaches its end while recording. */
  const scheduleAutoStop = useCallback(() => {
    if (autoStopTimer.current) clearTimeout(autoStopTimer.current);
    autoStopTimer.current = setTimeout(
      () => dispatch({ type: 'STOP', reason: 'auto_end' }),
      AUTO_STOP_DELAY_MS,
    );
  }, []);

  return {
    state,
    dispatch,
    warnings,
    remainingMs,
    requestPermissions,
    start: () => {
      if (warnings.includes('no_storage')) dispatch({ type: 'NO_STORAGE' });
      else dispatch({ type: 'START', countdownSec: opts.countdownSec });
    },
    stop,
    scheduleAutoStop,
  };
}

function toLock(o: ScreenOrientation.Orientation): ScreenOrientation.OrientationLock {
  switch (o) {
    case ScreenOrientation.Orientation.LANDSCAPE_LEFT:
      return ScreenOrientation.OrientationLock.LANDSCAPE_LEFT;
    case ScreenOrientation.Orientation.LANDSCAPE_RIGHT:
      return ScreenOrientation.OrientationLock.LANDSCAPE_RIGHT;
    case ScreenOrientation.Orientation.PORTRAIT_DOWN:
      return ScreenOrientation.OrientationLock.PORTRAIT_DOWN;
    default:
      return ScreenOrientation.OrientationLock.PORTRAIT_UP;
  }
}
