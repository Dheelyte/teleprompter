import { useImperativeHandle, useMemo, useRef } from 'react';
import { Platform } from 'react-native';
import {
  Camera,
  CommonResolutions,
  useVideoOutput,
  VisionCamera,
  type Constraint,
  type PermissionStatus,
  type Recorder,
} from 'react-native-vision-camera';

import { logger } from '@/lib/logger';

import { CameraError, type CameraAdapter, type CameraViewProps, type VideoQuality } from './types';

const RESOLUTIONS = {
  '720p': CommonResolutions.HD_16_9,
  '1080p': CommonResolutions.FHD_16_9,
  '4k': CommonResolutions.UHD_16_9,
} as const satisfies Record<VideoQuality, { width: number; height: number }>;

function mapInterruption(reason: string): CameraError {
  if (reason.includes('in-use-by-another-client')) return new CameraError('camera_in_use', reason);
  return new CameraError('interrupted', reason);
}

function VisionCameraView({
  config,
  active,
  style,
  onReady,
  onError,
  onInterruption,
  ref,
}: CameraViewProps) {
  const videoOutput = useVideoOutput({
    targetResolution: RESOLUTIONS[config.quality],
    enableAudio: config.audio,
    fileType: 'mp4',
  });
  const recorderRef = useRef<Recorder | null>(null);

  const constraints = useMemo<Constraint[]>(
    () => [
      { fps: config.fps },
      { videoStabilizationMode: config.stabilization ? 'auto' : 'off' },
      { resolutionBias: videoOutput },
    ],
    [config.fps, config.stabilization, videoOutput],
  );

  useImperativeHandle(
    ref,
    () => ({
      async startRecording({ filePath, maxFileSizeBytes }, cb) {
        try {
          if (Platform.OS === 'ios') {
            await videoOutput.setOutputSettings({
              codec: config.codec === 'hevc' ? 'h265' : 'h264',
            });
          }
          const recorder = await videoOutput.createRecorder({
            filePath,
            maxFileSize: maxFileSizeBytes && maxFileSizeBytes > 0 ? maxFileSizeBytes : undefined,
          });
          recorderRef.current = recorder;
          await recorder.startRecording(
            (path) => cb.onFinished(path.startsWith('file://') ? path : `file://${path}`),
            (error) => cb.onError(new CameraError('recording_failed', error.message)),
          );
          // startRecording resolves once the recorder is running.
          cb.onStarted();
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          cb.onError(new CameraError('recording_failed', message));
        }
      },
      async stopRecording() {
        const recorder = recorderRef.current;
        recorderRef.current = null;
        if (recorder?.isRecording) await recorder.stopRecording();
      },
    }),
    [videoOutput, config.codec],
  );

  return (
    <Camera
      style={style}
      isActive={active}
      device={config.facing}
      outputs={[videoOutput]}
      constraints={constraints}
      // Note: mirrorMode applies to all outputs (preview and file). Independent
      // control needs the imperative session API; see ADR 0001.
      mirrorMode={config.facing === 'front' ? (config.mirrorSavedVideo ? 'on' : 'off') : 'off'}
      onStarted={onReady}
      onError={(e) => {
        logger.warn('camera_error', { lib: 'vision-camera' });
        onError?.(new CameraError('unknown', e.message));
      }}
      onInterruptionStarted={(reason) => {
        logger.warn('camera_interrupted', { lib: 'vision-camera', reason });
        onInterruption?.(reason);
        onError?.(mapInterruption(reason));
      }}
    />
  );
}

const toState = (s: PermissionStatus) =>
  s === 'authorized' ? 'granted' : s === 'not-determined' ? 'undetermined' : 'denied';

export const visionCameraAdapter: CameraAdapter = {
  id: 'vision-camera',
  permissions: {
    get: async () => ({
      camera: toState(VisionCamera.cameraPermissionStatus),
      microphone: toState(VisionCamera.microphonePermissionStatus),
    }),
    requestCamera: () => VisionCamera.requestCameraPermission(),
    requestMicrophone: () => VisionCamera.requestMicrophonePermission(),
  },
  capabilities: {
    codecSelectable: Platform.OS === 'ios',
    independentSaveMirror: false,
    fragmentedMp4: false,
    preciseStartEvent: true,
  },
  CameraView: VisionCameraView,
};
