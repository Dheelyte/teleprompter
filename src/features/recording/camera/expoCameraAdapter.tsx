import {
  Camera,
  CameraView as ExpoCameraView,
  type PermissionResponse,
  type VideoQuality as ExpoVideoQuality,
} from 'expo-camera';
import { useImperativeHandle, useRef } from 'react';
import { Platform } from 'react-native';

import { logger } from '@/lib/logger';

import { CameraError, type CameraAdapter, type CameraViewProps, type VideoQuality } from './types';

const QUALITY: Record<VideoQuality, ExpoVideoQuality> = {
  '720p': '720p',
  '1080p': '1080p',
  '4k': '2160p',
};

const START_FALLBACK_MS = 600;

function ExpoCameraAdapterView({ config, active, style, onReady, onError, ref }: CameraViewProps) {
  const cameraRef = useRef<ExpoCameraView>(null);
  const startedRef = useRef(false);
  const pendingStart = useRef<(() => void) | null>(null);

  const fireStarted = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    pendingStart.current?.();
    pendingStart.current = null;
  };

  useImperativeHandle(
    ref,
    () => ({
      async startRecording({ maxFileSizeBytes }, cb) {
        const cam = cameraRef.current;
        if (!cam) {
          cb.onError(new CameraError('camera_unavailable'));
          return;
        }
        startedRef.current = false;
        // expo-camera has no "recording started" event; the first onRecordingProgress
        // is the first signal that frames are being written. If it never arrives,
        // a short fallback timer starts scrolling so the UI is never stuck.
        pendingStart.current = cb.onStarted;
        const fallback = setTimeout(fireStarted, START_FALLBACK_MS);
        try {
          const result = await cam.recordAsync({
            codec: Platform.OS === 'ios' ? (config.codec === 'hevc' ? 'hvc1' : 'avc1') : undefined,
            progressUpdateInterval: 0.1,
            maxFileSize: maxFileSizeBytes && maxFileSizeBytes > 0 ? maxFileSizeBytes : undefined,
          });
          clearTimeout(fallback);
          fireStarted();
          if (result?.uri) cb.onFinished(result.uri);
          else cb.onError(new CameraError('recording_failed', 'no uri'));
        } catch (e) {
          clearTimeout(fallback);
          pendingStart.current = null;
          cb.onError(
            new CameraError('recording_failed', e instanceof Error ? e.message : String(e)),
          );
        }
      },
      async stopRecording() {
        cameraRef.current?.stopRecording();
      },
    }),
    [config.codec],
  );

  return (
    <ExpoCameraView
      ref={cameraRef}
      style={style}
      active={active}
      mode="video"
      facing={config.facing}
      videoQuality={QUALITY[config.quality]}
      mirror={config.facing === 'front' && config.mirrorSavedVideo}
      mute={!config.audio}
      videoStabilizationMode={config.stabilization ? 'auto' : 'off'}
      onCameraReady={onReady}
      onMountError={(e) => {
        logger.warn('camera_error', { lib: 'expo-camera' });
        onError?.(new CameraError('camera_unavailable', e.message));
      }}
      onRecordingProgress={fireStarted}
    />
  );
}

const toState = (r: PermissionResponse) =>
  r.granted ? 'granted' : r.canAskAgain ? 'undetermined' : 'denied';

export const expoCameraAdapter: CameraAdapter = {
  id: 'expo-camera',
  permissions: {
    get: async () => ({
      camera: toState(await Camera.getCameraPermissionsAsync()),
      microphone: toState(await Camera.getMicrophonePermissionsAsync()),
    }),
    requestCamera: async () => (await Camera.requestCameraPermissionsAsync()).granted,
    requestMicrophone: async () => (await Camera.requestMicrophonePermissionsAsync()).granted,
  },
  capabilities: {
    codecSelectable: Platform.OS === 'ios',
    independentSaveMirror: true,
    fragmentedMp4: false,
    preciseStartEvent: false,
  },
  CameraView: ExpoCameraAdapterView,
};
