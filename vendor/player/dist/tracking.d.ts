import { A as createDefaultTrackingConfig, C as TrackingSource, M as mergeTrackingConfig, O as WebcamFpsLimit, S as TrackingMode, a as IPhoneBridgeStatus, f as ParamValues, i as FaceTrackingConfig, t as DEFAULT_FACE_TRACKING_CONFIG, w as TrackingTelemetry, x as SharedStudioControl, y as PhysicsExternalForce } from "./live2d-CS8SO-bH.js";
import { a as shouldPaceWebcamFrame, c as WebcamFaceTracker, d as computeMonotonicVideoTimestampMs, f as isVideoFrameReady, g as matrixToTranslation, h as matrixToEulerDeg, i as normalizeWebcamFpsLimit, l as WebcamFaceTrackerOptions, m as mapWebcamHeadAngles, n as WebcamFramePacer, o as DEFAULT_MEDIAPIPE_MODEL_PATH, p as mapWebcamBodyPosition, r as createWebcamFramePacer, s as DEFAULT_MEDIAPIPE_WASM_PATH, t as WEBCAM_FPS_LIMIT_OPTIONS, u as WebcamHeadAngles } from "./webcamFramePacing-DtTJvxU6.js";
export interface GyroTiltAngles {
  /** Forward/back screen-space tilt in degrees (+ = tilted top-away / looking up). */
  pitchDeg: number;
  /** Left/right screen-space tilt in degrees (+ = tilted right). */
  rollDeg: number;
}
export interface GyroMapInput {
  /** Calibrated relative left/right tilt in degrees. */
  rollDeg: number;
  /** Calibrated relative up/down tilt in degrees. */
  pitchDeg: number;
  /** High-pass lateral linear acceleration in m/s² (screen-space +X = right). */
  accelX?: number;
  /** High-pass vertical linear acceleration in m/s² (screen-space +Y = down). */
  accelY?: number;
  /** User sensitivity multiplier (default 1.0). */
  sensitivity?: number;
}
export interface GyroStepResult {
  params: Pick<ParamValues, 'ParamAngleX' | 'ParamAngleY' | 'ParamAngleZ' | 'ParamBodyAngleX' | 'ParamBodyAngleY' | 'ParamBodyAngleZ' | 'ParamEyeBallX' | 'ParamEyeBallY' | 'ParamArmL' | 'ParamArmR'>;
  externalForce: PhysicsExternalForce;
}
export type GyroStartResult = {
  ok: true;
} | {
  ok: false;
  reason: 'insecure_context' | 'unsupported' | 'denied' | 'cancelled';
};
/**
 * Wraps an angular difference (in degrees) into [-180, 180] so crossing +/-180 deg
 * never introduces discontinuous 360-degree jumps.
 */
export declare function wrapAngleDelta(deg: number): number;
/**
 * Rotates raw device beta (front-back pitch) and gamma (left-right roll) into
 * the current screen orientation so tilting left/right always matches screen X/Y.
 */
export declare function projectTiltToScreen(rawPitchDeg: number, rawRollDeg: number, screenAngleDeg: number): GyroTiltAngles;
/**
 * Computes stable pitch/roll tilt angles (in degrees) from DeviceMotionEvent
 * `accelerationIncludingGravity` as a fallback when DeviceOrientationEvent is unavailable.
 */
export declare function computeGravityTiltFromAccel(ax: number | null | undefined, ay: number | null | undefined, az: number | null | undefined): GyroTiltAngles | null;
/**
 * Projects linear acceleration (m/s^2) into screen-space (+X right, +Y down).
 */
export declare function projectAccelToScreen(ax: number, ay: number, screenAngleDeg: number): {
  x: number;
  y: number;
};
/**
 * Maps calibrated screen-space gyroscope/gravity tilt and linear acceleration
 * into natural head/body/eye parameters plus clamped physics gravity/shake forces.
 */
