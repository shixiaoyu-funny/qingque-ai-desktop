import { d as PinyinFn, f as loadPinyin, i as VisemeTimeline, t as BuildVisemeTimelineOptions } from "./viseme-nKAPnnbM.js";
/**
 * Builds a viseme timeline with Chinese pinyin-to-viseme conversion loaded lazily via `pinyin-pro`.
 */
export declare function buildChineseVisemeTimeline(text: string, rate?: number): Promise<VisemeTimeline>;
export { type BuildVisemeTimelineOptions, type PinyinFn, type VisemeTimeline, loadPinyin };