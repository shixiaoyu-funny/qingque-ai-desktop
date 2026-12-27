import { l as mergeTrackingConfig, s as createDefaultTrackingConfig, t as DEFAULT_FACE_TRACKING_CONFIG } from "./live2d-C10Aos09.js";
import { C as tongueFromTracking, S as mouthOpenWithTongue, _ as mapIphoneEyeGaze, a as isVideoFrameReady, b as computeArkitMouthCheekParams, c as matrixToEulerDeg, d as createWebcamFramePacer, f as normalizeWebcamFpsLimit, g as mapIphoneBodyPosition, h as hasNonZeroEyeVector, i as computeMonotonicVideoTimestampMs, l as matrixToTranslation, m as IPhoneVtsTracker, n as DEFAULT_MEDIAPIPE_WASM_PATH, o as mapWebcamBodyPosition, p as shouldPaceWebcamFrame, r as WebcamFaceTracker, s as mapWebcamHeadAngles, t as DEFAULT_MEDIAPIPE_MODEL_PATH, u as WEBCAM_FPS_LIMIT_OPTIONS, v as mapIphoneHeadAngles, w as computeEyeAndGazeParams, x as fineMouthFromTracking, y as wrapAngleDeltaDeg } from "./faceTracker-D9y79Y3d.js";
// src/engine/gyroTracker.ts
function clamp(v, lo, hi) {
	if (!Number.isFinite(v)) return lo <= 0 && hi >= 0 ? 0 : lo;
	return v < lo ? lo : v > hi ? hi : v;
}
const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;
function gravityFromEulerDeg(pitchDeg, rollDeg) {
	const p = pitchDeg * DEG_TO_RAD;
	const r = rollDeg * DEG_TO_RAD;
	return {
		x: Math.cos(p) * Math.sin(r),
		y: Math.sin(p),
		z: -Math.cos(p) * Math.cos(r)
	};
}
function relativeGravityTiltDeg(current, origin) {
	let rx = 1 - origin.x * origin.x;
	let ry = -origin.x * origin.y;
	let rz = -origin.x * origin.z;
	let rLen = Math.hypot(rx, ry, rz);
	if (rLen < .001) {
		rx = -origin.z;
		ry = 0;
		rz = origin.x;
		rLen = Math.hypot(rx, ry, rz);
	}
	if (rLen < 1e-6) return {
		pitchDeg: 0,
		rollDeg: 0
	};
	rx /= rLen;
	ry /= rLen;
	rz /= rLen;
	const ux = ry * origin.z - rz * origin.y;
	const uy = rz * origin.x - rx * origin.z;
	const uz = rx * origin.y - ry * origin.x;
	const dotRight = clamp(current.x * rx + current.y * ry + current.z * rz, -1, 1);
	const dotUp = clamp(current.x * ux + current.y * uy + current.z * uz, -1, 1);
	return {
		pitchDeg: Math.asin(dotUp) * RAD_TO_DEG,
		rollDeg: Math.asin(dotRight) * RAD_TO_DEG
	};
}
const gyroRuntimeStates = /* @__PURE__ */ new WeakMap();
function getGyroRuntimeState(tracker) {
	let state = gyroRuntimeStates.get(tracker);
	if (!state) {
		state = {
			originGravity: null,
			latestGravity: null,
			timeoutMs: 1800,
			watchdogSession: 0,
			onVisibilityChange: null
		};
		gyroRuntimeStates.set(tracker, state);
	}
	return state;
}
function softNormalize(value, scale) {
	if (!Number.isFinite(value) || scale <= 0 || value === 0) return 0;
	return Math.tanh(value / scale);
}
/**
* Wraps an angular difference (in degrees) into [-180, 180] so crossing +/-180 deg
* never introduces discontinuous 360-degree jumps.
*/
function wrapAngleDelta(deg) {
	if (!Number.isFinite(deg)) return 0;
	return ((deg + 180) % 360 + 360) % 360 - 180;
}
/**
* Rotates raw device beta (front-back pitch) and gamma (left-right roll) into
* the current screen orientation so tilting left/right always matches screen X/Y.
*/
function projectTiltToScreen(rawPitchDeg, rawRollDeg, screenAngleDeg) {
	const rad = (Number.isFinite(screenAngleDeg) ? screenAngleDeg : 0) * Math.PI / 180;
	const cosA = Math.cos(rad);
	const sinA = Math.sin(rad);
	return {
		pitchDeg: rawPitchDeg * cosA - rawRollDeg * sinA,
		rollDeg: rawRollDeg * cosA + rawPitchDeg * sinA
	};
}
/**
* Computes stable pitch/roll tilt angles (in degrees) from DeviceMotionEvent
* `accelerationIncludingGravity` as a fallback when DeviceOrientationEvent is unavailable.
*/
function computeGravityTiltFromAccel(ax, ay, az) {
	if (typeof ax !== "number" || typeof ay !== "number" || typeof az !== "number" || !Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az)) return null;
	const mag = Math.hypot(ax, ay, az);
	if (mag < 1) return null;
	const horiz = Math.hypot(ax, az);
	const pitchDeg = Math.atan2(-ay, horiz) * 180 / Math.PI;
	const rollWeight = clamp((horiz / mag - .02) / .18, 0, 1);
	return {
		pitchDeg,
		rollDeg: Math.atan2(ax, -az) * 180 / Math.PI * rollWeight
	};
}
/**
* Projects linear acceleration (m/s^2) into screen-space (+X right, +Y down).
*/
function projectAccelToScreen(ax, ay, screenAngleDeg) {
	const rad = (Number.isFinite(screenAngleDeg) ? screenAngleDeg : 0) * Math.PI / 180;
	const cosA = Math.cos(rad);
	const sinA = Math.sin(rad);
	return {
		x: ax * cosA - ay * sinA,
		y: -(ay * cosA + ax * sinA)
	};
}
/**
* Maps calibrated screen-space gyroscope/gravity tilt and linear acceleration
* into natural head/body/eye parameters plus clamped physics gravity/shake forces.
*/
function mapGyroTiltToLive2DParams(input) {
	const sens = clamp(Number.isFinite(input.sensitivity) ? input.sensitivity : 1, .35, 2.2);
	const deadzone = (deg) => {
		if (!Number.isFinite(deg)) return 0;
		const abs = Math.abs(deg);
		if (abs <= .8) return 0;
		return Math.sign(deg) * (abs - .8);
	};
	const roll = deadzone(input.rollDeg);
	const pitch = deadzone(input.pitchDeg);
	const nx = clamp(softNormalize(roll * sens, 30), -1, 1);
	const ny = clamp(softNormalize(-pitch * sens, 26), -1, 1);
	const ax = Number.isFinite(input.accelX) ? input.accelX : 0;
	const ay = Number.isFinite(input.accelY) ? input.accelY : 0;
	const impulseX = clamp(softNormalize(ax * sens, 7.5), -1.2, 1.2);
	const impulseY = clamp(softNormalize(ay * sens, 7.5), -1.2, 1.2);
	return {
		params: {
			ParamAngleX: nx * 24,
			ParamAngleY: ny * 18,
			ParamAngleZ: nx * -10.5,
			ParamBodyAngleX: nx * 9.5,
			ParamBodyAngleY: ny * 4.5,
			ParamBodyAngleZ: nx * -6.5,
			ParamEyeBallX: clamp(nx * .85, -1, 1),
			ParamEyeBallY: clamp(ny * .72, -1, 1),
			ParamArmL: clamp(-nx * .16 + ny * .08, -.35, .35),
			ParamArmR: clamp(nx * .16 + ny * .08, -.35, .35)
		},
		externalForce: {
			gravityX: clamp(nx, -1, 1),
			gravityY: clamp(-ny * .5, -.6, .6),
			impulseX,
			impulseY
		}
	};
}
function getScreenOrientationAngle() {
	if (typeof window === "undefined") return 0;
	const so = window.screen?.orientation;
	if (so && typeof so.angle === "number" && Number.isFinite(so.angle)) return so.angle;
	const legacy = window.orientation;
	return typeof legacy === "number" && Number.isFinite(legacy) ? legacy : 0;
}
/**
* Browser DeviceOrientation + DeviceMotion tracker with:
* - iOS 13+ synchronous-in-gesture permission request
* - Automatic gravity-vector fallback when DeviceOrientation is absent
* - Screen orientation compensation (portrait / landscape)
* - Automatic neutral posture calibration + on-demand recenter
* - Exponential smoothing + linear shake impulse decay
* - Desktop / sensorless watchdog timeout
*/
var DeviceGyroTracker = class {
	running = false;
	sessionSeq = 0;
	orientationSeen = false;
	hasReading = false;
	originPitch = null;
	originRoll = null;
	latestRawPitch = 0;
	latestRawRoll = 0;
	targetPitch = 0;
	targetRoll = 0;
	smoothPitch = 0;
	smoothRoll = 0;
	impulseX = 0;
	impulseY = 0;
	prevGravX = null;
	prevGravY = null;
	watchdogTimer = null;
	onUnavailableCb = null;
	onFirstReadingCb = null;
	isRunning() {
		return this.running;
	}
	hasSensorReading() {
		return this.hasReading;
	}
	/**
	* Must be invoked directly inside a user click/tap handler so iOS Safari
	* permits `requestPermission()` without throwing a gesture error.
	*/
	async start(callbacks) {
		if (typeof window === "undefined") return {
			ok: false,
			reason: "unsupported"
		};
		if (window.isSecureContext === false) return {
			ok: false,
			reason: "insecure_context"
		};
		const OrientationCtor = window.DeviceOrientationEvent;
		const MotionCtor = window.DeviceMotionEvent;
		if (!OrientationCtor && !MotionCtor) return {
			ok: false,
			reason: "unsupported"
		};
		this.detachAndReset();
		const session = ++this.sessionSeq;
		const permissionChecks = [];
		if (typeof OrientationCtor?.requestPermission === "function") try {
			permissionChecks.push(OrientationCtor.requestPermission());
		} catch (err) {
			permissionChecks.push(Promise.reject(err));
		}
		if (typeof MotionCtor?.requestPermission === "function") try {
			permissionChecks.push(MotionCtor.requestPermission());
		} catch (err) {
			permissionChecks.push(Promise.reject(err));
		}
		if (permissionChecks.length > 0) {
			const results = await Promise.allSettled(permissionChecks);
			if (session !== this.sessionSeq) return {
				ok: false,
				reason: "cancelled"
			};
			if (!results.some((r) => r.status === "fulfilled" && r.value === "granted")) return {
				ok: false,
				reason: "denied"
			};
		}
		this.running = true;
		this.onUnavailableCb = callbacks?.onUnavailable ?? null;
		this.onFirstReadingCb = callbacks?.onFirstReading ?? null;
		window.addEventListener("deviceorientation", this.handleOrientation);
		window.addEventListener("devicemotion", this.handleMotion);
		window.addEventListener("orientationchange", this.handleScreenOrientationChange);
		window.screen?.orientation?.addEventListener?.("change", this.handleScreenOrientationChange);
		const state = getGyroRuntimeState(this);
		const timeoutMs = callbacks?.timeoutMs ?? 1800;
		state.timeoutMs = timeoutMs;
		state.watchdogSession = session;
		const armWatchdog = () => {
			if (this.watchdogTimer !== null && typeof window !== "undefined") {
				window.clearTimeout?.(this.watchdogTimer);
				this.watchdogTimer = null;
			}
			if (!this.running || this.hasReading || this.sessionSeq !== session) return;
			if (typeof document !== "undefined" && document.hidden) return;
			this.watchdogTimer = window.setTimeout(() => {
				if (this.running && !this.hasReading && this.sessionSeq === session && !(typeof document !== "undefined" && document.hidden)) {
					const cb = this.onUnavailableCb;
					this.stop();
					cb?.();
				}
			}, timeoutMs);
		};
		const onVisibilityChange = () => {
			if (!this.running || this.hasReading || this.sessionSeq !== session) return;
			if (typeof document !== "undefined" && document.hidden) {
				if (this.watchdogTimer !== null && typeof window !== "undefined") {
					window.clearTimeout?.(this.watchdogTimer);
					this.watchdogTimer = null;
				}
			} else armWatchdog();
		};
		state.onVisibilityChange = onVisibilityChange;
		if (typeof document !== "undefined" && typeof document.addEventListener === "function") document.addEventListener("visibilitychange", onVisibilityChange);
		armWatchdog();
		return { ok: true };
	}
	stop() {
		this.sessionSeq += 1;
		this.detachAndReset();
	}
	detachAndReset() {
		const state = getGyroRuntimeState(this);
		if (state.onVisibilityChange && typeof document !== "undefined" && typeof document.removeEventListener === "function") document.removeEventListener("visibilitychange", state.onVisibilityChange);
		state.onVisibilityChange = null;
		state.originGravity = null;
		state.latestGravity = null;
		if (this.watchdogTimer !== null && typeof window !== "undefined") {
			window.clearTimeout?.(this.watchdogTimer);
			this.watchdogTimer = null;
		}
		if (typeof window !== "undefined") {
			window.removeEventListener?.("deviceorientation", this.handleOrientation);
			window.removeEventListener?.("devicemotion", this.handleMotion);
			window.removeEventListener?.("orientationchange", this.handleScreenOrientationChange);
			window.screen?.orientation?.removeEventListener?.("change", this.handleScreenOrientationChange);
		}
		this.running = false;
		this.orientationSeen = false;
		this.hasReading = false;
		this.originPitch = null;
		this.originRoll = null;
		this.latestRawPitch = 0;
		this.latestRawRoll = 0;
		this.targetPitch = 0;
		this.targetRoll = 0;
		this.smoothPitch = 0;
		this.smoothRoll = 0;
		this.impulseX = 0;
		this.impulseY = 0;
		this.prevGravX = null;
		this.prevGravY = null;
		this.onUnavailableCb = null;
		this.onFirstReadingCb = null;
	}
	calibrateNeutral() {
		const state = getGyroRuntimeState(this);
		if (this.hasReading) {
			this.originPitch = this.latestRawPitch;
			this.originRoll = this.latestRawRoll;
			state.originGravity = state.latestGravity ? { ...state.latestGravity } : gravityFromEulerDeg(this.latestRawPitch, this.latestRawRoll);
			this.latestRawPitch = 0;
			this.latestRawRoll = 0;
			this.targetPitch = 0;
			this.targetRoll = 0;
		} else {
			this.originPitch = null;
			this.originRoll = null;
			state.originGravity = null;
		}
	}
	step(dtRaw, sensitivity = 1) {
		const dt = Number.isFinite(dtRaw) ? clamp(dtRaw, .001, .05) : 1 / 60;
		if (!Number.isFinite(this.smoothPitch)) this.smoothPitch = 0;
		if (!Number.isFinite(this.smoothRoll)) this.smoothRoll = 0;
		if (!Number.isFinite(this.impulseX)) this.impulseX = 0;
		if (!Number.isFinite(this.impulseY)) this.impulseY = 0;
		const alpha = 1 - Math.exp(-10.5 * dt);
		this.smoothPitch += (this.targetPitch - this.smoothPitch) * alpha;
		this.smoothRoll += (this.targetRoll - this.smoothRoll) * alpha;
		const impulseDecay = Math.exp(-8 * dt);
		this.impulseX *= impulseDecay;
		this.impulseY *= impulseDecay;
		return mapGyroTiltToLive2DParams({
			rollDeg: this.smoothRoll,
			pitchDeg: this.smoothPitch,
			accelX: this.impulseX,
			accelY: this.impulseY,
			sensitivity
		});
	}
	applyRawOrientation(pitchDeg, rollDeg) {
		const session = this.sessionSeq;
		const state = getGyroRuntimeState(this);
		const currentGravity = gravityFromEulerDeg(pitchDeg, rollDeg);
		this.latestRawPitch = pitchDeg;
		this.latestRawRoll = rollDeg;
		state.latestGravity = currentGravity;
		if (!this.hasReading) {
			this.hasReading = true;
			if (this.watchdogTimer !== null && typeof window !== "undefined") {
				window.clearTimeout(this.watchdogTimer);
				this.watchdogTimer = null;
			}
			this.onFirstReadingCb?.();
			if (session !== this.sessionSeq || !this.running) return;
		}
		if (this.originPitch === null || this.originRoll === null || state.originGravity === null) {
			this.originPitch = pitchDeg;
			this.originRoll = rollDeg;
			state.originGravity = currentGravity;
		}
		const rel = relativeGravityTiltDeg(currentGravity, state.originGravity);
		const screenTilt = projectTiltToScreen(rel.pitchDeg, rel.rollDeg, getScreenOrientationAngle());
		this.targetPitch = clamp(screenTilt.pitchDeg, -65, 65);
		this.targetRoll = clamp(screenTilt.rollDeg, -65, 65);
	}
	handleOrientation = (e) => {
		if (!this.running || document.hidden) return;
		if (typeof e.beta !== "number" || typeof e.gamma !== "number" || !Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
		this.orientationSeen = true;
		this.applyRawOrientation(e.beta, e.gamma);
	};
	handleMotion = (e) => {
		if (!this.running || document.hidden) return;
		const lin = e.acceleration;
		const screenAngle = getScreenOrientationAngle();
		if (lin && typeof lin.x === "number" && typeof lin.y === "number" && Number.isFinite(lin.x) && Number.isFinite(lin.y)) {
			const proj = projectAccelToScreen(lin.x, lin.y, screenAngle);
			this.impulseX = clamp(this.impulseX + proj.x * .45, -14, 14);
			this.impulseY = clamp(this.impulseY + proj.y * .45, -14, 14);
		} else if (e.accelerationIncludingGravity && typeof e.accelerationIncludingGravity.x === "number" && typeof e.accelerationIncludingGravity.y === "number" && Number.isFinite(e.accelerationIncludingGravity.x) && Number.isFinite(e.accelerationIncludingGravity.y)) {
			const gx = e.accelerationIncludingGravity.x;
			const gy = e.accelerationIncludingGravity.y;
			if (this.prevGravX !== null && this.prevGravY !== null) {
				const proj = projectAccelToScreen(gx - this.prevGravX, gy - this.prevGravY, screenAngle);
				this.impulseX = clamp(this.impulseX + proj.x * .4, -14, 14);
				this.impulseY = clamp(this.impulseY + proj.y * .4, -14, 14);
			}
			this.prevGravX = gx;
			this.prevGravY = gy;
		}
		if (!this.orientationSeen && e.accelerationIncludingGravity) {
			const g = e.accelerationIncludingGravity;
			if (typeof g.x === "number" && typeof g.y === "number" && typeof g.z === "number" && Number.isFinite(g.x) && Number.isFinite(g.y) && Number.isFinite(g.z)) {
				const mag = Math.hypot(g.x, g.y, g.z);
				if (mag >= 1) {
					const session = this.sessionSeq;
					const state = getGyroRuntimeState(this);
					const currentGravity = {
						x: g.x / mag,
						y: -g.y / mag,
						z: g.z / mag
					};
					const tilt = computeGravityTiltFromAccel(g.x, g.y, g.z);
					if (tilt) {
						this.latestRawPitch = tilt.pitchDeg;
						this.latestRawRoll = tilt.rollDeg;
						state.latestGravity = currentGravity;
						if (!this.hasReading) {
							this.hasReading = true;
							if (this.watchdogTimer !== null && typeof window !== "undefined") {
								window.clearTimeout(this.watchdogTimer);
								this.watchdogTimer = null;
							}
							this.onFirstReadingCb?.();
							if (session !== this.sessionSeq || !this.running) return;
						}
						if (this.originPitch === null || this.originRoll === null || state.originGravity === null) {
							this.originPitch = tilt.pitchDeg;
							this.originRoll = tilt.rollDeg;
							state.originGravity = currentGravity;
						}
						const rel = relativeGravityTiltDeg(currentGravity, state.originGravity);
						const screenTilt = projectTiltToScreen(rel.pitchDeg, rel.rollDeg, screenAngle);
						this.targetPitch = clamp(screenTilt.pitchDeg, -65, 65);
						this.targetRoll = clamp(screenTilt.rollDeg, -65, 65);
					}
				}
			}
		}
	};
	handleScreenOrientationChange = () => {
		if (!this.running) return;
		getGyroRuntimeState(this).originGravity = null;
		this.originPitch = null;
		this.originRoll = null;
		this.prevGravX = null;
		this.prevGravY = null;
	};
};
// src/engine/trackingSourceState.ts
/**
* Resolves which tracking source should actually drive the Studio UI and render loop.
* Mobile chrome (< 1024px) only exposes local front-camera controls, so non-OBS mobile
* sessions always fall back to `'webcam'` even if `'iphone'` was saved from desktop or URL.
* OBS Browser Sources (`?obs=1`) preserve their configured source regardless of viewport width.
*/
function resolveEffectiveTrackingSource(input) {
	if (input.isObsMode) return input.trackingSource;
	if (input.isMobile) return "webcam";
	return input.trackingSource;
}
function resolveInitialTrackingSource(input) {
	if (input.querySource) return resolveEffectiveTrackingSource({
		trackingSource: input.querySource,
		isMobile: input.isMobile,
		isObsMode: input.obsMode
	});
	if (input.obsMode) return "iphone";
	if (input.isMobile) return "webcam";
	if (input.savedSource === "webcam" || input.savedSource === "iphone") return input.savedSource;
	return "webcam";
}
/**
* Determines cleanup actions when switching between `'webcam'` and `'iphone'` sources
* so stale telemetry from the previous source never freezes the newly selected tab.
*/
function planTrackingSourceSwitch(input) {
	if (input.nextSource === "iphone") {
		const stopWebcam = input.webcamRunning || input.webcamStarting;
		return {
			stopWebcam,
			resetTelemetry: !input.petOpen && (stopWebcam || !input.iphoneConnected)
		};
	}
	return {
		stopWebcam: false,
		resetTelemetry: !input.petOpen && !input.webcamRunning
	};
}
/**
* Leaving `'webcam'` mode while non-webcam tracking (e.g. iPhone VTS) was active
* must clear stale telemetry instead of leaving badges/readouts stuck in Cursor/Demo/Manual/Gyro.
*/
function shouldResetTelemetryOnModeChange(input) {
	if (input.petOpen || input.nextMode === "webcam") return false;
	return input.webcamRunning || input.webcamStarting || input.telemetryActive;
}
/**
* Authoritative active state for Webcam Start/Stop controls and local camera preview.
* Decoupled from iPhone VTS `telemetry.active` so an active iPhone connection can never
* render the Webcam button as "Stop Tracking".
*/
function resolveWebcamUiActive(input) {
	if (input.petOpen) return input.petWebcamActive;
	return input.webcamRunning || input.mockTrackingActive;
}
/**
* Evaluates whether an incoming iPhone bridge status update should auto-switch
* Studio into `'webcam'` mode. Tracks the rising edge scoped to when `'iphone'`
* is the active effective source so switching from Webcam to an already-streaming
* iPhone tab activates once, while explicit mode changes away from `'webcam'` on
* iPhone are never overridden by subsequent status heartbeats.
*/
function evaluateIphoneStatusAutoMode(input) {
	const nextIphoneReceiving = input.effectiveSource === "iphone" && input.receiving;
	return {
		nextIphoneReceiving,
		shouldEnterWebcamMode: !input.isObsMode && !input.petOpen && !input.wasIphoneReceiving && nextIphoneReceiving && input.trackingMode !== "webcam"
	};
}
/**
* Determines whether the currently selected desktop TrackingDock source tab
* owns live telemetry, preventing cross-source badge/readout leaks (e.g. iPhone
* telemetry on Webcam tab, or Desktop Pet webcam telemetry on a disconnected iPhone tab).
*/
function isDockSourceTelemetryActive(input) {
	if (input.trackingSource === "webcam") return input.cameraActive;
	return input.telemetryActive && (input.iphoneConnected || input.iphoneReceiving);
}
const PRIVACY_OFF_WARN_DISMISSED_KEY = "live2d-studio-privacy-off-warn-dismissed";
function resolveDefaultStorage() {
	try {
		return typeof window !== "undefined" ? window.localStorage : null;
	} catch {
		return null;
	}
}
function readPrivacyWarnDismissed(storage) {
	try {
		return (storage === void 0 ? resolveDefaultStorage() : storage)?.getItem(PRIVACY_OFF_WARN_DISMISSED_KEY) === "1";
	} catch {
		return false;
	}
}
function writePrivacyWarnDismissed(storage) {
	try {
		(storage === void 0 ? resolveDefaultStorage() : storage)?.setItem(PRIVACY_OFF_WARN_DISMISSED_KEY, "1");
	} catch {}
}
/**
* Determines whether disabling Privacy Mode should show a confirmation prompt
* warning that raw camera video will be displayed directly.
*/
function shouldPromptBeforeDisablingPrivacy(input) {
	return input.currentPrivacyMode && input.requestedPrivacyMode === false && !input.warnDismissed;
}
/**
* Restores `privacyMode` to `true` when face tracking stops or transitions away,
* returning the same object reference if already in privacy mode.
*/
function restorePrivacyModeConfig(current) {
	if (current.privacyMode) return current;
	return {
		...current,
		privacyMode: true
	};
}
/**
* Switching into any non-webcam tracking mode (`cursor` / `demo` / `manual` / `gyro`)
* should restore `privacyMode: true` even if the camera was not yet started,
* while entering `'webcam'` preserves an explicit pre-start toggle.
*/
function shouldRestorePrivacyOnModeChange(nextMode) {
	return nextMode !== "webcam";
}
export { DEFAULT_FACE_TRACKING_CONFIG, DEFAULT_MEDIAPIPE_MODEL_PATH, DEFAULT_MEDIAPIPE_WASM_PATH, DeviceGyroTracker, IPhoneVtsTracker, PRIVACY_OFF_WARN_DISMISSED_KEY, WEBCAM_FPS_LIMIT_OPTIONS, WebcamFaceTracker, computeArkitMouthCheekParams, computeEyeAndGazeParams, computeGravityTiltFromAccel, computeMonotonicVideoTimestampMs, createDefaultTrackingConfig, createWebcamFramePacer, evaluateIphoneStatusAutoMode, fineMouthFromTracking, hasNonZeroEyeVector, isDockSourceTelemetryActive, isVideoFrameReady, mapGyroTiltToLive2DParams, mapIphoneBodyPosition, mapIphoneEyeGaze, mapIphoneHeadAngles, mapWebcamBodyPosition, mapWebcamHeadAngles, matrixToEulerDeg, matrixToTranslation, mergeTrackingConfig, mouthOpenWithTongue, normalizeWebcamFpsLimit, planTrackingSourceSwitch, projectAccelToScreen, projectTiltToScreen, readPrivacyWarnDismissed, resolveEffectiveTrackingSource, resolveInitialTrackingSource, resolveWebcamUiActive, restorePrivacyModeConfig, shouldPaceWebcamFrame, shouldPromptBeforeDisablingPrivacy, shouldResetTelemetryOnModeChange, shouldRestorePrivacyOnModeChange, tongueFromTracking, wrapAngleDelta, wrapAngleDeltaDeg, writePrivacyWarnDismissed };

//# sourceMappingURL=tracking.js.map