export declare function mapGyroTiltToLive2DParams(input: GyroMapInput): GyroStepResult;
/**
 * Browser DeviceOrientation + DeviceMotion tracker with:
 * - iOS 13+ synchronous-in-gesture permission request
 * - Automatic gravity-vector fallback when DeviceOrientation is absent
 * - Screen orientation compensation (portrait / landscape)
 * - Automatic neutral posture calibration + on-demand recenter
 * - Exponential smoothing + linear shake impulse decay
 * - Desktop / sensorless watchdog timeout
 */
export declare class DeviceGyroTracker {
  private running;
  private sessionSeq;
  private orientationSeen;
  private hasReading;
  private originPitch;
  private originRoll;
  private latestRawPitch;
  private latestRawRoll;
  private targetPitch;
  private targetRoll;
  private smoothPitch;
  private smoothRoll;
  private impulseX;
  private impulseY;
  private prevGravX;
  private prevGravY;
  private watchdogTimer;
  private onUnavailableCb;
  private onFirstReadingCb;
  isRunning(): boolean;
  hasSensorReading(): boolean;
  /**
   * Must be invoked directly inside a user click/tap handler so iOS Safari
   * permits `requestPermission()` without throwing a gesture error.
   */
  start(callbacks?: {
    onUnavailable?: () => void;
    onFirstReading?: () => void;
    timeoutMs?: number;
  }): Promise<GyroStartResult>;
  stop(): void;
  private detachAndReset;
  calibrateNeutral(): void;
  step(dtRaw: number, sensitivity?: number): GyroStepResult;
  private applyRawOrientation;
  private handleOrientation;
  private handleMotion;
  private handleScreenOrientationChange;
}
export interface IPhoneEyeVector {
  x: number;
  y: number;
  z: number;
}
export interface IPhoneRawPacket {
  timestamp: number;
  hotkey: number;
  faceFound: boolean;
  rotation: {
    x: number;
    y: number;
    z: number;
  };
  position: {
    x: number;
    y: number;
    z: number;
  };
  eyeLeft: IPhoneEyeVector;
  eyeRight: IPhoneEyeVector;
  blendShapes: Record<string, number>;
  pps?: number;
}
export interface IPhoneEyeGazeCalibration {
  eyeLeftPitch: number;
  eyeLeftYaw: number;
  eyeRightPitch: number;
  eyeRightYaw: number;
  bsGazeLX: number;
  bsGazeLY: number;
  bsGazeRX: number;
  bsGazeRY: number;
}
/**
 * Detects whether a VTS iOS 3D eyeball rotation vector carries a live non-zero pitch/yaw signal
 * (distinguishing real TrueDepth `EyeLeft`/`EyeRight` payloads from zero-filled or roll-only packets).
 */
export declare function hasNonZeroEyeVector(eye: IPhoneEyeVector | undefined | null): boolean;
export interface IPhoneBodyPosition {
  posX: number;
  posY: number;
  posZ: number;
}
/**
 * Maps calibrated VTube Studio iOS UDP 3D head position to normalized 6DoF body parameters
 * (`ParamBodyPosX`: +1 screen-right, `ParamBodyPosY`: +1 up, `ParamBodyPosZ`: +1 lean forward).
 *
 * Official VTS iOS UDP convention (DenchiSoft VTubeStudioReceiveDataExample.cs:
 * `new Vector3(-Position.x, Position.y, Position.z)` in Unity +Z-away camera space):
 * - Shifting toward screen-right -> Position.x < 0
 * - Moving up                    -> Position.y > 0
 * - Leaning closer / forward     -> Position.z < 0
 */
export declare function mapIphoneBodyPosition(raw: {
  x: number;
  y: number;
  z: number;
}, calibration: {
  posX: number;
  posY: number;
  posZ: number;
}, headSensitivity: number, mirror: boolean): IPhoneBodyPosition;
export interface IPhoneHeadAngles {
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
}
/**
 * Wraps an angular difference (in degrees) into [-180, 180) so crossing 0/360 deg
 * or +/-180 deg never introduces discontinuous jumps.
 */
