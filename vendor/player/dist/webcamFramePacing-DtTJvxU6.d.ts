import { O as WebcamFpsLimit, f as ParamValues, i as FaceTrackingConfig, w as TrackingTelemetry } from "./live2d-CS8SO-bH.js";
declare const DEFAULT_MEDIAPIPE_WASM_PATH = "./mediapipe/wasm";
declare const DEFAULT_MEDIAPIPE_MODEL_PATH = "./mediapipe/face_landmarker.task";
interface WebcamFaceTrackerOptions {
  /** Path or URL to the MediaPipe tasks-vision WASM directory. Defaults to './mediapipe/wasm'. */
  wasmPath?: string;
  /** Path or URL to face_landmarker.task. Defaults to './mediapipe/face_landmarker.task'. */
  modelAssetPath?: string;
}
/**
 * Checks whether an HTMLVideoElement has decoded a non-empty frame that can be
 * safely passed to MediaPipe `detectForVideo()`.
 */
declare function isVideoFrameReady(video: Pick<HTMLVideoElement, 'readyState' | 'videoWidth' | 'videoHeight'> | null | undefined): boolean;
/**
 * Computes a strictly increasing non-negative integer millisecond timestamp for
 * MediaPipe VIDEO-mode `detectForVideo()`, protecting against coarse clocks
 * (Firefox/Safari 1-2ms quantization) and reused landmarker instances across restarts.
 */
declare function computeMonotonicVideoTimestampMs(nowMs: number, lastTimestampMs: number): number;
/**
 * Extracts column-4 camera-space translation (cm, OpenGL +X image-right, +Y image-up, +Z toward camera)
 * from MediaPipe's 4x4 column-major facial transformation matrix.
 */
declare function matrixToTranslation(m: Float32Array | number[]): {
  x: number;
  y: number;
  z: number;
};
/**
 * Extract ZYX Euler angles (in degrees) from MediaPipe's 4x4 column-major
 * facial transformation matrix (+X image-right, +Y image-up, +Z toward camera).
 */
declare function matrixToEulerDeg(m: Float32Array | number[]): {
  yaw: number;
  pitch: number;
  roll: number;
};
interface WebcamHeadAngles {
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
}
/**
 * Maps calibrated MediaPipe Euler angles (deg, unflipped webcam frame, OpenGL +X right / +Y up / +Z out)
 * to Live2D head parameters (+X screen-right, +Y up, +Z clockwise/screen-right tilt).
 */
declare function mapWebcamHeadAngles(raw: {
  yaw: number;
  pitch: number;
  roll: number;
}, calibration: {
  yaw: number;
  pitch: number;
  roll: number;
}, headSensitivity: number, mirror: boolean): WebcamHeadAngles;
interface WebcamBodyPosition {
  posX: number;
  posY: number;
  posZ: number;
}
/**
 * Maps calibrated MediaPipe 3D camera-space translation (unflipped webcam frame, OpenGL +X right,
 * +Y up, +Z toward camera with faces at z < 0) into normalized 6DoF body parameters
 * (`ParamBodyPosX`: +1 screen-right, `ParamBodyPosY`: +1 up, `ParamBodyPosZ`: +1 lean forward).
 *
 * Uses perspective-normalized X/Y deltas and symmetric log-distance depth so sensitivity stays
 * consistent regardless of initial seating distance, with yaw damping to suppress PnP Z drift.
 */
declare function mapWebcamBodyPosition(raw: {
  x: number;
  y: number;
  z: number;
}, calibration: {
  posX?: number;
  posY?: number;
  posZ?: number;
}, headSensitivity: number, mirror: boolean, headYawDeg?: number): WebcamBodyPosition;
/**
 * Commercial VBridger-style ARKit 52 Blendshape Tracker powered by MediaPipe + One-Euro Filters.
 */
