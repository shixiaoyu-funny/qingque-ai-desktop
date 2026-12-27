import { r as TongueFrame, u as OneEuroFilter } from "./tongue-Dsl24gHh.js";
// src/engine/petFaceCompensation.ts
function clamp$3(v, lo, hi) {
	if (!Number.isFinite(v)) return lo <= 0 && hi >= 0 ? 0 : lo;
	return Math.max(lo, Math.min(hi, v));
}
function finiteOr(v, fallback) {
	return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}
function lerp$1(a, b, t) {
	return a + (b - a) * t;
}
function remapDeadzone(value, floor, ceil) {
	if (value <= floor) return 0;
	if (ceil <= floor) return 1;
	return clamp$3((value - floor) / (ceil - floor), 0, 1);
}
function applySoftDeadzone(value, deadzone, innerSlope = .14) {
	const abs = Math.abs(value);
	const sign = value < 0 ? -1 : 1;
	if (abs <= deadzone) return value * innerSlope;
	const innerEnd = deadzone * innerSlope;
	return sign * clamp$3(innerEnd + (abs - deadzone) / Math.max(.001, 1 - deadzone) * (1 - innerEnd), 0, 1);
}
/**
* Compute Live2D eye-open and pupil gaze parameters from raw ARKit blendshapes.
* In `petMode`, applies per-eye downward-gaze blink deadzone compensation,
* smart symmetric blink alignment (keeping intentional single-eye winks intact),
* and soft gaze centering so looking down-right at a desktop pet stays natural.
*/
function computeEyeAndGazeParams(input) {
	const gazeXSign = input.mirror ? 1 : -1;
	const eyeSens = finiteOr(input.eyeSensitivity, 1);
	const blinkL = finiteOr(input.blinkL, 0);
	const blinkR = finiteOr(input.blinkR, 0);
	const wideL = finiteOr(input.wideL, 0);
	const wideR = finiteOr(input.wideR, 0);
	const lookOutL = finiteOr(input.lookOutL, 0);
	const lookInL = finiteOr(input.lookInL, 0);
	const lookOutR = finiteOr(input.lookOutR, 0);
	const lookInR = finiteOr(input.lookInR, 0);
	const lookUp = finiteOr(input.lookUp, 0);
	const lookDown = finiteOr(input.lookDown, 0);
	const rawGazeX = (lookOutR - lookInR + (lookInL - lookOutL)) * .95;
	const rawGazeY = (lookUp - lookDown) * 1.35;
	if (!input.petMode) {
		const rawEyeOpenL = clamp$3(1 - blinkL * 1.38 * eyeSens + wideL * .42, 0, 1.25);
		const rawEyeOpenR = clamp$3(1 - blinkR * 1.38 * eyeSens + wideR * .42, 0, 1.25);
		return {
			eyeLOpen: input.mirror ? rawEyeOpenR : rawEyeOpenL,
			eyeROpen: input.mirror ? rawEyeOpenL : rawEyeOpenR,
			gazeX: clamp$3(rawGazeX * eyeSens * gazeXSign, -1, 1),
			gazeY: clamp$3(rawGazeY * eyeSens, -1, 1),
			rawGazeX,
			rawGazeY
		};
	}
	const lookDownL = finiteOr(input.lookDownL, lookDown);
	const lookDownR = finiteOr(input.lookDownR, lookDown);
	const calBlinkL = clamp$3(input.calibrationBlinkL ?? input.calibrationBlink ?? 0, 0, .28);
	const calBlinkR = clamp$3(input.calibrationBlinkR ?? input.calibrationBlink ?? 0, 0, .28);
	const blinkFloorL = clamp$3(.16 + lookDownL * .2 + calBlinkL * .35, .16, .36);
	const blinkFloorR = clamp$3(.16 + lookDownR * .2 + calBlinkR * .35, .16, .36);
	const blinkCeil = .58;
	let adjBlinkL = remapDeadzone(blinkL, blinkFloorL, blinkCeil);
	let adjBlinkR = remapDeadzone(blinkR, blinkFloorR, blinkCeil);
	const syncStrength = 1 - clamp$3((Math.abs(adjBlinkL - adjBlinkR) - .22) / .24, 0, 1);
	if (syncStrength > 0) {
		const minB = Math.min(adjBlinkL, adjBlinkR);
		const maxB = Math.max(adjBlinkL, adjBlinkR);
		const targetBlink = lerp$1(minB, maxB, clamp$3((maxB - .22) / .35, 0, 1));
		adjBlinkL = lerp$1(adjBlinkL, targetBlink, syncStrength);
		adjBlinkR = lerp$1(adjBlinkR, targetBlink, syncStrength);
	}
	const rawEyeOpenL = clamp$3(1 - adjBlinkL * 1.15 * eyeSens + wideL * .34, 0, 1.2);
	const rawEyeOpenR = clamp$3(1 - adjBlinkR * 1.15 * eyeSens + wideR * .34, 0, 1.2);
	const centeredGazeX = input.calibrationGazeX !== void 0 && Number.isFinite(input.calibrationGazeX) ? rawGazeX - input.calibrationGazeX : rawGazeX;
	const centeredGazeY = input.calibrationGazeY !== void 0 && Number.isFinite(input.calibrationGazeY) ? rawGazeY - input.calibrationGazeY : rawGazeY + .36;
	const gazeX = clamp$3(applySoftDeadzone(clamp$3(centeredGazeX * .85 * eyeSens, -1, 1), .24) * gazeXSign, -1, 1);
	const gazeY = clamp$3(applySoftDeadzone(clamp$3(centeredGazeY * .82 * eyeSens, -1, 1), .24), -1, 1);
	return {
		eyeLOpen: input.mirror ? rawEyeOpenR : rawEyeOpenL,
		eyeROpen: input.mirror ? rawEyeOpenL : rawEyeOpenR,
		gazeX,
		gazeY,
		rawGazeX,
		rawGazeY
	};
}
// src/engine/trackingMouth.ts
/**
* Turns face-tracking blendshapes (ARKit names) into the fine mouth, nose and tongue parameters.
* This is input shaping only: a dead zone so a resting face reads as exactly 0, then a gain.
* A phone's depth camera separates these channels cleanly; a webcam guesses them from a flat
* picture, so it gets wider dead zones and is told to ignore what an open or puckered mouth
* leaks into them.
*/
const unit = (v) => Number.isFinite(v) ? v <= 0 ? 0 : v >= 1 ? 1 : v : 0;
/** 0 up to `deadZone`, then rising to 1 at an input of 1 (before `gain`). */
function shaped(raw, deadZone, gain) {
	return raw <= deadZone ? 0 : unit((raw - deadZone) / (1 - deadZone) * gain);
}
/** The stronger of two cues plus a share of the weaker, capped at 1. */
function blended(a, b, share) {
	return Math.min(1, Math.max(a, b) + Math.min(a, b) * share);
}
const shaping = (deadZone, gain) => ({
	deadZone,
	gain
});
const CHANNELS = {
	iphone: {
		press: shaping(.04, 1.25),
		shrug: shaping(.05, 1.22),
		upperUp: shaping(.04, 1.35),
		lowerDown: shaping(.04, 1.3),
		sneer: shaping(.05, 1.35),
		skew: shaping(.06, .32)
	},
	webcam: {
		press: shaping(.16, 1.05),
		shrug: shaping(.18, 1),
		upperUp: shaping(.08, 1.25),
		lowerDown: shaping(.08, 1.2),
		sneer: shaping(.1, 1.22),
		skew: shaping(.12, .32)
	}
};
/** Largest sideways pull a lopsided lip or sneer adds to ParamMouthX. */
const SKEW_LIMIT = .28;
/**
* @param shapes      blendshape values by ARKit name; missing ones count as 0
* @param sensitivity the user's mouth sensitivity (1 = as tracked)
* @param screenRight +1 when the user's screen-right maps to +ParamMouthX, -1 when not mirrored
*/
function fineMouthFromTracking(shapes, source, sensitivity, screenRight) {
	const read = (name) => {
		const v = shapes[name];
		return typeof v === "number" ? unit(v) : 0;
	};
	const mean = (a, b) => (read(a) + read(b)) * .5;
	const sens = Number.isFinite(sensitivity) ? Math.max(0, sensitivity) : 1;
	const ch = CHANNELS[source];
	const webcam = source === "webcam";
	let press = blended(mean("mouthPressLeft", "mouthPressRight"), mean("mouthRollUpper", "mouthRollLower"), .35);
	let shrug = blended(read("mouthShrugLower"), Math.max(read("mouthShrugUpper") * .85, read("jawForward") * .75), .3);
	if (webcam) {
		press *= 1 - Math.min(.65, read("jawOpen") * .85);
		shrug = Math.max(0, shrug - read("mouthPucker") * .25);
	}
	const lopsided = (webcam ? -1 : 1) * ((read("mouthUpperUpLeft") - read("mouthUpperUpRight")) * .65 + (read("noseSneerLeft") - read("noseSneerRight")) * .35);
	const skew = shaped(Math.abs(lopsided), ch.skew.deadZone, ch.skew.gain * sens);
	return {
		mouthPress: shaped(press, ch.press.deadZone, ch.press.gain * sens),
		mouthShrug: shaped(shrug, ch.shrug.deadZone, ch.shrug.gain * sens),
		mouthUpperUp: shaped(mean("mouthUpperUpLeft", "mouthUpperUpRight"), ch.upperUp.deadZone, ch.upperUp.gain * sens),
		mouthLowerDown: shaped(mean("mouthLowerDownLeft", "mouthLowerDownRight"), ch.lowerDown.deadZone, ch.lowerDown.gain * sens),
		noseSneer: shaped(mean("noseSneerLeft", "noseSneerRight"), ch.sneer.deadZone, ch.sneer.gain * sens),
		mouthSkewX: skew === 0 ? 0 : Math.sign(lopsided) * Math.min(SKEW_LIMIT, skew) * screenRight
	};
}
/** Tracked tongue below this is speech, not a tongue stuck out. */
const TONGUE_DEAD_ZONE = .08;
const TONGUE_GAIN = 1.25;
/** ParamMouthTongueOut from the tracked tongueOut blendshape. */
function tongueFromTracking(tongueOut, sensitivity) {
	if (!Number.isFinite(tongueOut) || tongueOut <= TONGUE_DEAD_ZONE) return 0;
	const sens = Number.isFinite(sensitivity) ? Math.max(0, sensitivity) : 1;
	return unit((tongueOut - TONGUE_DEAD_ZONE) / .92 * TONGUE_GAIN * sens) + 0;
}
const tongueScratch = new TongueFrame();
/** The mouth opening to send along with a tongue: one on its way out parts the lips at least a little. */
function mouthOpenWithTongue(mouthOpen, tongue, allowClosedBlep = false) {
	const open = Number.isFinite(mouthOpen) ? unit(mouthOpen) : 0;
	return Math.max(open, tongueScratch.set(tongue, allowClosedBlep).mouthOpenFloor);
}
// src/engine/arkitMouthCheek.ts
const WEBCAM_PROFILE = {
	swappedSides: false,
	jawCalWeight: .5,
	mouthCloseWeight: .45,
	jawDeadzone: .04,
	jawGain: 1.85,
	puckerGain: 1.45,
	funnelGain: 1.55,
	mouthLateralGain: 1.5,
	jawLateralDeadzone: .04,
	jawLateralGain: .65,
	mouthFormBias: 0,
	mouthFormSmileGain: 1.4,
	mouthFormFrownGain: 1.15,
	mouthFormPuckerPenalty: .55,
	stretchDeadzone: .06,
	stretchGain: .32,
	dimpleDeadzone: .12,
	dimpleGain: .16,
	cheekPuffGain: 1.5,
	cheekSmileGain: .72,
	cheekPuffBlushGain: .35,
	cheekSquintBlushGain: .28,
	cheekMax: 1,
	eyeSmileMouthGain: .72,
	eyeSmileEyeSquintGain: .65,
	eyeSmileCheekSquintGain: .18,
	eyeSmileScale: 1,
	eyeSmileMax: 1
};
const IPHONE_PROFILE = {
	swappedSides: true,
	jawCalWeight: .6,
	mouthCloseWeight: .45,
	jawDeadzone: .055,
	jawGain: 1.65,
	puckerGain: 1.35,
	funnelGain: 1.4,
	mouthLateralGain: 1.1,
	jawLateralDeadzone: .02,
	jawLateralGain: .55,
	mouthFormBias: .12,
	mouthFormSmileGain: 1.25,
	mouthFormFrownGain: 1.05,
	mouthFormPuckerPenalty: .5,
	stretchDeadzone: .03,
	stretchGain: .38,
	dimpleDeadzone: .04,
	dimpleGain: .24,
	cheekPuffGain: 1.4,
	cheekSmileGain: .45,
	cheekPuffBlushGain: .35,
	cheekSquintBlushGain: .28,
	cheekMax: .85,
	eyeSmileMouthGain: .45,
	eyeSmileEyeSquintGain: .4,
	eyeSmileCheekSquintGain: .22,
	eyeSmileScale: .85,
	eyeSmileMax: .65
};
function clamp$2(v, lo, hi) {
	return Math.max(lo, Math.min(hi, v));
}
function readShape(bs, key) {
	const v = bs[key];
	return typeof v === "number" && Number.isFinite(v) ? clamp$2(v, 0, 1) : 0;
}
function applyDeadzone$2(value, floor) {
	if (value <= floor) return 0;
	return clamp$2((value - floor) / (1 - floor), 0, 1);
}
function normalizeZero(v) {
	return v === 0 ? 0 : v;
}
/**
* Shared ARKit mouth, jaw, cheek, and eye-smile blendshape mapper for both
* MediaPipe (`webcam`) and VTube Studio iOS (`iphone`) face trackers.
*
* Aligns `mouthClose` closed-smile suppression and bilateral `cheekSquintLeft`/`cheekSquintRight`
* across both sources while wiring `jawLeft`/`jawRight`, `mouthStretchLeft`/`mouthStretchRight`,
* and `mouthDimpleLeft`/`mouthDimpleRight` into existing Live2D mouth/cheek parameters.
*/
function computeArkitMouthCheekParams(input) {
	const cfg = input.profile === "iphone" ? IPHONE_PROFILE : WEBCAM_PROFILE;
	const bs = input.blendShapes;
	const mouthSens = Number.isFinite(input.mouthSensitivity) ? Math.max(0, input.mouthSensitivity) : 1;
	const calJaw = Number.isFinite(input.calibratedJawOpen) ? clamp$2(input.calibratedJawOpen, 0, 1) : 0;
	const screenRightSign = input.mirror ? 1 : -1;
	const rawJaw = readShape(bs, "jawOpen");
	const mouthClose = readShape(bs, "mouthClose");
	const effectiveJaw = Math.max(0, rawJaw - calJaw * cfg.jawCalWeight - mouthClose * cfg.mouthCloseWeight);
	const mouthOpenY = effectiveJaw <= cfg.jawDeadzone ? 0 : clamp$2((effectiveJaw - cfg.jawDeadzone) * cfg.jawGain * mouthSens, 0, 1);
	const smileL = readShape(bs, "mouthSmileLeft");
	const smileR = readShape(bs, "mouthSmileRight");
	const smileAvg = (smileL + smileR) * .5;
	const frownAvg = (readShape(bs, "mouthFrownLeft") + readShape(bs, "mouthFrownRight")) * .5;
	const pucker = clamp$2(readShape(bs, "mouthPucker") * cfg.puckerGain * mouthSens, 0, 1);
	const funnel = clamp$2(readShape(bs, "mouthFunnel") * cfg.funnelGain * mouthSens, 0, 1);
	const stretchAvg = (applyDeadzone$2(readShape(bs, "mouthStretchLeft"), cfg.stretchDeadzone) + applyDeadzone$2(readShape(bs, "mouthStretchRight"), cfg.stretchDeadzone)) * .5;
	const dimpleAvg = (applyDeadzone$2(readShape(bs, "mouthDimpleLeft"), cfg.dimpleDeadzone) + applyDeadzone$2(readShape(bs, "mouthDimpleRight"), cfg.dimpleDeadzone)) * .5;
	const formPositiveGate = 1 - clamp$2(frownAvg * 1.4 + pucker * .6, 0, 1);
	const mouthForm = normalizeZero(clamp$2(cfg.mouthFormBias + smileAvg * cfg.mouthFormSmileGain + (stretchAvg * cfg.stretchGain + dimpleAvg * cfg.dimpleGain) * formPositiveGate - frownAvg * cfg.mouthFormFrownGain - pucker * cfg.mouthFormPuckerPenalty, -1, 1));
	const mouthL = readShape(bs, "mouthLeft");
	const mouthR = readShape(bs, "mouthRight");
	const jawL = applyDeadzone$2(readShape(bs, "jawLeft"), cfg.jawLateralDeadzone);
	const jawR = applyDeadzone$2(readShape(bs, "jawRight"), cfg.jawLateralDeadzone);
	const mouthDelta = cfg.swappedSides ? mouthL - mouthR : mouthR - mouthL;
	const jawDelta = cfg.swappedSides ? jawL - jawR : jawR - jawL;
	const mouthX = normalizeZero(clamp$2((mouthDelta * cfg.mouthLateralGain + jawDelta * cfg.jawLateralGain) * screenRightSign, -1, 1));
	const cheekSquintL = readShape(bs, "cheekSquintLeft");
	const cheekSquintR = readShape(bs, "cheekSquintRight");
	const cheekSquintAvg = (cheekSquintL + cheekSquintR) * .5;
	const cheekPuff = clamp$2(readShape(bs, "cheekPuff") * cfg.cheekPuffGain, 0, 1);
	const cheek = clamp$2(.2 + smileAvg * cfg.cheekSmileGain + cheekPuff * cfg.cheekPuffBlushGain + cheekSquintAvg * cfg.cheekSquintBlushGain, 0, cfg.cheekMax);
	const eyeSquintL = readShape(bs, "eyeSquintLeft");
	const eyeSquintR = readShape(bs, "eyeSquintRight");
	const smileScoreL = clamp$2((smileL * cfg.eyeSmileMouthGain + eyeSquintL * cfg.eyeSmileEyeSquintGain + cheekSquintL * cfg.eyeSmileCheekSquintGain) * cfg.eyeSmileScale, 0, cfg.eyeSmileMax);
	const smileScoreR = clamp$2((smileR * cfg.eyeSmileMouthGain + eyeSquintR * cfg.eyeSmileEyeSquintGain + cheekSquintR * cfg.eyeSmileCheekSquintGain) * cfg.eyeSmileScale, 0, cfg.eyeSmileMax);
	const mapLToEyeL = cfg.swappedSides ? input.mirror : !input.mirror;
	return {
		mouthOpenY,
		mouthForm,
		mouthFunnel: funnel,
		mouthPucker: pucker,
		mouthX,
		cheekPuff,
		cheek,
		eyeLSmile: mapLToEyeL ? smileScoreL : smileScoreR,
		eyeRSmile: mapLToEyeL ? smileScoreR : smileScoreL
	};
}
// src/engine/iphoneTracker.ts
const ZERO_CALIBRATION = {
	yaw: 0,
	pitch: 0,
	roll: 0,
	posX: 0,
	posY: 0,
	posZ: 0,
	jawOpen: 0,
	eyeLeftPitch: 0,
	eyeLeftYaw: 0,
	eyeRightPitch: 0,
	eyeRightYaw: 0,
	bsGazeLX: 0,
	bsGazeLY: 0,
	bsGazeRX: 0,
	bsGazeRY: 0
};
/** VTS iOS eyeball Euler angle (deg) corresponding to full horizontal gaze (+/-1) at eyeSensitivity = 1. */
const IPHONE_EYE_YAW_FULL_DEG = 22;
/** VTS iOS eyeball Euler angle (deg) corresponding to full vertical gaze (+/-1) at eyeSensitivity = 1. */
const IPHONE_EYE_PITCH_FULL_DEG = 18;
/** Linear blink-freeze ramp thresholds (VTS eyeBlink* [0..1]) preventing eyelid-occlusion gaze dips. */
const BLINK_FREEZE_START = .3;
const MAX_EYE_DIVERGENCE_X = .2;
const MAX_EYE_DIFF_Y = .25;
function clamp$1(v, lo, hi) {
	if (!Number.isFinite(v)) return lo <= 0 && hi >= 0 ? 0 : lo;
	const clamped = Math.max(lo, Math.min(hi, v));
	return clamped === 0 ? 0 : clamped;
}
const iphoneRuntimeStates = /* @__PURE__ */ new WeakMap();
function getIphoneRuntimeState(tracker) {
	let state = iphoneRuntimeStates.get(tracker);
	if (!state) {
		state = {
			probeSeq: 0,
			statusSeq: null,
			needsReprobeOnOpen: false
		};
		iphoneRuntimeStates.set(tracker, state);
	}
	return state;
}
function acceptStatusSeq(state, status) {
	if (typeof status.statusSeq !== "number" || !Number.isFinite(status.statusSeq)) return true;
	if (state.statusSeq !== null && status.statusSeq < state.statusSeq) return false;
	state.statusSeq = status.statusSeq;
	return true;
}
function lerp(a, b, t) {
	return a + (b - a) * t;
}
function finiteOrZero(v) {
	return typeof v === "number" && Number.isFinite(v) ? v : 0;
}
function computeBlendshapeEyeGaze(bs) {
	return {
		lx: (finiteOrZero(bs.eyeLookOutLeft) - finiteOrZero(bs.eyeLookInLeft)) * 1.8,
		ly: (finiteOrZero(bs.eyeLookUpLeft) - finiteOrZero(bs.eyeLookDownLeft)) * 1.25,
		rx: (finiteOrZero(bs.eyeLookInRight) - finiteOrZero(bs.eyeLookOutRight)) * 1.8,
		ry: (finiteOrZero(bs.eyeLookUpRight) - finiteOrZero(bs.eyeLookDownRight)) * 1.25
	};
}
/**
* Detects whether a VTS iOS 3D eyeball rotation vector carries a live non-zero pitch/yaw signal
* (distinguishing real TrueDepth `EyeLeft`/`EyeRight` payloads from zero-filled or roll-only packets).
*/
function hasNonZeroEyeVector(eye) {
	if (!eye) return false;
	return Math.abs(finiteOrZero(eye.x)) > 1e-4 || Math.abs(finiteOrZero(eye.y)) > 1e-4;
}
function applyDeadzone$1(delta, dz) {
	if (!Number.isFinite(delta)) return 0;
	const abs = Math.abs(delta);
	if (abs <= dz) return 0;
	return Math.sign(delta) * (abs - dz);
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
function mapIphoneBodyPosition(raw, calibration, headSensitivity, mirror) {
	const cx = Number.isFinite(calibration.posX) ? calibration.posX : 0;
	const cy = Number.isFinite(calibration.posY) ? calibration.posY : 0;
	const cz = Number.isFinite(calibration.posZ) ? calibration.posZ : 0;
	const rx = Number.isFinite(raw.x) ? raw.x : cx;
	const ry = Number.isFinite(raw.y) ? raw.y : cy;
	const rz = Number.isFinite(raw.z) ? raw.z : cz;
	const mirrorSign = mirror ? -1 : 1;
	const sensGain = .55 + .45 * (Number.isFinite(headSensitivity) ? clamp$1(headSensitivity, .25, 2.5) : 1);
	const dx = applyDeadzone$1((rx - cx) * mirrorSign, .25);
	const dy = applyDeadzone$1(ry - cy, .25);
	const dz = applyDeadzone$1(-(rz - cz), .25);
	return {
		posX: clamp$1(Math.tanh(dx / 6 * sensGain), -1, 1),
		posY: clamp$1(Math.tanh(dy / 5 * sensGain), -1, 1),
		posZ: clamp$1(Math.tanh(dz / 5 * sensGain), -1, 1)
	};
}
/**
* Wraps an angular difference (in degrees) into [-180, 180) so crossing 0/360 deg
* or +/-180 deg never introduces discontinuous jumps.
*/
function wrapAngleDeltaDeg(deg) {
	if (!Number.isFinite(deg)) return 0;
	const wrapped = ((deg + 180) % 360 + 360) % 360 - 180;
	return wrapped === 0 ? 0 : wrapped;
}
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
function mapIphoneHeadAngles(raw, calibration, headSensitivity, mirror) {
	const mirrorSign = mirror ? -1 : 1;
	const screenRightSign = mirror ? 1 : -1;
	return {
		yawDeg: clamp$1(wrapAngleDeltaDeg(raw.yaw - calibration.yaw) * 1.05 * headSensitivity * screenRightSign, -30, 30),
		pitchDeg: clamp$1(-wrapAngleDeltaDeg(raw.pitch - calibration.pitch) * 1.05 * headSensitivity, -30, 30),
		rollDeg: clamp$1(wrapAngleDeltaDeg(raw.roll - calibration.roll) * 1 * headSensitivity * mirrorSign, -30, 30)
	};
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
function mapIphoneEyeGaze(input) {
	const { eyeLeft, eyeRight, use3DEye, blendShapes: bs, calibration, eyeSensitivity, mirror, lastOpenVtsL, lastOpenVtsR } = input;
	const safeEyeSens = Number.isFinite(eyeSensitivity) ? Math.max(0, eyeSensitivity) : 1;
	let rawLX;
	let rawLY;
	let rawRX;
	let rawRY;
	if (use3DEye) {
		rawLX = wrapAngleDeltaDeg(finiteOrZero(eyeLeft?.y) - finiteOrZero(calibration.eyeLeftYaw)) / IPHONE_EYE_YAW_FULL_DEG * safeEyeSens;
		rawLY = -wrapAngleDeltaDeg(finiteOrZero(eyeLeft?.x) - finiteOrZero(calibration.eyeLeftPitch)) / IPHONE_EYE_PITCH_FULL_DEG * safeEyeSens;
		rawRX = wrapAngleDeltaDeg(finiteOrZero(eyeRight?.y) - finiteOrZero(calibration.eyeRightYaw)) / IPHONE_EYE_YAW_FULL_DEG * safeEyeSens;
		rawRY = -wrapAngleDeltaDeg(finiteOrZero(eyeRight?.x) - finiteOrZero(calibration.eyeRightPitch)) / IPHONE_EYE_PITCH_FULL_DEG * safeEyeSens;
	} else {
		const bsGaze = computeBlendshapeEyeGaze(bs);
		rawLX = (bsGaze.lx - finiteOrZero(calibration.bsGazeLX)) * safeEyeSens;
		rawLY = (bsGaze.ly - finiteOrZero(calibration.bsGazeLY)) * safeEyeSens;
		rawRX = (bsGaze.rx - finiteOrZero(calibration.bsGazeRX)) * safeEyeSens;
		rawRY = (bsGaze.ry - finiteOrZero(calibration.bsGazeRY)) * safeEyeSens;
	}
	const vtsLiveL = {
		x: clamp$1(rawLX, -1, 1),
		y: clamp$1(rawLY, -1, 1)
	};
	const vtsLiveR = {
		x: clamp$1(rawRX, -1, 1),
		y: clamp$1(rawRY, -1, 1)
	};
	const vtsBlinkL = finiteOrZero(bs.eyeBlinkLeft);
	const vtsBlinkR = finiteOrZero(bs.eyeBlinkRight);
	const freezeL = clamp$1((vtsBlinkL - BLINK_FREEZE_START) / .25000000000000006, 0, 1);
	const freezeR = clamp$1((vtsBlinkR - BLINK_FREEZE_START) / .25000000000000006, 0, 1);
	let gatedLX = vtsLiveL.x;
	let gatedLY = vtsLiveL.y;
	let gatedRX = vtsLiveR.x;
	let gatedRY = vtsLiveR.y;
	if (freezeL > 0 && freezeR > 0) {
		const holdLX = lastOpenVtsL ? clamp$1(lastOpenVtsL.x, -1, 1) : vtsLiveL.x;
		const holdLY = lastOpenVtsL ? clamp$1(lastOpenVtsL.y, -1, 1) : vtsLiveL.y;
		const holdRX = lastOpenVtsR ? clamp$1(lastOpenVtsR.x, -1, 1) : vtsLiveR.x;
		const holdRY = lastOpenVtsR ? clamp$1(lastOpenVtsR.y, -1, 1) : vtsLiveR.y;
		gatedLX = lerp(vtsLiveL.x, holdLX, freezeL);
		gatedLY = lerp(vtsLiveL.y, holdLY, freezeL);
		gatedRX = lerp(vtsLiveR.x, holdRX, freezeR);
		gatedRY = lerp(vtsLiveR.y, holdRY, freezeR);
	} else if (freezeL > 0) {
		gatedLX = lerp(vtsLiveL.x, vtsLiveR.x, freezeL);
		gatedLY = lerp(vtsLiveL.y, vtsLiveR.y, freezeL);
	} else if (freezeR > 0) {
		gatedRX = lerp(vtsLiveR.x, vtsLiveL.x, freezeR);
		gatedRY = lerp(vtsLiveR.y, vtsLiveL.y, freezeR);
	}
	const screenRightSign = mirror ? 1 : -1;
	const avatarLX = (mirror ? gatedLX : gatedRX) * screenRightSign;
	const avatarLY = mirror ? gatedLY : gatedRY;
	const avatarRX = (mirror ? gatedRX : gatedLX) * screenRightSign;
	const avatarRY = mirror ? gatedRY : gatedLY;
	return {
		gazeX: clamp$1((avatarLX + avatarRX) * .5, -1, 1),
		gazeY: clamp$1((avatarLY + avatarRY) * .5, -1, 1),
		diffX: clamp$1((avatarLX - avatarRX) * .5, -.5, MAX_EYE_DIVERGENCE_X),
		diffY: clamp$1((avatarLY - avatarRY) * .5, -.25, MAX_EYE_DIFF_Y),
		vtsLiveL,
		vtsLiveR,
		freezeL,
		freezeR
	};
}
/**
* Direct Apple ARKit 52 face tracker consuming 60-FPS UDP packets from the
* VTube Studio iOS app via the local Vite UDP-to-SSE bridge.
*/
var IPhoneVtsTracker = class {
	es = null;
	streamCallbacks = null;
	latestPacket = null;
	lastPacketMs = 0;
	lastStepMs = performance.now();
	lastHotkey = -1;
	lastHotkeyMs = 0;
	bridgeAvailable = false;
	requestSeq = 0;
	pendingDisconnects = 0;
	latestDisconnectSeq = 0;
	calibration = { ...ZERO_CALIBRATION };
	lastRawPose = { ...ZERO_CALIBRATION };
	has3DEyeSignal = false;
	lastOpenVtsL = null;
	lastOpenVtsR = null;
	filters = /* @__PURE__ */ new Map();
	smoothed = {};
	hasPoseSample = false;
	status = {
		connected: false,
		receiving: false,
		iphoneIp: "",
		iphonePort: 21412,
		listenPort: 11125,
		pps: 0,
		pcIps: [],
		lastError: null
	};
	resetEyeTrackingState() {
		this.has3DEyeSignal = false;
		this.lastOpenVtsL = null;
		this.lastOpenVtsR = null;
	}
	/**
	* Probes whether the local Vite UDP bridge middleware is active.
	* Returns null silently on static-only hosts (e.g. Cloudflare Workers).
	*/
	async probeBridge() {
		if (typeof window === "undefined" || typeof fetch === "undefined") return null;
		const state = getIphoneRuntimeState(this);
		const seq = this.requestSeq;
		const probeSeq = ++state.probeSeq;
		try {
			const res = await fetch("/api/iphone/status", { cache: "no-store" });
			const contentType = res.headers.get("content-type") || "";
			if (!res.ok || !contentType.includes("application/json")) {
				if (seq === this.requestSeq && probeSeq === state.probeSeq) this.bridgeAvailable = false;
				return null;
			}
			const data = await res.json();
			if (typeof data.connected !== "boolean") {
				if (seq === this.requestSeq && probeSeq === state.probeSeq) this.bridgeAvailable = false;
				return null;
			}
			if (seq !== this.requestSeq || probeSeq !== state.probeSeq) return this.status;
			this.bridgeAvailable = true;
			if (this.pendingDisconnects > 0 && this.latestDisconnectSeq === this.requestSeq && data.connected) return this.status;
			if (!acceptStatusSeq(state, data)) return this.status;
			this.status = data;
			if (!data.connected) this.resetLiveState();
			return data;
		} catch {
			if (seq === this.requestSeq && probeSeq === state.probeSeq) this.bridgeAvailable = false;
			return null;
		}
	}
	isBridgeAvailable() {
		return this.bridgeAvailable;
	}
	subscribe(callbacks) {
		this.unsubscribe();
		this.streamCallbacks = callbacks;
		if (typeof window === "undefined" || typeof EventSource === "undefined") return;
		const state = getIphoneRuntimeState(this);
		const es = new EventSource("/api/iphone/stream");
		this.es = es;
		es.addEventListener("open", () => {
			if (this.es !== es || !state.needsReprobeOnOpen) return;
			state.needsReprobeOnOpen = false;
			this.probeBridge().then((st) => {
				if (st && this.es === es) callbacks.onStatus?.(st);
			});
		});
		es.addEventListener("status", (ev) => {
			if (this.es !== es) return;
			try {
				const parsed = JSON.parse(ev.data);
				this.bridgeAvailable = true;
				if (this.pendingDisconnects > 0 && this.latestDisconnectSeq === this.requestSeq && parsed.connected) return;
				if (!acceptStatusSeq(state, parsed)) return;
				state.probeSeq += 1;
				this.status = parsed;
				if (!parsed.connected) this.resetLiveState();
				callbacks.onStatus?.(parsed);
			} catch {}
		});
		es.addEventListener("control", (ev) => {
			if (this.es !== es) return;
			try {
				const parsed = JSON.parse(ev.data);
				callbacks.onControl?.(parsed);
			} catch {}
		});
		es.addEventListener("tracking", (ev) => {
			if (this.es !== es || !this.status.connected) return;
			try {
				const pkt = JSON.parse(ev.data);
				this.latestPacket = pkt;
				this.lastPacketMs = performance.now();
				if (!this.status.receiving) this.status = {
					...this.status,
					receiving: true
				};
				if (pkt.hotkey >= 1 && pkt.hotkey <= 8) {
					const now = performance.now();
					if (pkt.hotkey !== this.lastHotkey || now - this.lastHotkeyMs > 450) {
						this.lastHotkey = pkt.hotkey;
						this.lastHotkeyMs = now;
						callbacks.onHotkey?.(pkt.hotkey);
					}
				} else if (pkt.hotkey === -1) this.lastHotkey = -1;
			} catch {}
		});
		es.addEventListener("error", () => {
			if (this.es !== es) return;
			state.probeSeq += 1;
			state.needsReprobeOnOpen = true;
			const wasActive = this.status.connected || this.status.receiving || this.status.pps !== 0 || this.status.lastError !== null || this.latestPacket !== null;
			this.resetLiveState();
			if (es.readyState === 2) {
				state.statusSeq = null;
				this.bridgeAvailable = false;
			}
			if (wasActive) {
				this.status = {
					...this.status,
					connected: false,
					receiving: false,
					pps: 0,
					lastError: null
				};
				callbacks.onStatus?.(this.status);
			}
		});
	}
	resetLiveState() {
		this.resetEyeTrackingState();
		this.latestPacket = null;
		this.lastPacketMs = 0;
		this.lastHotkey = -1;
		this.filters.clear();
		this.smoothed = {};
		this.hasPoseSample = false;
		this.lastRawPose = { ...this.calibration };
	}
	unsubscribe() {
		const state = getIphoneRuntimeState(this);
		this.requestSeq += 1;
		state.probeSeq += 1;
		state.statusSeq = null;
		state.needsReprobeOnOpen = false;
		this.streamCallbacks = null;
		if (this.es) {
			this.es.close();
			this.es = null;
		}
		this.status = {
			...this.status,
			connected: false,
			receiving: false,
			pps: 0
		};
		this.resetLiveState();
	}
	async connectPhone(ip, port = 21412) {
		const state = getIphoneRuntimeState(this);
		const seq = ++this.requestSeq;
		state.probeSeq += 1;
		const res = await fetch("/api/iphone/connect", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				ip: ip.trim(),
				port
			})
		});
		if (!(res.headers.get("content-type") || "").includes("application/json")) {
			if (seq !== this.requestSeq) return this.status;
			throw new Error("BRIDGE_UNAVAILABLE");
		}
		const data = await res.json();
		if (!res.ok || !data.ok || !data.status) {
			if (seq !== this.requestSeq) return this.status;
			throw new Error(data.error || "CONNECT_FAILED");
		}
		if (seq !== this.requestSeq) return this.status;
		const incomingSeq = data.status.statusSeq;
		if (typeof incomingSeq === "number" && Number.isFinite(incomingSeq) && state.statusSeq !== null && incomingSeq < state.statusSeq) return this.status;
		if (this.streamCallbacks && (!this.es || this.es.readyState === 2)) {
			this.subscribe(this.streamCallbacks);
			state.needsReprobeOnOpen = true;
		}
		acceptStatusSeq(state, data.status);
		state.probeSeq += 1;
		this.resetLiveState();
		this.bridgeAvailable = true;
		this.status = data.status;
		return data.status;
	}
	async disconnectPhone() {
		const state = getIphoneRuntimeState(this);
		const seq = ++this.requestSeq;
		state.probeSeq += 1;
		const disconnectedStatus = {
			...this.status,
			connected: false,
			receiving: false,
			pps: 0,
			lastError: null
		};
		this.latestDisconnectSeq = seq;
		this.pendingDisconnects++;
		this.resetLiveState();
		this.status = disconnectedStatus;
		try {
			const res = await fetch("/api/iphone/disconnect", { method: "POST" });
			const contentType = res.headers.get("content-type") || "";
			if (res.ok && contentType.includes("application/json")) {
				const data = await res.json();
				if (seq === this.requestSeq && data.ok && data.status) {
					if (acceptStatusSeq(state, data.status)) {
						state.probeSeq += 1;
						this.resetLiveState();
						this.status = {
							...data.status,
							connected: false,
							receiving: false,
							pps: 0
						};
					}
				}
			}
		} catch {
			if (seq === this.requestSeq) this.bridgeAvailable = false;
		} finally {
			this.pendingDisconnects--;
		}
		return this.status;
	}
	async pushControl(patch) {
		if (!this.bridgeAvailable) return;
		try {
			await fetch("/api/iphone/control", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(patch)
			});
		} catch {}
	}
	calibrateNeutral() {
		if (!this.hasPoseSample) return;
		this.calibration = { ...this.lastRawPose };
		this.lastOpenVtsL = {
			x: 0,
			y: 0
		};
		this.lastOpenVtsR = {
			x: 0,
			y: 0
		};
	}
	isReceiving() {
		return this.status.connected && this.latestPacket !== null && performance.now() - this.lastPacketMs < 1500;
	}
	getStatus() {
		return this.status;
	}
	step(config) {
		const now = performance.now();
		const fresh = this.status.connected && this.latestPacket !== null && now - this.lastPacketMs < 1500;
		const active = this.status.connected;
		if (!fresh || !this.latestPacket || !this.latestPacket.faceFound) return {
			params: null,
			telemetry: {
				active,
				fps: fresh ? this.status.pps || this.latestPacket?.pps || 60 : 0,
				faceDetected: false,
				confidence: 0,
				headYaw: 0,
				headPitch: 0,
				headRoll: 0,
				jawOpen: 0,
				eyeBlinkL: 0,
				eyeBlinkR: 0,
				error: this.status.lastError ?? void 0
			}
		};
		const dt = Math.min(Math.max((now - this.lastStepMs) / 1e3, .004), .1);
		this.lastStepMs = now;
		const pkt = this.latestPacket;
		const bs = pkt.blendShapes;
		const rawYaw = Number.isFinite(pkt.rotation?.x) ? pkt.rotation.x : this.lastRawPose.yaw;
		const rawPitch = Number.isFinite(pkt.rotation?.y) ? pkt.rotation.y : this.lastRawPose.pitch;
		const rawRoll = Number.isFinite(pkt.rotation?.z) ? pkt.rotation.z : this.lastRawPose.roll;
		const rawPosX = Number.isFinite(pkt.position?.x) ? pkt.position.x : this.lastRawPose.posX;
		const rawPosY = Number.isFinite(pkt.position?.y) ? pkt.position.y : this.lastRawPose.posY;
		const rawPosZ = Number.isFinite(pkt.position?.z) ? pkt.position.z : this.lastRawPose.posZ;
		const rawJaw = Number.isFinite(bs.jawOpen) ? bs.jawOpen : 0;
		if (hasNonZeroEyeVector(pkt.eyeLeft) || hasNonZeroEyeVector(pkt.eyeRight)) this.has3DEyeSignal = true;
		this.hasPoseSample = true;
		const mirrorSign = config.mirror ? -1 : 1;
		const screenRightSign = config.mirror ? 1 : -1;
		const headSens = config.headSensitivity;
		const eyeSens = config.eyeSensitivity;
		const mouthSens = config.mouthSensitivity;
		const eyeGaze = mapIphoneEyeGaze({
			eyeLeft: pkt.eyeLeft,
			eyeRight: pkt.eyeRight,
			use3DEye: this.has3DEyeSignal,
			blendShapes: bs,
			calibration: this.calibration,
			eyeSensitivity: eyeSens,
			mirror: config.mirror,
			lastOpenVtsL: this.lastOpenVtsL,
			lastOpenVtsR: this.lastOpenVtsR
		});
		if (eyeGaze.freezeL === 0) this.lastOpenVtsL = eyeGaze.vtsLiveL;
		else if (eyeGaze.freezeL >= 1 && eyeGaze.freezeR === 0) this.lastOpenVtsL = eyeGaze.vtsLiveR;
		if (eyeGaze.freezeR === 0) this.lastOpenVtsR = eyeGaze.vtsLiveR;
		else if (eyeGaze.freezeR >= 1 && eyeGaze.freezeL === 0) this.lastOpenVtsR = eyeGaze.vtsLiveL;
		const rawBsGaze = computeBlendshapeEyeGaze(bs);
		const prevPose = this.lastRawPose;
		this.lastRawPose = {
			yaw: rawYaw,
			pitch: rawPitch,
			roll: rawRoll,
			posX: rawPosX,
			posY: rawPosY,
			posZ: rawPosZ,
			jawOpen: rawJaw,
			eyeLeftPitch: eyeGaze.freezeL === 0 ? finiteOrZero(pkt.eyeLeft?.x) : prevPose.eyeLeftPitch,
			eyeLeftYaw: eyeGaze.freezeL === 0 ? finiteOrZero(pkt.eyeLeft?.y) : prevPose.eyeLeftYaw,
			eyeRightPitch: eyeGaze.freezeR === 0 ? finiteOrZero(pkt.eyeRight?.x) : prevPose.eyeRightPitch,
			eyeRightYaw: eyeGaze.freezeR === 0 ? finiteOrZero(pkt.eyeRight?.y) : prevPose.eyeRightYaw,
			bsGazeLX: eyeGaze.freezeL === 0 ? rawBsGaze.lx : prevPose.bsGazeLX,
			bsGazeLY: eyeGaze.freezeL === 0 ? rawBsGaze.ly : prevPose.bsGazeLY,
			bsGazeRX: eyeGaze.freezeR === 0 ? rawBsGaze.rx : prevPose.bsGazeRX,
			bsGazeRY: eyeGaze.freezeR === 0 ? rawBsGaze.ry : prevPose.bsGazeRY
		};
		const { yawDeg, pitchDeg, rollDeg } = mapIphoneHeadAngles({
			yaw: rawYaw,
			pitch: rawPitch,
			roll: rawRoll
		}, this.calibration, headSens, config.mirror);
		const { posX: bodyPosX, posY: bodyPosY, posZ: bodyPosZ } = mapIphoneBodyPosition({
			x: rawPosX,
			y: rawPosY,
			z: rawPosZ
		}, this.calibration, headSens, config.mirror);
		const posLeanX = clamp$1((rawPosX - this.calibration.posX) * .9 * mirrorSign, -8, 8);
		const vtsBlinkL = bs.eyeBlinkLeft ?? 0;
		const vtsBlinkR = bs.eyeBlinkRight ?? 0;
		const wideL = bs.eyeWideLeft ?? 0;
		const wideR = bs.eyeWideRight ?? 0;
		const rawEyeOpenL = clamp$1(1 - vtsBlinkL * 1.28 * eyeSens + wideL * .24, 0, 1.15);
		const rawEyeOpenR = clamp$1(1 - vtsBlinkR * 1.28 * eyeSens + wideR * .24, 0, 1.15);
		const mappedEyeLOpen = config.mirror ? rawEyeOpenL : rawEyeOpenR;
		const mappedEyeROpen = config.mirror ? rawEyeOpenR : rawEyeOpenL;
		const browUpInner = bs.browInnerUp ?? 0;
		const browUpL = bs.browOuterUpLeft ?? 0;
		const browUpR = bs.browOuterUpRight ?? 0;
		const browDownL = bs.browDownLeft ?? 0;
		const browDownR = bs.browDownRight ?? 0;
		const rawBrowLY = clamp$1((browUpL * .65 + browUpInner * .45 - browDownL * 1.05) * 1.15, -1, 1);
		const rawBrowRY = clamp$1((browUpR * .65 + browUpInner * .45 - browDownR * 1.05) * 1.15, -1, 1);
		const rawBrowLAngle = clamp$1((browUpInner - browDownL) * .8, -1, 1);
		const rawBrowRAngle = clamp$1((browUpInner - browDownR) * .8, -1, 1);
		const rawBrowLForm = clamp$1((browUpL + browUpInner * .45 - browDownL) * .75, -1, 1);
		const rawBrowRForm = clamp$1((browUpR + browUpInner * .45 - browDownR) * .75, -1, 1);
		const mouthCheek = computeArkitMouthCheekParams({
			profile: "iphone",
			blendShapes: bs,
			calibratedJawOpen: this.calibration.jawOpen,
			mouthSensitivity: mouthSens,
			mirror: config.mirror
		});
		const tongueOut = tongueFromTracking(bs.tongueOut ?? 0, mouthSens);
		const mouthOpenY = mouthCheek.mouthOpenY;
		const fineMouth = fineMouthFromTracking(bs, "iphone", mouthSens, screenRightSign);
		const target = {
			ParamAngleX: yawDeg,
			ParamAngleY: pitchDeg,
			ParamAngleZ: rollDeg,
			ParamBodyAngleX: clamp$1(yawDeg * .38 + posLeanX * .5, -15, 15),
			ParamBodyAngleY: clamp$1(pitchDeg * .24, -10, 10),
			ParamBodyAngleZ: clamp$1(rollDeg * .44 + posLeanX * .35, -12, 12),
			ParamBodyPosX: bodyPosX,
			ParamBodyPosY: bodyPosY,
			ParamBodyPosZ: bodyPosZ,
			ParamEyeLOpen: mappedEyeLOpen,
			ParamEyeROpen: mappedEyeROpen,
			ParamEyeLSmile: mouthCheek.eyeLSmile,
			ParamEyeRSmile: mouthCheek.eyeRSmile,
			ParamEyeBallX: eyeGaze.gazeX,
			ParamEyeBallY: eyeGaze.gazeY,
			ParamEyeBallDiffX: eyeGaze.diffX,
			ParamEyeBallDiffY: eyeGaze.diffY,
			ParamBrowLY: config.mirror ? rawBrowLY : rawBrowRY,
			ParamBrowRY: config.mirror ? rawBrowRY : rawBrowLY,
			ParamBrowLAngle: config.mirror ? rawBrowLAngle : rawBrowRAngle,
			ParamBrowRAngle: config.mirror ? rawBrowRAngle : rawBrowLAngle,
			ParamBrowLForm: config.mirror ? rawBrowLForm : rawBrowRForm,
			ParamBrowRForm: config.mirror ? rawBrowRForm : rawBrowLForm,
			ParamMouthOpenY: mouthOpenY,
			ParamMouthForm: mouthCheek.mouthForm,
			ParamMouthFunnel: mouthCheek.mouthFunnel,
			ParamMouthPucker: mouthCheek.mouthPucker,
			ParamMouthX: clamp$1(mouthCheek.mouthX + fineMouth.mouthSkewX, -1, 1),
			ParamCheekPuff: mouthCheek.cheekPuff,
			ParamCheek: mouthCheek.cheek,
			ParamMouthTongueOut: tongueOut,
			ParamMouthPress: fineMouth.mouthPress,
			ParamMouthShrug: fineMouth.mouthShrug,
			ParamMouthUpperUp: fineMouth.mouthUpperUp,
			ParamMouthLowerDown: fineMouth.mouthLowerDown,
			ParamNoseSneer: fineMouth.noseSneer
		};
		const smoothing = clamp$1(Number.isFinite(config.smoothing) ? config.smoothing : .35, 0, 1);
		const baseMinCutoff = .85 + (1 - smoothing) * 4.2;
		const baseBeta = .03 + (1 - smoothing) * .16;
		for (const key of Object.keys(target)) {
			const val = target[key];
			let f = this.filters.get(key);
			const isSnappy = !(key === "ParamEyeBallDiffX" || key === "ParamEyeBallDiffY") && (key.includes("Eye") || key.includes("Mouth"));
			const isPos = key.startsWith("ParamBodyPos");
			const minC = isSnappy ? baseMinCutoff * 1.75 : isPos ? baseMinCutoff * .78 : baseMinCutoff;
			const beta = isSnappy ? baseBeta * 1.9 : isPos ? baseBeta * .72 : baseBeta;
			if (!f) {
				f = new OneEuroFilter(minC, beta);
				this.filters.set(key, f);
			} else f.setParams(minC, beta);
			this.smoothed[key] = f.filter(val, dt);
		}
		return {
			params: this.smoothed,
			telemetry: {
				active: true,
				fps: this.status.pps || pkt.pps || 60,
				faceDetected: true,
				confidence: .99,
				headYaw: yawDeg,
				headPitch: pitchDeg,
				headRoll: rollDeg,
				jawOpen: mouthOpenY,
				eyeBlinkL: clamp$1(vtsBlinkR, 0, 1),
				eyeBlinkR: clamp$1(vtsBlinkL, 0, 1)
			}
		};
	}
};
// src/engine/webcamFramePacing.ts
const WEBCAM_FPS_LIMIT_OPTIONS = [
	0,
	30,
	60
];
function normalizeWebcamFpsLimit(value) {
	return value === 30 || value === 60 ? value : 0;
}
function createWebcamFramePacer() {
	return {
		limitFps: 0,
		creditMs: 0,
		lastAtMs: -1
	};
}
/**
* Decides whether the current animation tick should run while a local webcam
* FPS cap is active. Uses a credit accumulator so high-refresh displays
* (120/144Hz) average to the selected cap while a 60Hz display keeps every
* frame instead of losing half of them to timestamp rounding.
*/
function shouldPaceWebcamFrame(pacer, nowMs, rawLimit) {
	if (!Number.isFinite(nowMs)) return false;
	const limit = normalizeWebcamFpsLimit(rawLimit);
	if (limit === 0) {
		pacer.limitFps = 0;
		pacer.creditMs = 0;
		pacer.lastAtMs = -1;
		return true;
	}
	const intervalMs = 1e3 / limit;
	if (pacer.limitFps !== limit || pacer.lastAtMs < 0 || nowMs < pacer.lastAtMs) {
		pacer.limitFps = limit;
		pacer.creditMs = 0;
		pacer.lastAtMs = nowMs;
		return true;
	}
	const elapsedMs = Math.min(Math.max(nowMs - pacer.lastAtMs, 0), intervalMs);
	pacer.lastAtMs = nowMs;
	pacer.creditMs += elapsedMs;
	if (pacer.creditMs + .5 < intervalMs) return false;
	pacer.creditMs = Math.min(pacer.creditMs - intervalMs, intervalMs);
	return true;
}
// src/engine/faceTracker.ts
const WASM_LOCAL = "./mediapipe/wasm";
const MODEL_LOCAL = "./mediapipe/face_landmarker.task";
const DEFAULT_MEDIAPIPE_WASM_PATH = WASM_LOCAL;
const DEFAULT_MEDIAPIPE_MODEL_PATH = MODEL_LOCAL;
const DEFAULT_WEBCAM_DEPTH_Z = -40;
function clamp(v, lo, hi) {
	if (!Number.isFinite(v)) return lo <= 0 && hi >= 0 ? 0 : lo;
	const clamped = Math.max(lo, Math.min(hi, v));
	return clamped === 0 ? 0 : clamped;
}
const faceTrackerRuntimeStates = /* @__PURE__ */ new WeakMap();
function getFaceTrackerRuntimeState(tracker) {
	let state = faceTrackerRuntimeStates.get(tracker);
	if (!state) {
		state = {
			attachSeq: 0,
			rvfcToken: 0,
			captureFpsLimit: 0,
			requestedCaptureFps: null,
			applyFpsToken: 0,
			applyingCaptureFpsStream: null,
			applyingCaptureFpsPromise: null,
			cameraFps: 0,
			cameraFpsFrames: 0,
			cameraFpsSince: -1,
			lastCameraFrameAt: -1,
			poseAspect: 0,
			shown: {},
			blendFrom: {},
			blendStartMs: 0,
			blendMs: 0,
			detectionGapMs: 0,
			lastCallMs: 0
		};
		faceTrackerRuntimeStates.set(tracker, state);
	}
	return state;
}
/** Camera rate to ask for: only a 30 FPS cap keeps the camera at 30, 60 and unlimited ask for 60. */
function captureFpsFor(limit) {
	return limit === 30 ? 30 : 60;
}
function createCameraConstraints(captureFps) {
	const constraints = {
		width: { ideal: 640 },
		height: { ideal: 480 },
		facingMode: "user",
		frameRate: { ideal: captureFps }
	};
	if (captureFps > 30) constraints.advanced = [{
		width: {
			min: 640,
			max: 1920
		},
		height: {
			min: 480,
			max: 1080
		},
		frameRate: { min: 50 }
	}];
	return constraints;
}
function resetCameraFps(state) {
	state.cameraFps = 0;
	state.cameraFpsFrames = 0;
	state.cameraFpsSince = -1;
	state.lastCameraFrameAt = -1;
}
function measureCameraFps(state, now, frames) {
	state.lastCameraFrameAt = performance.now();
	const elapsed = now - state.cameraFpsSince;
	const counted = frames - state.cameraFpsFrames;
	if (state.cameraFpsSince >= 0 && elapsed >= 0 && elapsed < 1e3 && counted >= 0) return;
	if (state.cameraFpsSince >= 0 && elapsed >= 1e3 && elapsed <= 2e3 && counted > 0) state.cameraFps = Math.round(counted * 1e3 / elapsed);
	state.cameraFpsSince = now;
	state.cameraFpsFrames = frames;
}
/** Longest gap between detections that is still filled in; a longer one would only add delay. */
const MAX_BLEND_MS = 100;
/**
* Starts moving the shown parameters to a new detection, over the average time between detections:
* the last gap alone is uneven, and ending early would hold the head still for a frame. A host
* that draws no frame between two detections gets each one at once, with no added delay.
*/
function startBlend(state, previousDetectionMs, previousCallMs, now) {
	const gap = Math.min(now - previousDetectionMs, MAX_BLEND_MS);
	state.detectionGapMs = state.detectionGapMs ? state.detectionGapMs + (gap - state.detectionGapMs) * .2 : gap;
	state.blendFrom = { ...state.shown };
	state.blendStartMs = previousCallMs;
	state.blendMs = previousCallMs > previousDetectionMs ? state.detectionGapMs : 0;
}
function stepBlend(state, target, now) {
	const progress = state.blendMs > 0 ? clamp((now - state.blendStartMs) / state.blendMs, 0, 1) : 1;
	for (const key of Object.keys(target)) {
		const to = target[key];
		const from = state.blendFrom[key] ?? to;
		state.shown[key] = progress === 1 ? to : from + (to - from) * progress;
	}
	return state.shown;
}
function createIdleTelemetry(active, fps, cameraFps) {
	return {
		active,
		fps,
		...cameraFps === void 0 ? {} : { cameraFps },
		faceDetected: false,
		confidence: 0,
		headYaw: 0,
		headPitch: 0,
		headRoll: 0,
		jawOpen: 0,
		eyeBlinkL: 0,
		eyeBlinkR: 0
	};
}
/**
* Checks whether an HTMLVideoElement has decoded a non-empty frame that can be
* safely passed to MediaPipe `detectForVideo()`.
*/
function isVideoFrameReady(video) {
	if (!video || video.readyState < 2) return false;
	return Number.isFinite(video.videoWidth) && Number.isFinite(video.videoHeight) && video.videoWidth > 0 && video.videoHeight > 0;
}
/**
* Computes a strictly increasing non-negative integer millisecond timestamp for
* MediaPipe VIDEO-mode `detectForVideo()`, protecting against coarse clocks
* (Firefox/Safari 1-2ms quantization) and reused landmarker instances across restarts.
*/
function computeMonotonicVideoTimestampMs(nowMs, lastTimestampMs) {
	const raw = Number.isFinite(nowMs) ? Math.floor(nowMs) : 0;
	if (!Number.isFinite(lastTimestampMs) || lastTimestampMs < 0) return Math.max(0, raw);
	return Math.max(raw, Math.floor(lastTimestampMs) + 1);
}
function applyDeadzone(delta, dz) {
	if (!Number.isFinite(delta)) return 0;
	const abs = Math.abs(delta);
	if (abs <= dz) return 0;
	return Math.sign(delta) * (abs - dz);
}
function isValidPoseMatrix(matrix) {
	if (!matrix || matrix.length < 16) return false;
	for (let i = 0; i < matrix.length; i++) if (!Number.isFinite(matrix[i])) return false;
	return true;
}
/**
* Extracts column-4 camera-space translation (cm, OpenGL +X image-right, +Y image-up, +Z toward camera)
* from MediaPipe's 4x4 column-major facial transformation matrix.
*/
function matrixToTranslation(m) {
	const valid = m.length >= 16;
	return {
		x: valid && Number.isFinite(m[12]) ? m[12] : 0,
		y: valid && Number.isFinite(m[13]) ? m[13] : 0,
		z: valid && Number.isFinite(m[14]) && m[14] !== 0 ? m[14] : DEFAULT_WEBCAM_DEPTH_Z
	};
}
/**
* Extract ZYX Euler angles (in degrees) from MediaPipe's 4x4 column-major
* facial transformation matrix (+X image-right, +Y image-up, +Z toward camera).
*/
function matrixToEulerDeg(m) {
	const r00 = m[0];
	const r10 = m[1];
	const r20 = m[2];
	const r11 = m[5];
	const r21 = m[6];
	const r12 = m[9];
	const r22 = m[10];
	const sy = Math.sqrt(r00 * r00 + r10 * r10);
	const singular = sy < 1e-6;
	let pitch;
	let yaw;
	let roll;
	if (!singular) {
		pitch = Math.atan2(r21, r22);
		yaw = Math.atan2(-r20, sy);
		roll = Math.atan2(r10, r00);
	} else {
		pitch = Math.atan2(-r12, r11);
		yaw = Math.atan2(-r20, sy);
		roll = 0;
	}
	const rad2deg = 180 / Math.PI;
	return {
		yaw: yaw * rad2deg,
		pitch: pitch * rad2deg,
		roll: roll * rad2deg
	};
}
/**
* Maps calibrated MediaPipe Euler angles (deg, unflipped webcam frame, OpenGL +X right / +Y up / +Z out)
* to Live2D head parameters (+X screen-right, +Y up, +Z clockwise/screen-right tilt).
*/
function mapWebcamHeadAngles(raw, calibration, headSensitivity, mirror) {
	const mirrorSign = mirror ? -1 : 1;
	const screenRightSign = mirror ? 1 : -1;
	return {
		yawDeg: clamp(wrapAngleDeltaDeg(raw.yaw - calibration.yaw) * 1.18 * headSensitivity * mirrorSign, -30, 30),
		pitchDeg: clamp(-wrapAngleDeltaDeg(raw.pitch - calibration.pitch) * 1.28 * headSensitivity, -30, 30),
		rollDeg: clamp(wrapAngleDeltaDeg(raw.roll - calibration.roll) * 1.08 * headSensitivity * screenRightSign, -30, 30)
	};
}
/**
* Maps calibrated MediaPipe 3D camera-space translation (unflipped webcam frame, OpenGL +X right,
* +Y up, +Z toward camera with faces at z < 0) into normalized 6DoF body parameters
* (`ParamBodyPosX`: +1 screen-right, `ParamBodyPosY`: +1 up, `ParamBodyPosZ`: +1 lean forward).
*
* Uses perspective-normalized X/Y deltas and symmetric log-distance depth so sensitivity stays
* consistent regardless of initial seating distance, with yaw damping to suppress PnP Z drift.
*/
function mapWebcamBodyPosition(raw, calibration, headSensitivity, mirror, headYawDeg = 0) {
	const calX = Number.isFinite(calibration.posX) ? calibration.posX : 0;
	const calY = Number.isFinite(calibration.posY) ? calibration.posY : 0;
	const calZRaw = Number.isFinite(calibration.posZ) && calibration.posZ !== 0 ? calibration.posZ : DEFAULT_WEBCAM_DEPTH_Z;
	const calDist = Math.max(15, Math.abs(calZRaw));
	const rx = Number.isFinite(raw.x) ? raw.x : calX;
	const ry = Number.isFinite(raw.y) ? raw.y : calY;
	const curDist = Number.isFinite(raw.z) && raw.z !== 0 ? Math.max(10, Math.abs(raw.z)) : calDist;
	const mirrorSign = mirror ? -1 : 1;
	const sensGain = .55 + .45 * (Number.isFinite(headSensitivity) ? clamp(headSensitivity, .25, 2.5) : 1);
	const relX = (rx - calX) / calDist * mirrorSign;
	const relY = (ry - calY) / calDist;
	const relZ = Math.log(calDist / curDist);
	const yawDamp = 1 - Math.min(.45, Math.max(0, ((Number.isFinite(headYawDeg) ? Math.abs(headYawDeg) : 0) - 12) / 18) * .45);
	const dx = applyDeadzone(relX, .025);
	const dy = applyDeadzone(relY, .025);
	const dz = applyDeadzone(relZ, .035);
	return {
		posX: clamp(Math.tanh(dx / .24 * sensGain), -1, 1),
		posY: clamp(Math.tanh(dy / .2 * sensGain), -1, 1),
		posZ: clamp(Math.tanh(dz / .3 * sensGain * yawDamp), -1, 1)
	};
}
/**
* Commercial VBridger-style ARKit 52 Blendshape Tracker powered by MediaPipe + One-Euro Filters.
*/
var WebcamFaceTracker = class {
	wasmPath;
	modelAssetPath;
	landmarker = null;
	video = null;
	stream = null;
	running = false;
	sessionSeq = 0;
	lastVideoTime = -1;
	discardedThrough = -1;
	videoFrameSeq = 0;
	lastVideoFrameSeq = -1;
	discardedFrameSeq = -1;
	videoFrameVideo = null;
	videoFrameCallbackId = null;
	visibilityDoc = null;
	trackEndedCleanups = [];
	pendingCalibration = null;
	lastDetectTimestampMs = -1;
	lastStepMs = performance.now();
	frameCounter = 0;
	fpsTimestamp = performance.now();
	currentFps = 0;
	lastTelemetry = null;
	calibration = {
		yaw: 0,
		pitch: 0,
		roll: 0,
		mouthOpen: 0
	};
	lastRawPose = {
		yaw: 0,
		pitch: 0,
		roll: 0,
		mouthOpen: 0,
		posX: 0,
		posY: 0,
		posZ: void 0,
		gazeX: 0,
		gazeY: 0,
		blinkL: 0,
		blinkR: 0
	};
	filters = /* @__PURE__ */ new Map();
	smoothed = {};
	latestLandmarks = [];
	hasPoseSample = false;
	posZAutoSeeded = false;
	constructor(options) {
		this.wasmPath = options?.wasmPath || WASM_LOCAL;
		this.modelAssetPath = options?.modelAssetPath || MODEL_LOCAL;
	}
	async initLandmarker(session) {
		if (this.landmarker) return;
		const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
		if (session !== this.sessionSeq) return;
		const fileset = await FilesetResolver.forVisionTasks(this.wasmPath);
		if (session !== this.sessionSeq) return;
		const createLandmarker = (delegate) => FaceLandmarker.createFromOptions(fileset, {
			baseOptions: {
				modelAssetPath: this.modelAssetPath,
				delegate
			},
			outputFaceBlendshapes: true,
			outputFacialTransformationMatrixes: true,
			runningMode: "VIDEO",
			numFaces: 1
		});
		let landmarker;
		try {
			landmarker = await createLandmarker("GPU");
		} catch {
			if (session !== this.sessionSeq) return;
			landmarker = await createLandmarker("CPU");
		}
		if (session !== this.sessionSeq) {
			landmarker.close();
			return;
		}
		this.landmarker = landmarker;
	}
	async start(videoEl, unsupportedMessage = "Camera access is unavailable.", onEnded) {
		this.stop();
		const session = this.sessionSeq;
		const state = getFaceTrackerRuntimeState(this);
		this.video = videoEl;
		try {
			if (!navigator.mediaDevices?.getUserMedia) throw new Error(unsupportedMessage);
			const cameraPromise = navigator.mediaDevices.getUserMedia({
				video: createCameraConstraints(30),
				audio: false
			}).then(async (stream) => {
				if (session !== this.sessionSeq) {
					stream.getTracks().forEach((track) => track.stop());
					return;
				}
				this.stream = stream;
				const videoTracks = stream.getVideoTracks();
				for (const track of videoTracks) {
					if (typeof track.addEventListener !== "function") continue;
					const handleEnded = () => {
						if (this.sessionSeq !== session) return;
						this.stop();
						onEnded?.();
					};
					track.addEventListener("ended", handleEnded, { once: true });
					if (typeof track.removeEventListener === "function") this.trackEndedCleanups.push(() => track.removeEventListener("ended", handleEnded));
				}
				if (videoTracks.some((track) => track.readyState === "ended")) {
					this.stop();
					onEnded?.();
					return;
				}
				state.requestedCaptureFps = 30;
				await this.attachVideo(this.video ?? videoEl);
				if (session === this.sessionSeq) this.applyCaptureFps();
			});
			const landmarkerPromise = this.initLandmarker(session);
			await Promise.all([cameraPromise, landmarkerPromise]);
			if (session !== this.sessionSeq) return;
			this.running = true;
			this.lastStepMs = performance.now();
			this.fpsTimestamp = this.lastStepMs;
			this.frameCounter = 0;
			this.currentFps = 0;
		} catch (err) {
			if (session !== this.sessionSeq) return;
			this.stop();
			throw err;
		}
	}
	/**
	* Sets the frame rate cap for the camera, now if it is running and otherwise on `start()`. `30` captures at 30 FPS; `60` and `0` (unlimited) capture at 60 FPS where the camera
	* supports it. Never rejects: a camera that refuses the change keeps its current mode.
	*/
	async setCaptureFpsLimit(limit) {
		getFaceTrackerRuntimeState(this).captureFpsLimit = normalizeWebcamFpsLimit(limit);
		await this.applyCaptureFps();
	}
	async applyCaptureFps() {
		const state = getFaceTrackerRuntimeState(this);
		const stream = this.stream;
		if (!stream) return;
		if (state.applyingCaptureFpsPromise && state.applyingCaptureFpsStream === stream) {
			await state.applyingCaptureFpsPromise;
			return;
		}
		const token = ++state.applyFpsToken;
		let done = false;
		const run = (async () => {
			try {
				while (this.stream === stream) {
					const captureFps = captureFpsFor(state.captureFpsLimit);
					if (state.requestedCaptureFps === captureFps) return;
					const track = stream.getVideoTracks()[0];
					if (!track || typeof track.applyConstraints !== "function") return;
					state.requestedCaptureFps = captureFps;
					let failed = false;
					try {
						await track.applyConstraints(createCameraConstraints(captureFps));
					} catch {
						failed = true;
						if (this.stream === stream && state.requestedCaptureFps === captureFps) state.requestedCaptureFps = null;
					}
					if (this.stream !== stream) return;
					resetCameraFps(state);
					if (failed && captureFpsFor(state.captureFpsLimit) === captureFps) return;
				}
			} finally {
				done = true;
				if (state.applyFpsToken === token) {
					state.applyingCaptureFpsPromise = null;
					state.applyingCaptureFpsStream = null;
				}
			}
		})();
		if (!done && state.applyFpsToken === token) {
			state.applyingCaptureFpsStream = stream;
			state.applyingCaptureFpsPromise = run;
		}
		await run;
	}
	/** Measured input rate, or the rate the track reports until the first measurement is in. */
	readCameraFps() {
		const { cameraFps, lastCameraFrameAt } = getFaceTrackerRuntimeState(this);
		if (lastCameraFrameAt >= 0 && performance.now() - lastCameraFrameAt > 2e3) return 0;
		if (cameraFps > 0) return cameraFps;
		const reported = this.stream?.getVideoTracks?.()[0]?.getSettings?.().frameRate;
		return reported && Number.isFinite(reported) ? Math.round(reported) : void 0;
	}
	/**
	* Moves the position baseline to a new framing. Another camera mode can crop the picture
	* differently, which changes the estimated distance although the user did not move.
	*/
	rebasePosition(raw) {
		const cal = this.calibration;
		const last = this.lastRawPose;
		if (!cal.posZ) return;
		const oldDist = Math.abs(cal.posZ);
		const known = Boolean(last.posZ);
		cal.posZ = known ? raw.z * cal.posZ / last.posZ : raw.z;
		const scale = known ? Math.abs(cal.posZ) / oldDist : 0;
		if (cal.posX !== void 0) cal.posX = raw.x - (last.posX - cal.posX) * scale;
		if (cal.posY !== void 0) cal.posY = raw.y - (last.posY - cal.posY) * scale;
	}
	async attachVideo(videoEl) {
		const state = getFaceTrackerRuntimeState(this);
		const attachSeq = ++state.attachSeq;
		if (this.video !== videoEl) {
			if (this.video) {
				this.clearVideoFrameWatcher();
				this.detachVisibilityListener();
				this.video.srcObject = null;
			}
			this.video = videoEl;
			this.pendingCalibration = null;
			this.resetVideoFrameDedupe();
		}
		const stream = this.stream;
		if (!stream || videoEl.srcObject === stream) {
			if (stream && videoEl.srcObject === stream) {
				this.attachVisibilityListener(videoEl);
				if (this.videoFrameVideo !== videoEl) this.startVideoFrameWatcher(videoEl);
			}
			return;
		}
		this.clearVideoFrameWatcher();
		this.pendingCalibration = null;
		this.resetVideoFrameDedupe();
		videoEl.srcObject = stream;
		this.attachVisibilityListener(videoEl);
		try {
			await videoEl.play();
		} catch (err) {
			if (attachSeq === state.attachSeq && this.video === videoEl && this.stream === stream) throw err;
		}
		if (attachSeq === state.attachSeq && this.video === videoEl && this.stream === stream) this.startVideoFrameWatcher(videoEl);
	}
	clearPose() {
		this.smoothed = {};
		const state = getFaceTrackerRuntimeState(this);
		state.shown = {};
		state.blendFrom = {};
		state.blendStartMs = 0;
		state.blendMs = 0;
		state.detectionGapMs = 0;
	}
	clearFrameHistory() {
		this.latestLandmarks = [];
		this.lastTelemetry = null;
		this.filters.clear();
		this.clearPose();
		this.hasPoseSample = false;
		this.frameCounter = 0;
		this.currentFps = 0;
	}
	/**
	* Discards cached pose, telemetry, and filter state, waiting for a fresher video frame before
	* emitting again. Safe to call even while camera startup is still in progress.
	*/
	discardCachedFrame() {
		if (!this.video) return;
		if (this.videoFrameVideo === this.video) {
			this.discardedFrameSeq = Math.max(this.lastVideoFrameSeq, this.videoFrameSeq);
			this.discardedThrough = -1;
		} else {
			const time = this.video.currentTime;
			this.discardedThrough = Math.max(this.lastVideoTime, Number.isFinite(time) ? time : -1);
			this.discardedFrameSeq = -1;
		}
		this.clearFrameHistory();
	}
	/**
	* Calibrates neutral pose on the next fresh video frame carrying a valid finite 4x4 facial
	* transformation matrix, superseding any earlier pending calibration request.
	*/
	calibrateOnNextPose(confirm) {
		if (!this.running || !this.video) return;
		if (this.videoFrameVideo === this.video) this.pendingCalibration = {
			mode: "rvfc",
			after: Math.max(this.lastVideoFrameSeq, this.videoFrameSeq),
			confirm
		};
		else {
			const time = this.video.currentTime;
			this.pendingCalibration = {
				mode: "time",
				after: Math.max(this.lastVideoTime, Number.isFinite(time) ? time : -1),
				confirm
			};
		}
	}
	stop() {
		this.sessionSeq++;
		const state = getFaceTrackerRuntimeState(this);
		state.attachSeq += 1;
		state.requestedCaptureFps = null;
		state.applyFpsToken += 1;
		state.applyingCaptureFpsStream = null;
		state.applyingCaptureFpsPromise = null;
		state.poseAspect = 0;
		state.lastCallMs = 0;
		this.running = false;
		this.pendingCalibration = null;
		this.clearVideoFrameWatcher();
		this.detachVisibilityListener();
		this.resetVideoFrameDedupe();
		this.clearFrameHistory();
		this.lastRawPose.posZ = void 0;
		if (this.posZAutoSeeded) {
			this.calibration.posZ = void 0;
			this.posZAutoSeeded = false;
		}
		for (const cleanup of this.trackEndedCleanups) cleanup();
		this.trackEndedCleanups = [];
		if (this.stream) {
			this.stream.getTracks().forEach((t) => t.stop());
			this.stream = null;
		}
		if (this.video) {
			this.video.srcObject = null;
			this.video = null;
		}
	}
	/**
	* Stops active tracking, detaches listeners, and releases the MediaPipe `FaceLandmarker`.
	*/
	dispose() {
		this.stop();
		this.lastDetectTimestampMs = -1;
		if (this.landmarker) {
			try {
				this.landmarker.close();
			} catch {}
			this.landmarker = null;
		}
	}
	handleVisibilityChange = () => {
		const video = this.video;
		const doc = this.visibilityDoc ?? video?.ownerDocument;
		if (!video || !this.stream || doc?.hidden) return;
		if (!video.paused) return;
		Promise.resolve(video.play()).catch(() => {});
	};
	attachVisibilityListener(video) {
		const doc = video.ownerDocument ?? (typeof document !== "undefined" ? document : null);
		if (this.visibilityDoc === doc) return;
		this.detachVisibilityListener();
		if (doc && typeof doc.addEventListener === "function") {
			doc.addEventListener("visibilitychange", this.handleVisibilityChange);
			this.visibilityDoc = doc;
		}
	}
	detachVisibilityListener() {
		if (this.visibilityDoc && typeof this.visibilityDoc.removeEventListener === "function") this.visibilityDoc.removeEventListener("visibilitychange", this.handleVisibilityChange);
		this.visibilityDoc = null;
	}
	clearVideoFrameWatcher() {
		getFaceTrackerRuntimeState(this).rvfcToken += 1;
		const video = this.videoFrameVideo;
		if (video && this.videoFrameCallbackId !== null && typeof video.cancelVideoFrameCallback === "function") try {
			video.cancelVideoFrameCallback(this.videoFrameCallbackId);
		} catch {}
		this.videoFrameVideo = null;
		this.videoFrameCallbackId = null;
	}
	resetVideoFrameDedupe() {
		resetCameraFps(getFaceTrackerRuntimeState(this));
		this.lastVideoTime = -1;
		this.discardedThrough = -1;
		this.videoFrameSeq = 0;
		this.lastVideoFrameSeq = -1;
		this.discardedFrameSeq = -1;
	}
	startVideoFrameWatcher(video) {
		this.clearVideoFrameWatcher();
		if (typeof video.requestVideoFrameCallback !== "function") return;
		const state = getFaceTrackerRuntimeState(this);
		const tok = ++state.rvfcToken;
		const onFrame = (now, metadata) => {
			if (tok !== state.rvfcToken || this.videoFrameVideo !== video) return;
			this.videoFrameSeq += 1;
			measureCameraFps(state, now ?? performance.now(), metadata?.presentedFrames ?? this.videoFrameSeq);
			try {
				this.videoFrameCallbackId = video.requestVideoFrameCallback(onFrame);
			} catch {
				if (tok === state.rvfcToken) {
					this.videoFrameVideo = null;
					this.videoFrameCallbackId = null;
				}
			}
		};
		this.videoFrameVideo = video;
		try {
			this.videoFrameCallbackId = video.requestVideoFrameCallback(onFrame);
		} catch {
			if (tok === state.rvfcToken) {
				this.videoFrameVideo = null;
				this.videoFrameCallbackId = null;
			}
		}
	}
	calibrateNeutral() {
		if (!this.hasPoseSample) return;
		this.calibration = { ...this.lastRawPose };
		if (this.lastRawPose.posZ !== void 0) this.posZAutoSeeded = false;
	}
	getLandmarks() {
		return this.latestLandmarks;
	}
	isRunning() {
		return this.running;
	}
	/**
	* Call once per drawn frame. Detections arrive at the camera rate, so between two of them the
	* parameters move toward the newest one instead of holding still and then jumping.
	*/
	step(config, options) {
		if (this.discardedFrameSeq >= 0 || this.discardedThrough >= 0) {
			if (!this.running || !this.video || !isVideoFrameReady(this.video)) return {
				params: null,
				telemetry: createIdleTelemetry(false, 0)
			};
			const usesWatcher = this.videoFrameVideo === this.video;
			if (this.discardedFrameSeq >= 0) {
				if (usesWatcher && this.videoFrameSeq <= this.discardedFrameSeq) return {
					params: null,
					telemetry: createIdleTelemetry(false, 0)
				};
				if (!usesWatcher) {
					const time = this.video.currentTime;
					if (!Number.isFinite(time) || time <= this.lastVideoTime) return {
						params: null,
						telemetry: createIdleTelemetry(false, 0)
					};
				}
			} else if (usesWatcher) {
				if (this.videoFrameSeq <= Math.max(0, this.lastVideoFrameSeq)) return {
					params: null,
					telemetry: createIdleTelemetry(false, 0)
				};
			} else {
				const time = this.video.currentTime;
				if (!Number.isFinite(time) || time <= this.discardedThrough) return {
					params: null,
					telemetry: createIdleTelemetry(false, 0)
				};
			}
			this.discardedFrameSeq = -1;
			this.discardedThrough = -1;
			this.fpsTimestamp = performance.now();
		}
		if (!this.running || !this.video || !this.landmarker || !isVideoFrameReady(this.video)) {
			this.lastVideoTime = -1;
			this.lastVideoFrameSeq = -1;
			this.latestLandmarks = [];
			this.lastTelemetry = null;
			this.clearPose();
			return {
				params: null,
				telemetry: createIdleTelemetry(this.running, this.running ? this.currentFps : 0)
			};
		}
		const now = performance.now();
		const blend = getFaceTrackerRuntimeState(this);
		const previousCallMs = blend.lastCallMs;
		blend.lastCallMs = now;
		const usesVideoFrameWatcher = this.videoFrameVideo === this.video;
		if (!(usesVideoFrameWatcher ? this.videoFrameSeq !== this.lastVideoFrameSeq : this.video.currentTime !== this.lastVideoTime)) {
			if (this.latestLandmarks.length === 0 || !this.lastTelemetry) return {
				params: null,
				telemetry: createIdleTelemetry(true, this.currentFps, this.readCameraFps())
			};
			return {
				params: Object.keys(this.smoothed).length ? stepBlend(blend, this.smoothed, now) : null,
				telemetry: {
					...this.lastTelemetry,
					fps: this.currentFps,
					cameraFps: this.readCameraFps()
				}
			};
		}
		const dt = Math.min(Math.max((now - this.lastStepMs) / 1e3, .004), .1);
		startBlend(blend, this.lastStepMs, previousCallMs, now);
		this.lastStepMs = now;
		this.lastVideoTime = this.video.currentTime;
		this.lastVideoFrameSeq = this.videoFrameSeq;
		const detectTimestampMs = computeMonotonicVideoTimestampMs(now, this.lastDetectTimestampMs);
		this.lastDetectTimestampMs = detectTimestampMs;
		let result;
		try {
			result = this.landmarker.detectForVideo(this.video, detectTimestampMs);
		} catch {
			this.latestLandmarks = [];
			this.lastTelemetry = null;
			this.clearPose();
			return {
				params: null,
				telemetry: createIdleTelemetry(true, this.currentFps, this.readCameraFps())
			};
		}
		this.frameCounter++;
		if (now - this.fpsTimestamp >= 1e3) {
			this.currentFps = Math.round(this.frameCounter * 1e3 / (now - this.fpsTimestamp));
			this.frameCounter = 0;
			this.fpsTimestamp = now;
		}
		if (!Boolean(Array.isArray(result?.faceLandmarks?.[0]) && result.faceLandmarks[0].length > 0)) {
			this.latestLandmarks = [];
			this.lastTelemetry = null;
			this.clearPose();
			return {
				params: null,
				telemetry: createIdleTelemetry(true, this.currentFps, this.readCameraFps())
			};
		}
		this.latestLandmarks = result.faceLandmarks[0];
		const bs = {};
		if (result.faceBlendshapes && result.faceBlendshapes[0]) for (const cat of result.faceBlendshapes[0].categories) bs[cat.categoryName] = cat.score;
		let rawYaw = 0;
		let rawPitch = 0;
		let rawRoll = 0;
		let rawPosX = this.calibration.posX ?? 0;
		let rawPosY = this.calibration.posY ?? 0;
		let rawPosZ = this.calibration.posZ;
		if (result.facialTransformationMatrixes && result.facialTransformationMatrixes[0]) {
			const mat = result.facialTransformationMatrixes[0].data;
			if (mat && mat.length >= 16) {
				const euler = matrixToEulerDeg(mat);
				if (Number.isFinite(euler.yaw)) rawYaw = euler.yaw;
				if (Number.isFinite(euler.pitch)) rawPitch = euler.pitch;
				if (Number.isFinite(euler.roll)) rawRoll = euler.roll;
				const trans = matrixToTranslation(mat);
				if (Number.isFinite(mat[12])) rawPosX = trans.x;
				if (Number.isFinite(mat[13])) rawPosY = trans.y;
				if (Number.isFinite(mat[14]) && mat[14] !== 0) {
					rawPosZ = trans.z;
					const state = getFaceTrackerRuntimeState(this);
					const aspect = this.video.videoWidth / this.video.videoHeight;
					if (state.poseAspect > 0 && Math.abs(aspect / state.poseAspect - 1) > .02) this.rebasePosition({
						x: rawPosX,
						y: rawPosY,
						z: trans.z
					});
					state.poseAspect = aspect;
					if (this.calibration.posZ === void 0) {
						this.calibration.posZ = rawPosZ;
						this.posZAutoSeeded = true;
					}
				}
			}
		}
		const rawJaw = bs.jawOpen ?? 0;
		const headSens = config.headSensitivity;
		const eyeSens = config.eyeSensitivity;
		const mouthSens = config.mouthSensitivity;
		const blinkL = bs.eyeBlinkLeft ?? 0;
		const blinkR = bs.eyeBlinkRight ?? 0;
		const wideL = bs.eyeWideLeft ?? 0;
		const wideR = bs.eyeWideRight ?? 0;
		const lookOutL = bs.eyeLookOutLeft ?? 0;
		const lookInL = bs.eyeLookInLeft ?? 0;
		const lookOutR = bs.eyeLookOutRight ?? 0;
		const lookInR = bs.eyeLookInRight ?? 0;
		const lookUp = ((bs.eyeLookUpLeft ?? 0) + (bs.eyeLookUpRight ?? 0)) * .5;
		const lookDownL = bs.eyeLookDownLeft ?? 0;
		const lookDownR = bs.eyeLookDownRight ?? 0;
		const eyeInput = {
			blinkL,
			blinkR,
			wideL,
			wideR,
			lookOutL,
			lookInL,
			lookOutR,
			lookInR,
			lookUp,
			lookDown: (lookDownL + lookDownR) * .5,
			lookDownL,
			lookDownR,
			eyeSensitivity: eyeSens,
			mirror: config.mirror,
			petMode: Boolean(options?.petEyeCompensation),
			calibrationGazeX: this.calibration.gazeX,
			calibrationGazeY: this.calibration.gazeY,
			calibrationBlinkL: this.calibration.blinkL,
			calibrationBlinkR: this.calibration.blinkR
		};
		let eyeGaze = computeEyeAndGazeParams(eyeInput);
		this.lastRawPose = {
			yaw: rawYaw,
			pitch: rawPitch,
			roll: rawRoll,
			mouthOpen: rawJaw,
			posX: rawPosX,
			posY: rawPosY,
			posZ: rawPosZ,
			gazeX: eyeGaze.rawGazeX,
			gazeY: eyeGaze.rawGazeY,
			blinkL,
			blinkR
		};
		this.hasPoseSample = true;
		const pending = this.pendingCalibration;
		const matrix = result.facialTransformationMatrixes?.[0]?.data;
		const isFreshForCalibration = pending !== null && (pending.mode === "rvfc" ? usesVideoFrameWatcher && this.lastVideoFrameSeq > pending.after : this.lastVideoTime > pending.after);
		let confirmCalibration = null;
		if (pending && isFreshForCalibration && isValidPoseMatrix(matrix)) {
			this.pendingCalibration = null;
			confirmCalibration = pending.confirm;
			this.calibrateNeutral();
			this.filters.clear();
			blend.blendFrom = {};
			eyeGaze = computeEyeAndGazeParams({
				...eyeInput,
				calibrationGazeX: eyeGaze.rawGazeX,
				calibrationGazeY: eyeGaze.rawGazeY,
				calibrationBlinkL: blinkL,
				calibrationBlinkR: blinkR
			});
		}
		const { yawDeg, pitchDeg, rollDeg } = mapWebcamHeadAngles({
			yaw: rawYaw,
			pitch: rawPitch,
			roll: rawRoll
		}, this.calibration, headSens, config.mirror);
		const { posX: bodyPosX, posY: bodyPosY, posZ: bodyPosZ } = mapWebcamBodyPosition({
			x: rawPosX,
			y: rawPosY,
			z: rawPosZ ?? DEFAULT_WEBCAM_DEPTH_Z
		}, this.calibration, headSens, config.mirror, yawDeg);
		const mappedEyeLOpen = eyeGaze.eyeLOpen;
		const mappedEyeROpen = eyeGaze.eyeROpen;
		const gazeX = eyeGaze.gazeX;
		const gazeY = eyeGaze.gazeY;
		const browUpInner = bs.browInnerUp ?? 0;
		const browUpL = bs.browOuterUpLeft ?? 0;
		const browUpR = bs.browOuterUpRight ?? 0;
		const browDownL = bs.browDownLeft ?? 0;
		const browDownR = bs.browDownRight ?? 0;
		const rawBrowLY = clamp((browUpL * .72 + browUpInner * .52 - browDownL * 1.15) * 1.28, -1, 1);
		const rawBrowRY = clamp((browUpR * .72 + browUpInner * .52 - browDownR * 1.15) * 1.28, -1, 1);
		const rawBrowLAngle = clamp((browUpInner - browDownL) * .95, -1, 1);
		const rawBrowRAngle = clamp((browUpInner - browDownR) * .95, -1, 1);
		const rawBrowLForm = clamp((browUpL + browUpInner * .5 - browDownL) * .85, -1, 1);
		const rawBrowRForm = clamp((browUpR + browUpInner * .5 - browDownR) * .85, -1, 1);
		const mouthCheek = computeArkitMouthCheekParams({
			profile: "webcam",
			blendShapes: bs,
			calibratedJawOpen: this.calibration.mouthOpen,
			mouthSensitivity: mouthSens,
			mirror: config.mirror
		});
		const mouthOpenY = mouthCheek.mouthOpenY;
		const fineMouth = fineMouthFromTracking(bs, "webcam", mouthSens, config.mirror ? 1 : -1);
		const target = {
			ParamAngleX: yawDeg,
			ParamAngleY: pitchDeg,
			ParamAngleZ: rollDeg,
			ParamBodyAngleX: clamp(yawDeg * .36, -15, 15),
			ParamBodyAngleY: clamp(pitchDeg * .22, -10, 10),
			ParamBodyAngleZ: clamp(rollDeg * .4, -12, 12),
			ParamBodyPosX: bodyPosX,
			ParamBodyPosY: bodyPosY,
			ParamBodyPosZ: bodyPosZ,
			ParamEyeLOpen: mappedEyeLOpen,
			ParamEyeROpen: mappedEyeROpen,
			ParamEyeLSmile: mouthCheek.eyeLSmile,
			ParamEyeRSmile: mouthCheek.eyeRSmile,
			ParamEyeBallX: gazeX,
			ParamEyeBallY: gazeY,
			ParamBrowLY: config.mirror ? rawBrowRY : rawBrowLY,
			ParamBrowRY: config.mirror ? rawBrowLY : rawBrowRY,
			ParamBrowLAngle: config.mirror ? rawBrowRAngle : rawBrowLAngle,
			ParamBrowRAngle: config.mirror ? rawBrowLAngle : rawBrowRAngle,
			ParamBrowLForm: config.mirror ? rawBrowRForm : rawBrowLForm,
			ParamBrowRForm: config.mirror ? rawBrowLForm : rawBrowRForm,
			ParamMouthOpenY: mouthCheek.mouthOpenY,
			ParamMouthForm: mouthCheek.mouthForm,
			ParamMouthFunnel: mouthCheek.mouthFunnel,
			ParamMouthPucker: mouthCheek.mouthPucker,
			ParamMouthX: clamp(mouthCheek.mouthX + fineMouth.mouthSkewX, -1, 1),
			ParamCheekPuff: mouthCheek.cheekPuff,
			ParamCheek: mouthCheek.cheek,
			ParamMouthPress: fineMouth.mouthPress,
			ParamMouthShrug: fineMouth.mouthShrug,
			ParamMouthUpperUp: fineMouth.mouthUpperUp,
			ParamMouthLowerDown: fineMouth.mouthLowerDown,
			ParamNoseSneer: fineMouth.noseSneer
		};
		const smoothing = clamp(Number.isFinite(config.smoothing) ? config.smoothing : .35, 0, 1);
		const baseMinCutoff = .65 + (1 - smoothing) * 3.8;
		const baseBeta = .02 + (1 - smoothing) * .14;
		for (const key of Object.keys(target)) {
			const val = target[key];
			let f = this.filters.get(key);
			const isPos = key.startsWith("ParamBodyPos");
			const isHeavySmooth = key === "ParamMouthPress" || key === "ParamMouthShrug";
			const isModerateMouth = key === "ParamMouthUpperUp" || key === "ParamMouthLowerDown";
			const isSnappy = !isHeavySmooth && !isModerateMouth && (key.includes("Eye") || key.includes("Mouth"));
			const minC = isHeavySmooth ? baseMinCutoff * .78 : isModerateMouth ? baseMinCutoff * 1.35 : isSnappy ? baseMinCutoff * 1.65 : isPos ? baseMinCutoff * .65 : baseMinCutoff;
			const beta = isHeavySmooth ? baseBeta * .72 : isModerateMouth ? baseBeta * 1.4 : isSnappy ? baseBeta * 1.8 : isPos ? baseBeta * .6 : baseBeta;
			if (!f) {
				f = new OneEuroFilter(minC, beta);
				this.filters.set(key, f);
			} else f.setParams(minC, beta);
			this.smoothed[key] = f.filter(val, dt);
		}
		const telemetry = {
			active: true,
			fps: this.currentFps,
			cameraFps: this.readCameraFps(),
			faceDetected: true,
			confidence: .97,
			headYaw: yawDeg,
			headPitch: pitchDeg,
			headRoll: rollDeg,
			jawOpen: mouthOpenY,
			eyeBlinkL: clamp(blinkL, 0, 1),
			eyeBlinkR: clamp(blinkR, 0, 1)
		};
		this.lastTelemetry = telemetry;
		confirmCalibration?.(telemetry);
		return {
			params: stepBlend(blend, this.smoothed, now),
			telemetry
		};
	}
};
export { tongueFromTracking as C, mouthOpenWithTongue as S, mapIphoneEyeGaze as _, isVideoFrameReady as a, computeArkitMouthCheekParams as b, matrixToEulerDeg as c, createWebcamFramePacer as d, normalizeWebcamFpsLimit as f, mapIphoneBodyPosition as g, hasNonZeroEyeVector as h, computeMonotonicVideoTimestampMs as i, matrixToTranslation as l, IPhoneVtsTracker as m, DEFAULT_MEDIAPIPE_WASM_PATH as n, mapWebcamBodyPosition as o, shouldPaceWebcamFrame as p, WebcamFaceTracker as r, mapWebcamHeadAngles as s, DEFAULT_MEDIAPIPE_MODEL_PATH as t, WEBCAM_FPS_LIMIT_OPTIONS as u, mapIphoneHeadAngles as v, computeEyeAndGazeParams as w, fineMouthFromTracking as x, wrapAngleDeltaDeg as y };

//# sourceMappingURL=faceTracker-D9y79Y3d.js.map