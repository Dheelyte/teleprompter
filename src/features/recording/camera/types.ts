import type { Ref } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

/** expo-camera was removed before the first beta (ADR 0001). */
export type CameraLibraryId = 'vision-camera';
export type CameraFacing = 'front' | 'back';
export type VideoQuality = '720p' | '1080p' | '4k';
export type VideoCodecChoice = 'h264' | 'hevc';

export type CameraConfig = {
  facing: CameraFacing;
  quality: VideoQuality;
  fps: 30 | 60;
  codec: VideoCodecChoice;
  stabilization: boolean;
  /** Front camera only: mirror the saved file. Default false (section 7). */
  mirrorSavedVideo: boolean;
  audio: boolean;
};

export type RecordingCallbacks = {
  /** Fired when frames are actually being written (scrolling should start here). */
  onStarted: () => void;
  onFinished: (fileUri: string) => void;
  onError: (error: CameraError) => void;
};

export type CameraErrorCode =
  | 'camera_unavailable'
  | 'camera_in_use'
  | 'permission_denied'
  | 'recording_failed'
  | 'interrupted'
  | 'unknown';

export class CameraError extends Error {
  constructor(
    public readonly code: CameraErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'CameraError';
  }
}

export type RecordingOptions = {
  /** Plain filesystem path (no file://), or undefined to let the library choose. */
  filePath?: string;
  /** The recorder finalises the file when it reaches this size. */
  maxFileSizeBytes?: number;
};

export interface CameraHandle {
  startRecording(options: RecordingOptions, callbacks: RecordingCallbacks): Promise<void>;
  stopRecording(): Promise<void>;
}

export type CameraViewProps = {
  config: CameraConfig;
  active: boolean;
  style?: StyleProp<ViewStyle>;
  onReady?: () => void;
  onError?: (error: CameraError) => void;
  /** Session interruptions reported by the library (camera taken by another app, etc.). */
  onInterruption?: (reason: string) => void;
  ref?: Ref<CameraHandle>;
};

export type CameraCapabilities = {
  /** Codec can be chosen on this platform. */
  codecSelectable: boolean;
  /** The saved front-camera file can be mirrored independently of the preview. */
  independentSaveMirror: boolean;
  /** Library exposes fragmented/segmented MP4 output. */
  fragmentedMp4: boolean;
  /** Library reports when frames actually start being written. */
  preciseStartEvent: boolean;
};

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export interface CameraPermissions {
  get(): Promise<{ camera: PermissionState; microphone: PermissionState }>;
  requestCamera(): Promise<boolean>;
  requestMicrophone(): Promise<boolean>;
}

export interface CameraAdapter {
  id: CameraLibraryId;
  capabilities: CameraCapabilities;
  permissions: CameraPermissions;
  CameraView: (props: CameraViewProps) => React.ReactElement | null;
}