declare class WebcamFaceTracker {
  readonly wasmPath: string;
  readonly modelAssetPath: string;
  private landmarker;
  private video;
  private stream;
  private running;
  private sessionSeq;
  private lastVideoTime;
  private discardedThrough;
  private videoFrameSeq;
  private lastVideoFrameSeq;
  private discardedFrameSeq;
  private videoFrameVideo;
  private videoFrameCallbackId;
  private visibilityDoc;
  private trackEndedCleanups;
  private pendingCalibration;
  private lastDetectTimestampMs;
  private lastStepMs;
  private frameCounter;
  private fpsTimestamp;
  private currentFps;
  private lastTelemetry;
  private calibration;
  private lastRawPose;
  private filters;
  private smoothed;
  private latestLandmarks;
  private hasPoseSample;
  private posZAutoSeeded;
  constructor(options?: WebcamFaceTrackerOptions);
  private initLandmarker;
  start(videoEl: HTMLVideoElement, unsupportedMessage?: string, onEnded?: () => void): Promise<void>;
  /**
   * Sets the frame rate cap for the camera, now if it is running and otherwise on `start()`. `30` captures at 30 FPS; `60` and `0` (unlimited) capture at 60 FPS where the camera
   * supports it. Never rejects: a camera that refuses the change keeps its current mode.
   */
  setCaptureFpsLimit(limit: WebcamFpsLimit): Promise<void>;
  private applyCaptureFps;
  /** Measured input rate, or the rate the track reports until the first measurement is in. */
  private readCameraFps;
  /**
   * Moves the position baseline to a new framing. Another camera mode can crop the picture
   * differently, which changes the estimated distance although the user did not move.
   */
  private rebasePosition;
  attachVideo(videoEl: HTMLVideoElement): Promise<void>;
  private clearPose;
  private clearFrameHistory;
  /**
   * Discards cached pose, telemetry, and filter state, waiting for a fresher video frame before
   * emitting again. Safe to call even while camera startup is still in progress.
   */
  discardCachedFrame(): void;
  /**
   * Calibrates neutral pose on the next fresh video frame carrying a valid finite 4x4 facial
   * transformation matrix, superseding any earlier pending calibration request.
   */
  calibrateOnNextPose(confirm: (telemetry: TrackingTelemetry) => void): void;
  stop(): void;
  /**
   * Stops active tracking, detaches listeners, and releases the MediaPipe `FaceLandmarker`.
   */
  dispose(): void;
  private readonly handleVisibilityChange;
  private attachVisibilityListener;
  private detachVisibilityListener;
  private clearVideoFrameWatcher;
  private resetVideoFrameDedupe;
  private startVideoFrameWatcher;
  calibrateNeutral(): void;
  getLandmarks(): Array<{
    x: number;
    y: number;
    z: number;
  }>;
  isRunning(): boolean;
  /**
   * Call once per drawn frame. Detections arrive at the camera rate, so between two of them the
   * parameters move toward the newest one instead of holding still and then jumping.
   */
  step(config: FaceTrackingConfig, options?: {
    petEyeCompensation?: boolean;
  }): {
    params: Partial<ParamValues> | null;
    telemetry: TrackingTelemetry;
  };
}
declare const WEBCAM_FPS_LIMIT_OPTIONS: readonly WebcamFpsLimit[];
declare function normalizeWebcamFpsLimit(value: unknown): WebcamFpsLimit;
interface WebcamFramePacer {
  limitFps: WebcamFpsLimit;
  /** Accumulated time budget toward the next allowed webcam step. */
  creditMs: number;
  lastAtMs: number;
}
declare function createWebcamFramePacer(): WebcamFramePacer;
/**
 * Decides whether the current animation tick should run while a local webcam
 * FPS cap is active. Uses a credit accumulator so high-refresh displays
 * (120/144Hz) average to the selected cap while a 60Hz display keeps every
 * frame instead of losing half of them to timestamp rounding.
 */
declare function shouldPaceWebcamFrame(pacer: WebcamFramePacer, nowMs: number, rawLimit: WebcamFpsLimit | number): boolean;
export { shouldPaceWebcamFrame as a, WebcamFaceTracker as c, computeMonotonicVideoTimestampMs as d, isVideoFrameReady as f, matrixToTranslation as g, matrixToEulerDeg as h, normalizeWebcamFpsLimit as i, WebcamFaceTrackerOptions as l, mapWebcamHeadAngles as m, WebcamFramePacer as n, DEFAULT_MEDIAPIPE_MODEL_PATH as o, mapWebcamBodyPosition as p, createWebcamFramePacer as r, DEFAULT_MEDIAPIPE_WASM_PATH as s, WEBCAM_FPS_LIMIT_OPTIONS as t, WebcamHeadAngles as u };