export declare function wrapAngleDeltaDeg(deg: number): number;
/**
 * Maps calibrated VTube Studio iOS UDP Euler angles (deg) to Live2D head parameters
 * (+X screen-right, +Y up, +Z clockwise/screen-right tilt).
 *
 * Official VTS iOS UDP convention (DenchiSoft VTubeStudioReceiveDataExample.cs:
 * `Quaternion.Euler(-Rotation.y, -Rotation.x, Rotation.z)`):
 * - Turning head toward screen-right -> Rotation.x > 0
 * - Looking up                       -> Rotation.y < 0
 * - Tilting toward right shoulder    -> Rotation.z < 0
 */
export declare function mapIphoneHeadAngles(raw: {
  yaw: number;
  pitch: number;
  roll: number;
}, calibration: {
  yaw: number;
  pitch: number;
  roll: number;
}, headSensitivity: number, mirror: boolean): IPhoneHeadAngles;
export interface IPhoneEyeGazePair {
  x: number;
  y: number;
}
export interface IPhoneEyeGazeInput {
  eyeLeft?: IPhoneEyeVector | null;
  eyeRight?: IPhoneEyeVector | null;
  use3DEye: boolean;
  blendShapes: Record<string, number>;
  calibration: IPhoneEyeGazeCalibration;
  eyeSensitivity: number;
  mirror: boolean;
  lastOpenVtsL: IPhoneEyeGazePair | null;
  lastOpenVtsR: IPhoneEyeGazePair | null;
}
export interface IPhoneEyeGazeResult {
  /** Binocular average horizontal gaze [-1, 1] (+X = screen-right). */
  gazeX: number;
  /** Binocular average vertical gaze [-1, 1] (+Y = up). */
  gazeY: number;
  /** Per-eye horizontal differential [-0.5, 0.2] (<0 = inward convergence / cross-eye). */
  diffX: number;
  /** Per-eye vertical differential [-0.25, 0.25] (+ = avatar L higher than avatar R). */
  diffY: number;
  /** Calibrated pre-mirror live gaze in VTS L/R space (used to update blink-freeze state). */
  vtsLiveL: IPhoneEyeGazePair;
  vtsLiveR: IPhoneEyeGazePair;
  /** Per-eye blink-freeze blend weights in [0, 1]. */
  freezeL: number;
  freezeR: number;
}
/**
 * Maps VTube Studio iOS per-eye 3D rotations (`EyeLeft`/`EyeRight`, degrees) — with automatic
 * fallback to per-eye `eyeLook*` ARKit blendshapes — into backward-compatible binocular base
 * gaze (`gazeX`, `gazeY`) plus per-eye differentials (`diffX`, `diffY`).
 *
 * Official VTS iOS UDP eyeball convention (verified from raw iPhone captures):
 * - `EyeLeft` pairs with `*Left` blendshapes (screen-right eye in front-camera mirror view);
 *   `EyeRight` pairs with `*Right` blendshapes (screen-left eye).
 * - `.y` is horizontal yaw in degrees (`> 0` glancing screen-right; inward convergence drives
 *   `EyeLeft.y < 0` and `EyeRight.y > 0`).
 * - `.x` is vertical pitch in degrees (`< 0` looking up, `> 0` looking down).
 *
 * Blink-gated freeze:
 * - Bilateral blink (`freezeL > 0 && freezeR > 0`): each eye holds its last open gaze so
 *   eyelid closure spikes never dip the pupils.
 * - Unilateral wink (one eye closing, the other open): the closing eye smoothly follows the
 *   open eye's live gaze so single-eye winks keep full tracking range without artificial divergence.
 */
export declare function mapIphoneEyeGaze(input: IPhoneEyeGazeInput): IPhoneEyeGazeResult;
export interface IPhoneStreamCallbacks {
  onStatus?: (status: IPhoneBridgeStatus) => void;
  onControl?: (control: SharedStudioControl) => void;
  onHotkey?: (hotkey: number) => void;
}
/**
 * Direct Apple ARKit 52 face tracker consuming 60-FPS UDP packets from the
 * VTube Studio iOS app via the local Vite UDP-to-SSE bridge.
 */
