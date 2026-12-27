import { f as ParamValues } from "./live2d-CS8SO-bH.js";
import { a as buildVisemeTimeline, c as findSegmentAt, d as PinyinFn, i as VisemeTimeline, l as findSegmentByChar, n as Viseme, o as buildVisemeTimelineSync, r as VisemeSegment, s as concatTimelines, t as BuildVisemeTimelineOptions, u as scaleTimeline } from "./viseme-nKAPnnbM.js";
export interface SpeechIsland {
  startMs: number;
  endMs: number;
  peak: number;
}
export interface AudioLipAnalysis {
  durationMs: number;
  hopMs: number;
  /** Normalized loudness envelope [0..1] (exactly 0 in silence) */
  energy: Float32Array;
  /** Sibilant / breath ratio [0..1] (high for voiceless fricatives like s/sh/x/f; auto-reduces jaw opening) */
  sibilant: Float32Array;
  /** Voiced flag after hysteresis smoothing (0/1) */
  voiced: Uint8Array;
  /** Real voiced spans (speech islands); very short plosive gaps merged, real breath pauses kept */
  islands: SpeechIsland[];
}
export interface AudioFrameSample {
  energy: number;
  sibilant: number;
  voiced: boolean;
}
export interface LiveFormantCues {
  /** Voiceless fricative strength [0..1] */
  sibilance: number;
  /** Mouth-corner spread / round tendency [-1..1] (positive toward I/E, negative toward O/U) */
  formBias: number;
  /** Rounding tendency [0..1] (toward O/U) */
  roundBias: number;
  /** Spectral confidence [0..1] */
  confidence: number;
}
/**
 * Scans the whole decoded audio once before playback (usually <2ms): 10ms loudness envelope,
 * sibilant features and real voiced spans.
 */
export declare function analyzeAudioBuffer(buffer: AudioBuffer, hopMs?: number): AudioLipAnalysis;
/**
 * Returns true when pre-scanned audio contains sustained audible energy (excluding silence or a stray click).
 * Used to decide whether a zero-island analysis should fall back to a scaled viseme timeline
 * rather than locking the mouth closed.
 */
export declare function hasAudibleEnergy(analysis: AudioLipAnalysis, minEnergy?: number): boolean;
/** Linearly samples the pre-analysed envelope at a given millisecond (supports lookahead). */
export declare function sampleAudioFrame(analysis: AudioLipAnalysis, ms: number): AudioFrameSample;
/**
 * Aligns the text-derived viseme timeline to the real speech islands (VAD):
 * - Leading silence, mid-sentence breaths and trailing silence are strictly REST (never open the mouth without sound)
 * - When the clause count matches the island count, map them one-to-one onto the real start/end times
 * - Otherwise map proportionally by total voiced time and skip every real pause
 */
export declare function alignTimelineToAudio(base: VisemeTimeline, analysis: AudioLipAnalysis): VisemeTimeline;
/**
 * Time constant (s) that reproduces an AnalyserNode `smoothingTimeConstant` read once per 60 Hz frame.
 * The node applies that factor on every read, so its smoothing speeds up at higher frame rates.
 */
export declare function analyserSmoothingTauSec(smoothingTimeConstant: number): number;
/** Number of leading bins (of `binCount`) that cover 0..`hz`. */
export declare function spectrumBinsThroughHz(hz: number, binCount: number, sampleRate: number): number;
/**
 * AnalyserNode-style smoothing of linear bin magnitudes with a time constant instead of a per-read
 * factor. Read `freqDb` with `smoothingTimeConstant = 0`; the first `magState.length` bins are
 * overwritten with the smoothed dB spectrum (size `magState` to the bins the consumer reads).
 * `dtMicros` is the frame time in whole microseconds: an integer argument does not box a
 * HeapNumber per call the way a computed double does.
 */
export declare function smoothSpectrumDbInPlace(freqDb: Float32Array, magState: Float32Array, dtMicros: number, tauSec: number): void;
/** Allocates a zeroed cue record for `extractLiveFormantCuesInto` scratch use. */
export declare function createLiveFormantCues(): LiveFormantCues;
/**
 * Slow per-voice state for `extractLiveFormantCuesInto`: running means of the two band-difference
 * features over confidently voiced frames, which absorb the speaker's spectral tilt.
 */
