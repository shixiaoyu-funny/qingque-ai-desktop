type PinyinFn = (text: string, options?: Record<string, unknown>) => string[];
declare function loadPinyin(): Promise<PinyinFn | null>;
interface BuildVisemeTimelineOptions {
  /** TTS playback speed multiplier (default `1`, clamped to `0.5..2.5`). */
  rate?: number;
  /**
   * Optional pinyin converter for Chinese characters.
   * - Pass a `PinyinFn` (e.g. from `banana-live2d-player/lipsync/pinyin`) to avoid auto-loading `pinyin-pro`.
   * - Pass `null` to skip pinyin conversion and use deterministic CJK fallback visemes.
   * - Omit (`undefined`) in `buildVisemeTimeline` to lazily load `pinyin-pro` on demand for Chinese text.
   */
  pinyin?: PinyinFn | null;
}
type Viseme = 'REST' | 'A' | 'I' | 'U' | 'E' | 'O';
interface VisemeSegment {
  viseme: Viseme;
  /** Start time relative to the beginning of the whole utterance (ms) */
  startMs: number;
  durMs: number;
  /** Character index (UTF-16) of this syllable, used to realign on boundary events */
  charIndex: number;
}
interface VisemeTimeline {
  segments: VisemeSegment[];
  totalMs: number;
}
/**
 * Pure, synchronous text-to-viseme timeline builder with zero `pinyin-pro` reference.
 * Pass `options.pinyin` (for example via `loadPinyin()` from `banana-live2d-player/lipsync/pinyin`)
 * for accurate Chinese pinyin-to-viseme conversion; without it, CJK falls back deterministically
 * while Latin, Japanese kana, and digits are handled natively.
 */
declare function buildVisemeTimelineSync(text: string, rateOrOptions?: number | BuildVisemeTimelineOptions): VisemeTimeline;
/**
 * Derives a viseme timeline from a piece of text.
 * Accepts either a numeric `rate` (1 = normal) or `{ rate?, pinyin? }`.
 * When `pinyin` is omitted and the text contains non-Japanese CJK characters, `pinyin-pro` is loaded lazily.
 */
declare function buildVisemeTimeline(text: string, rateOrOptions?: number | BuildVisemeTimelineOptions): Promise<VisemeTimeline>;
declare function scaleTimeline(tl: VisemeTimeline, factor: number): VisemeTimeline;
declare function concatTimelines(list: VisemeTimeline[]): VisemeTimeline;
/** Returns the viseme segment active at the given playback position (ms). */
declare function findSegmentAt(tl: VisemeTimeline, ms: number): VisemeSegment | null;
/** For boundary events: first segment whose charIndex is >= the given value (used to realign the timeline). */
declare function findSegmentByChar(tl: VisemeTimeline, charIndex: number): VisemeSegment | null;
export { buildVisemeTimeline as a, findSegmentAt as c, PinyinFn as d, loadPinyin as f, VisemeTimeline as i, findSegmentByChar as l, Viseme as n, buildVisemeTimelineSync as o, VisemeSegment as r, concatTimelines as s, BuildVisemeTimelineOptions as t, scaleTimeline as u };