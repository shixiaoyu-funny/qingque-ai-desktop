import sharp from "sharp";
import { createHash } from "node:crypto";
// Keep only a bounded in-memory wire cache. Original attachments stay in SQLite.
const cache = new Map<string, string>();
let size = 0;
export function clearVision() {
  cache.clear();
  size = 0;
}
export async function visionImage(url: string) {
  const key = createHash("sha256").update(url).digest("hex");
  const found = cache.get(key);
  if (found) return found;
  const bytes = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
  const source = sharp(bytes, { limitInputPixels: 48000000 });
  const meta = await source.metadata();
  if ((meta.pages ?? 1) > 1) throw Error("请先将动图转换为静态图片");
  const encoded = await source
    .autoOrient()
    .webp({ lossless: true, effort: 3 })
    .toBuffer();
  const value = "data:image/webp;base64," + encoded.toString("base64");
  if (!cache.has(key)) {
    cache.set(key, value);
    size += value.length;
  }
  while (size > 64 * 1024 * 1024) {
    const oldest = cache.keys().next().value!;
    size -= cache.get(oldest)!.length;
    cache.delete(oldest);
  }
  return value;
}
export async function prepareImages(input: any[], signal: AbortSignal) {
  let total = 0;
  for (const msg of input)
    if (Array.isArray(msg.content))
      for (const item of msg.content) {
        if (item.type !== "input_image") continue;
        signal.throwIfAborted();
        item.image_url = await visionImage(item.image_url);
        total += item.image_url.length;
        if (total > 384 * 1024 * 1024)
          throw Error(
            "本次图片累计超过本机 384 MiB 请求保护上限，未发送。请新建会话或移除部分图片。",
          );
      }
  signal.throwIfAborted();
}
