import { persona } from "./persona.ts";
import { colorDefaults } from "./palette.ts";
import { legDefaults } from "./legwear.ts";
export const fileToolLabels: Record<string, string> = {
  file: "文件操作",
  file_list: "列出目录",
  file_search: "搜索文件",
  file_read: "读取文件",
};
export const faces = {
  default: "默认",
  happy: "开心",
  focus: "专注",
  wink: "俏皮眨眼",
  sleepy: "困倦",
  shy: "鼓腮害羞",
  surprise: "星芒惊喜",
  smug: "得意坏笑",
  lazy: "再眯一刻",
  caught: "摸鱼被抓",
  mahjong: "自摸啦",
  secret: "替我保密",
  yawn: "哈欠连天",
};
export const defaults = {
  priceIn: 0,
  priceOut: 0,
  priceCached: 0,
  ...legDefaults,
  ...colorDefaults,
  outfit: "original",
  bottom: "",
  shoes: "",
  hairCharm: "",
  neckCharm: "",
  pocketCharm: "",
  cuffCharm: "",
  heightPercent: 52,
  opacity: 100,
  follow: true,
  eyes: 90,
  angle: 18,
  smooth: 16,
  blink: 4,
  wind: 100,
  stance: 100,
  tts: false,
  breath: 100,
  hair: 90,
  top: true,
  lock: false,
  snap: true,
  pass: false,
  game: true,
  fps: 30,
  theme: "auto",
  bubble: 18,
  font: 15,
  steps: 8,
  compress: 50,
  batch: 80,
  keep: 5,
  auto: true,
  think: false,
  summaryTokens: 2200,
  budget: 2000,
  system: true,
  appSearch: true,
  appOpen: true,
  files: false,
  mirror: true,
  vision: false,
  control: false,
  launch: false,
  hotkey: "Ctrl+Alt+Q",
  stopkey: "Ctrl+Alt+Space",
  name: "",
  persona,
  loreEnabled: true,
};
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(x, a));

const splitter = new Intl.Segmenter("zh", { granularity: "grapheme" });
export const letters = (text: string) =>
  Array.from(splitter.segment(text), (s) => s.segment);
export function splitReply(parts: string[]) {
  const segments: string[] = [];
  let left = 120;
  for (const part of parts) {
    const chars = letters(part.replace(/\s+/g, " ").trim()).slice(0, left);
    while (chars.length) {
      let n = Math.min(chars.length, 25);
      if (chars.length > 25) {
        for (let i = 24; i >= 9; i--)
          if (/[。！？；，、…,.!?;\s]/.test(chars[i])) {
            n = i + 1;
            break;
          }
      }
      const piece = chars.splice(0, n).join("").trim();
      if (piece) segments.push(piece);
      left -= n;
    }
    if (!left) break;
  }
  return segments;
}
export function reply(raw: string) {
  const obj = toJson(raw);
  const keys = Object.keys(obj)
    .filter((k) => k !== "emoji")
    .sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)));
  const legacy = keys.length === 1 && keys[0] === "content";
  if (
    !keys.length ||
    keys.some(
      (k, i) =>
        (!legacy && k !== "seg" + (i + 1)) || typeof obj[k] !== "string",
    )
  )
    throw Error("回复格式不正确");
  const parts = keys.map((k) => obj[k].trim());
  if (
    parts.some((s) =>
      /<\/?(?:think|thinking|analysis|reasoning)\b|^(?:思考过程|推理过程|内心独白|analysis|reasoning)\s*[:：]/i.test(
        s,
      ),
    )
  )
    throw Error("请只返回最终答复");
  const content = splitReply(parts).join("\n");
  if (!content) throw Error("回复为空");
  return {
    content,
    emoji: Object.hasOwn(faces, obj.emoji) ? obj.emoji : "default",
  };
}
// Keep local lookup details in the UI, not in model history or summaries.
export function modelAnswer(turn: { a: string; tools?: string }) {
  return turn.tools?.includes('"find_app"') && /[a-z]:\\/i.test(turn.a)
    ? "已在本机显示应用位置。"
    : turn.a;
}
export function replyHistory(text: string, emoji: string) {
  return JSON.stringify({
    ...Object.fromEntries(
      splitReply(text.split("\n")).map((s, i) => ["seg" + (i + 1), s]),
    ),
    emoji,
  });
}
export function mapPoint(
  x: number,
  y: number,
  w: number,
  h: number,
  rect: { x: number; y: number; width: number; height: number },
) {
  if (
    ![x, y, w, h].every(Number.isFinite) ||
    x < 0 ||
    x >= w ||
    y < 0 ||
    y >= h
  )
    throw Error("目标超出授权范围");
  return {
    x: rect.x + Math.floor((x * rect.width) / w),
    y: rect.y + Math.floor((y * rect.height) / h),
  };
}
export const ease = (t: number) => t * t * (3 - 2 * t);
export const frameRate = (hidden: boolean, active: boolean, fps: number) =>
  hidden ? 0 : active && fps === 30 ? 60 : fps;
export function toJson(s: string) {
  return JSON.parse(s.replace(/^\s*```(?:json)?/, "").replace(/```\s*$/, ""));
}

export const MAX_IMAGES = 15;

export function isNight(mode: string, hour = new Date().getHours()) {
  return mode === "dark" || (mode !== "light" && (hour < 7 || hour >= 19));
}