export declare class IPhoneVtsTracker {
  private es;
  private streamCallbacks;
  private latestPacket;
  private lastPacketMs;
  private lastStepMs;
  private lastHotkey;
  private lastHotkeyMs;
  private bridgeAvailable;
  private requestSeq;
  private pendingDisconnects;
  private latestDisconnectSeq;
  private calibration;
  private lastRawPose;
  private has3DEyeSignal;
  private lastOpenVtsL;
  private lastOpenVtsR;
  private filters;
  private smoothed;
  private hasPoseSample;
  private status;
  private resetEyeTrackingState;
  /**
   * Probes whether the local Vite UDP bridge middleware is active.
   * Returns null silently on static-only hosts (e.g. Cloudflare Workers).
   */
  probeBridge(): Promise<IPhoneBridgeStatus | null>;
  isBridgeAvailable(): boolean;
  subscribe(callbacks: IPhoneStreamCallbacks): void;
  private resetLiveState;
  unsubscribe(): void;
  connectPhone(ip: string, port?: number): Promise<IPhoneBridgeStatus>;
  disconnectPhone(): Promise<IPhoneBridgeStatus>;
  pushControl(patch: Partial<SharedStudioControl>): Promise<void>;
  calibrateNeutral(): void;
  isReceiving(): boolean;
  getStatus(): IPhoneBridgeStatus;
  step(config: FaceTrackingConfig): {
    params: Partial<ParamValues> | null;
    telemetry: TrackingTelemetry;
  };
}
export type ArkitTrackerProfile = 'webcam' | 'iphone';
export interface ArkitMouthCheekInput {
  profile: ArkitTrackerProfile;
  blendShapes: Readonly<Record<string, number>>;
  calibratedJawOpen: number;
  mouthSensitivity: number;
  mirror: boolean;
}
export interface ArkitMouthCheekOutput {
  mouthOpenY: number;
  mouthForm: number;
  mouthFunnel: number;
  mouthPucker: number;
  mouthX: number;
  cheekPuff: number;
  cheek: number;
  eyeLSmile: number;
  eyeRSmile: number;
}
/**
 * Shared ARKit mouth, jaw, cheek, and eye-smile blendshape mapper for both
 * MediaPipe (`webcam`) and VTube Studio iOS (`iphone`) face trackers.
 *
 * Aligns `mouthClose` closed-smile suppression and bilateral `cheekSquintLeft`/`cheekSquintRight`
 * across both sources while wiring `jawLeft`/`jawRight`, `mouthStretchLeft`/`mouthStretchRight`,
 * and `mouthDimpleLeft`/`mouthDimpleRight` into existing Live2D mouth/cheek parameters.
 */
export declare function computeArkitMouthCheekParams(input: ArkitMouthCheekInput): ArkitMouthCheekOutput;
/**
 * Turns face-tracking blendshapes (ARKit names) into the fine mouth, nose and tongue parameters.
 * This is input shaping only: a dead zone so a resting face reads as exactly 0, then a gain.
 * A phone's depth camera separates these channels cleanly; a webcam guesses them from a flat
 * picture, so it gets wider dead zones and is told to ignore what an open or puckered mouth
 * leaks into them.
 */
type TrackingSource$1 = 'iphone' | 'webcam';
export interface FineMouthParams {
  mouthPress: number;
  mouthShrug: number;
  mouthUpperUp: number;
  mouthLowerDown: number;
  noseSneer: number;
  /** Added to ParamMouthX when one side of the lip or nose lifts more than the other. */
  mouthSkewX: number;
}
/**
 * @param shapes      blendshape values by ARKit name; missing ones count as 0
 * @param sensitivity the user's mouth sensitivity (1 = as tracked)
 * @param screenRight +1 when the user's screen-right maps to +ParamMouthX, -1 when not mirrored
 */