export interface LiveFormantTracker {
  /** Running mean of the front-F2 level minus the 450-1700 Hz level (dB), over voiced frames. */
  spreadMeanDb: number;
  /** Running mean of the F1 peak minus the 1000-1700 Hz level (dB), over voiced non-front frames. */
  roundMeanDb: number;
  /** Voiced time folded into the means so far (s); short histories adapt faster. */
  voicedSec: number;
}
/** Allocates a tracker at the priors; keep one per audio source. */
export declare function createLiveFormantTracker(): LiveFormantTracker;
/** Highest frequency `extractLiveFormantCuesInto` reads; bins above it can stay unsmoothed. */
export declare const LIVE_FORMANT_MAX_HZ: 8200;
/**
 * Real-time vowel and fricative cues for any fftSize. Compares log band levels, so a cue does not
 * depend on loudness; subtracts the voice's running mean of each level difference, so it does not
 * depend on the speaker's spectral tilt; and gates on spectral flatness, so noise gives no vowel.
 * `dtMicros` (whole microseconds since the last frame) advances the running means. Writes into
 * `out` and returns it; allocates nothing.
 */
export declare function extractLiveFormantCuesInto(out: LiveFormantCues, freqDb: Float32Array, sampleRate: number, tracker: LiveFormantTracker, dtMicros: number): LiveFormantCues;
/** Convenience wrapper returning a freshly allocated LiveFormantCues snapshot. */
export declare function extractLiveFormantCues(freqDb: Float32Array, sampleRate: number, tracker?: LiveFormantTracker): LiveFormantCues;
export declare const AUDIO_LIPSYNC_RESUME_TIMEOUT_MS = 1500;
export declare const AUDIO_LIPSYNC_RESUME_RETRY_COOLDOWN_MS = 1000;
export interface AudioLipSyncAnalyzerOptions {
  audioContextCtor?: typeof AudioContext;
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  audioResumeTimeoutMs?: number;
  resumeRetryCooldownMs?: number;
}
export interface AudioLipSyncSampleOptions {
  /** Frame delta in seconds so lip envelope stays identical across 60Hz/120Hz/144Hz displays. */
  dtSec?: number;
  /** Tracking smoothing slider [0.05..0.85] (default 0.35). Higher = softer/slower lip motion. */
  smoothing?: number;
  /** Expression/mouth sensitivity multiplier [0.5..2.0] (default 1.0). */
  sensitivity?: number;
  /** Independent microphone lip transition speed [0.3..1.5] (default 1.0 when omitted; lower = slower/smoother). */
  lipSpeed?: number;
}
export interface AudioLipSyncFrame {
  /** Smoothed mouth openness [0..1] (`ParamMouthOpenY`). */
  open: number;
  /** Gentle vowel spread/narrow cue [-1..1] from F1/F2 formants (`ParamMouthForm`). */
  form: number;
  /** Gentle lip rounding cue [0..1] for O/U vowels (`ParamMouthFunnel`). */
  funnel: number;
  /** Subtle lip pucker cue [0..1] for U vowels (`ParamMouthPucker`). */
  pucker: number;
  /** Normalized voice activity [0..1] for blending vowel cues without disturbing resting expressions. */
  activity: number;
}
export declare function createAudioLipSyncFrame(): AudioLipSyncFrame;
/**
 * Blends a microphone lip-sync frame onto `working` mouth params: open takes the max, vowel form
 * merges in proportion to voice activity, and funnel/pucker take the max.
 */
export declare function applyAudioLipSyncToParams(working: ParamValues, lip: AudioLipSyncFrame): void;
export declare class AudioLipSyncAnalyzer {
  private ctx;
  private sourceNode;
  private analyser;
  private stream;
  private data;
  private freqDb;
  private freqMag;
  private readonly formantScratch;
  private formantTracker;
  private readonly frameScratch;
  private envVol;
  private smoothVol;
  private smoothForm;
  private smoothFunnel;
  private smoothPucker;
  private holdTimer;
  private noiseFloor;
  private noiseWindowSec;
  private noiseWindowMin;
  private prevNoiseWindowMin;
  private sessionSeq;
  private resumeToken;
  private resumeInFlight;
  private lastResumeAttemptMs;
  private cancelResumeWait;
  private removeGestureUnlock;
  private readonly audioContextCtor?;
  private readonly getUserMediaImpl?;
  private readonly audioResumeTimeoutMs;
  private readonly resumeRetryCooldownMs;
  constructor(options?: AudioLipSyncAnalyzerOptions);
  private resolveAudioContextCtor;
  private triggerContextResume;
  private detachGestureUnlock;
  private attachGestureUnlock;
  private waitForResume;
  start(onEnded?: () => void): Promise<void>;
  isRunning(): boolean;
  stop(): void;
  getMouthOpen(options?: AudioLipSyncSampleOptions): number;
  /** Samples the current mouth state into `out` and returns it; allocates nothing per call. */
  getMouthStateInto(out: AudioLipSyncFrame, options?: AudioLipSyncSampleOptions): AudioLipSyncFrame;
}
export { BuildVisemeTimelineOptions, type PinyinFn, Viseme, VisemeSegment, VisemeTimeline, buildVisemeTimeline, buildVisemeTimelineSync, concatTimelines, findSegmentAt, findSegmentByChar, scaleTimeline };