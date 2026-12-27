import { materialRule } from "./dyeMask.ts";
export const palettes = [
  ["base", "原色", "#f4ecdc"],
  ["jade", "青瓷", "#499687"],
  ["rose", "绯樱", "#cb798a"],
  ["sky", "晴蓝", "#689ace"],
  ["iris", "藤紫", "#9975c0"],
  ["ember", "朱砂", "#ca443a"],
] as const;
export const colorDefaults = {
  topColor: "base",
  bottomColor: "base",
  shoeColor: "base",
};
export function cleanColors(c: any) {
  for (const key of Object.keys(colorDefaults))
    if (!palettes.some((p) => p[0] === c[key])) c[key] = "base";
}
// Apply the new hue to selected fabric only. Keep luminance texture and fade
// chroma near ink and highlights to avoid clipping folds into solid patches.
export function tone(
  data: Uint8ClampedArray,
  color: string,
  id: string,
  piece: string,
  width: number,
) {
  const mask = materialRule(id, piece);
  const swatch = palettes.find((p) => p[0] === color);
  if (!mask || !swatch || color === "base") return;
  const rgb = [1, 3, 5].map((i) => parseInt(swatch[2].slice(i, i + 2), 16));
  const avg = (rgb[0] + 2 * rgb[1] + rgb[2]) / 4;
  const footwear = piece === "left" || piece === "right";
  const saturation =
    footwear && id === "rider"
      ? 0.52
      : piece === "bottom"
        ? 0.62
        : id === "lounge" || id === "academy" || id === "winter"
          ? 0.68
          : 0.8;
  const warmLinework = piece === "top" && (id === "lounge" || id === "academy");
  const depth = color === "ember" ? 0.24 : 0.095;
  const chroma = rgb.map((v) => (v - avg) * saturation);
  const peak = Math.max(...chroma),
    low = -Math.min(...chroma);
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2],
      index = i / 4;
    let amount = mask(
      r,
      g,
      b,
      (index % width) / 2,
      Math.floor(index / width) / 2,
    );
    if (!amount) continue;
    const lum = (r + 2 * g + b) / 4;
    if (warmLinework) amount *= Math.min(1, Math.max(0, (lum - 73) / 86));
    const shade = Math.min(
      1,
      Math.max(0, (lum - 13) / 95),
      Math.max(0, (255 - lum) / 42),
    );
    const value = lum - depth * Math.max(0, lum - 135) * shade;
    const strength = Math.min(shade, (255 - value) / peak, value / low);
    for (let j = 0; j < 3; j++)
      data[i + j] += amount * (value + strength * chroma[j] - data[i + j]);
  }
}
const cache = new Map<string, Promise<string>>();
async function dyed(src: string, color: string, id: string, key: string) {
  const im = new Image();
  im.src = src;
  await im.decode();
  const cv = document.createElement("canvas");
  cv.width = im.naturalWidth;
  cv.height = im.naturalHeight;
  const ctx = cv.getContext("2d")!;
  ctx.drawImage(im, 0, 0);
  const pixels = ctx.getImageData(0, 0, cv.width, cv.height);
  tone(pixels.data, color, id, key, cv.width);
  ctx.putImageData(pixels, 0, 0);
  const url = cv.toDataURL();
  cv.width = cv.height = 1;
  return url;
}
export async function tintPieces(images: any, items: any, c: any) {
  const out: any = {};
  await Promise.all(
    [
      ["top", "top", "topColor"],
      ["top", "back", "topColor"],
      ["bottom", "bottom", "bottomColor"],
      ["shoes", "left", "shoeColor"],
      ["shoes", "right", "shoeColor"],
    ].map(async ([slot, key, field]) => {
      const id = items[slot]?.id,
        color = c[field],
        src = images[id]?.[key];
      if (!src) return;
      out[id] ??= {};
      if (!color || color === "base" || !materialRule(id, key)) {
        out[id][key] = src;
        return;
      }
      const tag = [id, key, color].join("-");
      if (!cache.has(tag)) {
        if (cache.size >= 10) cache.delete(cache.keys().next().value!);
        cache.set(
          tag,
          dyed(src, color, id, key).catch((e) => {
            cache.delete(tag);
            throw e;
          }),
        );
      }
      out[id][key] = await cache.get(tag);
    }),
  );
  return out;
}