export declare function fineMouthFromTracking(shapes: Readonly<Record<string, number>>, source: TrackingSource$1, sensitivity: number, screenRight: 1 | -1): FineMouthParams;
/** ParamMouthTongueOut from the tracked tongueOut blendshape. */
export declare function tongueFromTracking(tongueOut: number, sensitivity: number): number;
/** The mouth opening to send along with a tongue: one on its way out parts the lips at least a little. */
export declare function mouthOpenWithTongue(mouthOpen: number, tongue: number, allowClosedBlep?: boolean): number;
export interface EyeGazeRawInput {
  blinkL: number;
  blinkR: number;
  wideL: number;
  wideR: number;
  lookOutL: number;
  lookInL: number;
  lookOutR: number;
  lookInR: number;
  lookUp: number;
  lookDown: number;
  lookDownL?: number;
  lookDownR?: number;
  eyeSensitivity: number;
  mirror: boolean;
  petMode: boolean;
  calibrationGazeX?: number;
  calibrationGazeY?: number;
  calibrationBlink?: number;
  calibrationBlinkL?: number;
  calibrationBlinkR?: number;
}
export interface EyeGazeOutput {
  eyeLOpen: number;
  eyeROpen: number;
  gazeX: number;
  gazeY: number;
  rawGazeX: number;
  rawGazeY: number;
}
/**
 * Compute Live2D eye-open and pupil gaze parameters from raw ARKit blendshapes.
 * In `petMode`, applies per-eye downward-gaze blink deadzone compensation,
 * smart symmetric blink alignment (keeping intentional single-eye winks intact),
 * and soft gaze centering so looking down-right at a desktop pet stays natural.
 */
export declare function computeEyeAndGazeParams(input: EyeGazeRawInput): EyeGazeOutput;
export interface EffectiveTrackingSourceInput {
  trackingSource: TrackingSource;
  isMobile: boolean;
  isObsMode: boolean;
}
/**
 * Resolves which tracking source should actually drive the Studio UI and render loop.
 * Mobile chrome (< 1024px) only exposes local front-camera controls, so non-OBS mobile
 * sessions always fall back to `'webcam'` even if `'iphone'` was saved from desktop or URL.
 * OBS Browser Sources (`?obs=1`) preserve their configured source regardless of viewport width.
 */
export declare function resolveEffectiveTrackingSource(input: EffectiveTrackingSourceInput): TrackingSource;
export interface InitialTrackingSourceInput {
  querySource: TrackingSource | null;
  obsMode: boolean;
  isMobile: boolean;
  savedSource: string | null;
}
export declare function resolveInitialTrackingSource(input: InitialTrackingSourceInput): TrackingSource;
export interface TrackingSourceSwitchInput {
  nextSource: TrackingSource;
  webcamRunning: boolean;
  webcamStarting: boolean;
  iphoneConnected: boolean;
  petOpen: boolean;
}
export interface TrackingSourceSwitchPlan {
  stopWebcam: boolean;
  resetTelemetry: boolean;
}
/**
 * Determines cleanup actions when switching between `'webcam'` and `'iphone'` sources
 * so stale telemetry from the previous source never freezes the newly selected tab.
 */
export declare function planTrackingSourceSwitch(input: TrackingSourceSwitchInput): TrackingSourceSwitchPlan;
export interface ModeChangeTelemetryInput {
  nextMode: TrackingMode;
  petOpen: boolean;
  webcamRunning: boolean;
  webcamStarting: boolean;
  telemetryActive: boolean;
}
/**
 * Leaving `'webcam'` mode while non-webcam tracking (e.g. iPhone VTS) was active
 * must clear stale telemetry instead of leaving badges/readouts stuck in Cursor/Demo/Manual/Gyro.
 */
export declare function shouldResetTelemetryOnModeChange(input: ModeChangeTelemetryInput): boolean;
export interface WebcamUiActiveInput {
  petOpen: boolean;
  petWebcamActive: boolean;
  webcamRunning: boolean;
  mockTrackingActive: boolean;
}
/**
 * Authoritative active state for Webcam Start/Stop controls and local camera preview.
 * Decoupled from iPhone VTS `telemetry.active` so an active iPhone connection can never
 * render the Webcam button as "Stop Tracking".
 */
