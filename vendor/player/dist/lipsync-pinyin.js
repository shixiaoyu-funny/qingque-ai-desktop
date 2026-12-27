import { n as buildVisemeTimelineSync, s as loadPinyin } from "./viseme-MnO5XZAu.js";
// src/sdk/lipsyncPinyin.ts
/**
* Dedicated opt-in Chinese pinyin viseme entry point for `banana-live2d-player/lipsync/pinyin`.
* Lazily loads `pinyin-pro` on demand so non-Chinese callers using `buildVisemeTimelineSync`
* never bundle or reference `pinyin-pro`.
*/
/**
* Builds a viseme timeline with Chinese pinyin-to-viseme conversion loaded lazily via `pinyin-pro`.
*/
async function buildChineseVisemeTimeline(text, rate = 1) {
	const pinyin = await loadPinyin();
	return buildVisemeTimelineSync(text, {
		rate,
		pinyin
	});
}
export { buildChineseVisemeTimeline, loadPinyin };

//# sourceMappingURL=lipsync-pinyin.js.map