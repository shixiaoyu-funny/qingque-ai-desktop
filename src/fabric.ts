import { tone } from "./palette.ts";
import { garmentFiles, looks, isStockLeg } from "./closet.ts";
const tints = new Map<string, Promise<Record<string, string>>>();
export function dye(data: Uint8ClampedArray, outfit: string) {
  const look = looks.find((l) => l.id === outfit);
  if (!look || !("trim" in look)) return;
  const rgb = (s: string) =>
    [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const base = rgb(look.color),
    trim = rgb(look.trim);
  // Preserve the original folds. Warm piping and cool cloth meet at antialiased edges.
  for (let j = 0; j < data.length; j += 4) {
    if (!data[j + 3]) continue;
    const r = data[j],
      g = data[j + 1],
      b = data[j + 2];
    const y = (r + 2 * g + b) / 4;
    const border =
      Math.max(0, Math.min(1, (r - b + 6) / 19)) *
      Math.max(0, Math.min(1, (y - 115) / 65));
    const shade = Math.pow(Math.min(1, y / 203), 1.6);
    const shine = Math.max(0, y - 203) * 0.93;
    for (let k = 0; k < 3; k++) {
      const fabric = base[k] * shade + shine;
      data[j + k] = fabric + border * ((trim[k] * y) / 234 - fabric);
    }
  }
}
export type PajamaPiece = "top" | "bottom";
export function pajamaPiece(file: string): PajamaPiece | undefined {
  // Moon applique, hands, socks and leg parts never enter the dye pass.
  const layer = Number(file.slice(0, 3));
  if (layer >= 89 && layer <= 108 && layer !== 96) return "top";
  if (layer >= 115 && layer <= 117) return "bottom";
}
async function palette(source: any, piece: PajamaPiece, color: string) {
  const out: Record<string, string> = {};
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  // Preserve the original mint edging of the rose preset and the warm jade trim.
  const filter =
    color === "tea" || color === "jade"
      ? "hue-rotate(-47deg) saturate(1.85)"
      : color === "rose"
        ? "hue-rotate(146deg) saturate(1.8)"
        : "none";
  const legacy = looks.some((o) => o.id === color);
  for (const [file, [id]] of Object.entries(garmentFiles)) {
    if (pajamaPiece(file) !== piece) continue;
    const image = new Image();
    image.src = source.parts.find((p: any) => p.id === id).src;
    await image.decode();
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    ctx.filter = filter;
    ctx.drawImage(image, 0, 0);
    if (filter === "none") {
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      if (legacy) dye(pixels.data, color);
      else tone(pixels.data, color, "original", piece, canvas.width);
      ctx.putImageData(pixels, 0, 0);
    }
    out[id] = canvas.toDataURL("image/png");
  }
  return out;
}
function tintedPart(source: any, piece: PajamaPiece, color: string) {
  if (color === "original" || color === "base") return {};
  const key = piece + "-" + color;
  let entry = tints.get(key);
  if (!entry) {
    entry = palette(source, piece, color).catch((error) => {
      tints.delete(key);
      throw error;
    });
    if (tints.size >= 8) tints.delete(tints.keys().next().value!);
    tints.set(key, entry);
  }
  return entry;
}
async function clothing(source: any, cfg: any) {
  const { outfit, topColor, bottomColor } = cfg;
  if (outfit === "custom") {
    const imageMap = await window.qq?.call("garments");
    if (!imageMap || imageMap.fail) throw Error("自定义服装读取失败");
    return imageMap;
  }
  if (!looks.some((l) => l.id === outfit)) return {};
  // Old saved outfits use their named preset as the base for both pieces.
  const base = (v: string) => (v && v !== "base" ? v : outfit);
  const [shirt, shorts] = await Promise.all([
    tintedPart(source, "top", base(topColor)),
    tintedPart(source, "bottom", base(bottomColor)),
  ]);
  return { ...shirt, ...shorts };
}

// The original matte stockings contain baked creases. Tint the opaque middle
// of each knee only, leaving line art, edges and alpha untouched.
export function softenStockKnee(
  data: Uint8ClampedArray,
  width: number,
  right: boolean,
) {
  const cx = right ? 107 : 164;
  for (let y = 163; y < 552; y++)
    for (let x = 0; x < width; x++) {
      const k = 4 * (y * width + x);
      if (data[k + 3] !== 255) continue;
      const dx = (x - cx - (right ? 1 : -1) * (y - 354) * 0.13) / 114;
      const dy = (y - 354) / 191;
      const falloff = Math.max(0, 1 - dx * dx - dy * dy);
      if (!falloff) continue;
      const light = Math.min(1, Math.max(0, (data[k + 1] - 120) / 50));
      const mix = 0.49 * falloff * light;
      data[k] += mix * (251 - data[k]);
      data[k + 1] += mix * (222 - data[k + 1]);
      data[k + 2] += mix * (219 - data[k + 2]);
    }
}
async function stockKnees(source: any) {
  const result: Record<string, string> = {};
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  for (const id of ["lower_120", "lower_124"]) {
    const im = new Image();
    im.src = source.parts.find((p: any) => p.id === id).src;
    await im.decode();
    canvas.width = im.naturalWidth;
    canvas.height = im.naturalHeight;
    ctx.drawImage(im, 0, 0);
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
    softenStockKnee(px.data, canvas.width, id === "lower_120");
    ctx.putImageData(px, 0, 0);
    result[id] = canvas.toDataURL();
  }
  return result;
}
let knees: Promise<Record<string, string>> | undefined;
export async function fabrics(source: any, cfg: any) {
  const outfit = await clothing(source, cfg);
  if (!isStockLeg(cfg) || !source.parts || cfg.outfit === "custom")
    return outfit;
  knees ??= stockKnees(source).catch((e) => {
    knees = undefined;
    throw e;
  });
  return { ...outfit, ...(await knees) };
}