export declare function resolveWebcamUiActive(input: WebcamUiActiveInput): boolean;
export interface IphoneStatusAutoModeInput {
  isObsMode: boolean;
  petOpen: boolean;
  effectiveSource: TrackingSource;
  trackingMode: TrackingMode;
  receiving: boolean;
  wasIphoneReceiving: boolean;
}
export interface IphoneStatusAutoModeResult {
  nextIphoneReceiving: boolean;
  shouldEnterWebcamMode: boolean;
}
/**
 * Evaluates whether an incoming iPhone bridge status update should auto-switch
 * Studio into `'webcam'` mode. Tracks the rising edge scoped to when `'iphone'`
 * is the active effective source so switching from Webcam to an already-streaming
 * iPhone tab activates once, while explicit mode changes away from `'webcam'` on
 * iPhone are never overridden by subsequent status heartbeats.
 */
export declare function evaluateIphoneStatusAutoMode(input: IphoneStatusAutoModeInput): IphoneStatusAutoModeResult;
export interface DockActiveTelemetryInput {
  trackingSource: TrackingSource;
  cameraActive: boolean;
  iphoneConnected: boolean;
  iphoneReceiving: boolean;
  telemetryActive: boolean;
}
/**
 * Determines whether the currently selected desktop TrackingDock source tab
 * owns live telemetry, preventing cross-source badge/readout leaks (e.g. iPhone
 * telemetry on Webcam tab, or Desktop Pet webcam telemetry on a disconnected iPhone tab).
 */
export declare function isDockSourceTelemetryActive(input: DockActiveTelemetryInput): boolean;
export declare const PRIVACY_OFF_WARN_DISMISSED_KEY = "live2d-studio-privacy-off-warn-dismissed";
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export declare function readPrivacyWarnDismissed(storage?: StorageLike | null): boolean;
export declare function writePrivacyWarnDismissed(storage?: StorageLike | null): void;
export interface PrivacyOffPromptInput {
  currentPrivacyMode: boolean;
  requestedPrivacyMode?: boolean;
  warnDismissed: boolean;
}
/**
 * Determines whether disabling Privacy Mode should show a confirmation prompt
 * warning that raw camera video will be displayed directly.
 */
export declare function shouldPromptBeforeDisablingPrivacy(input: PrivacyOffPromptInput): boolean;
/**
 * Restores `privacyMode` to `true` when face tracking stops or transitions away,
 * returning the same object reference if already in privacy mode.
 */
export declare function restorePrivacyModeConfig(current: FaceTrackingConfig): FaceTrackingConfig;
/**
 * Switching into any non-webcam tracking mode (`cursor` / `demo` / `manual` / `gyro`)
 * should restore `privacyMode: true` even if the camera was not yet started,
 * while entering `'webcam'` preserves an explicit pre-start toggle.
 */
export declare function shouldRestorePrivacyOnModeChange(nextMode: TrackingMode): boolean;
export { DEFAULT_FACE_TRACKING_CONFIG, DEFAULT_MEDIAPIPE_MODEL_PATH, DEFAULT_MEDIAPIPE_WASM_PATH, type FaceTrackingConfig, type IPhoneBridgeStatus, type PhysicsExternalForce, type SharedStudioControl, type TrackingMode, TrackingSource, type TrackingTelemetry, WEBCAM_FPS_LIMIT_OPTIONS, WebcamFaceTracker, type WebcamFaceTrackerOptions, type WebcamFpsLimit, type WebcamFramePacer, type WebcamHeadAngles, computeMonotonicVideoTimestampMs, createDefaultTrackingConfig, createWebcamFramePacer, isVideoFrameReady, mapWebcamBodyPosition, mapWebcamHeadAngles, matrixToEulerDeg, matrixToTranslation, mergeTrackingConfig, normalizeWebcamFpsLimit, shouldPaceWebcamFrame };